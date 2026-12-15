import {db} from '../checkout';
import {initialTower} from './seed';
import type {TowerData,Entity,Approval,Batch} from './types';
export const entityTables={batch:'ops_batches',scenario:'ops_scenarios',supplier:'ops_suppliers',quote:'ops_quotes',line:'ops_quote_lines',action:'ops_actions',milestone:'ops_milestones',payment:'ops_payments',rate:'ops_rates',source:'ops_documents'} as const;
export type EntityKind=keyof typeof entityTables;
export async function opsAudit(actor:string,action:string,details:unknown,batchId='batch-001'){await db().prepare('INSERT INTO ops_audit(id,batch_id,actor,action,details_json,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),batchId,actor,action,JSON.stringify(details),new Date().toISOString()).run();}
export async function seedTower(actor:string){
 if(await db().prepare('SELECT id FROM ops_batches WHERE id=?').bind('batch-001').first())return;
 const now=new Date().toISOString(),insert=(kind:EntityKind,entity:Entity)=>db().prepare(`INSERT INTO ${entityTables[kind]}(id,batch_id,payload_json,revision,updated_at) VALUES(?,?,?,0,?) ON CONFLICT DO NOTHING`).bind(entity.id,String(entity.batchId||'batch-001'),JSON.stringify(entity),now);
 const statements=[insert('batch',initialTower.batch)];
 for(const [kind,entities]of [['scenario',initialTower.scenarios],['supplier',initialTower.suppliers],['quote',initialTower.quotes],['line',initialTower.lines],['source',initialTower.sources],['action',initialTower.actions],['milestone',initialTower.milestones]] as [EntityKind,Entity[]][]){for(const entity of entities)statements.push(insert(kind,entity));}
 await db().batch(statements);await opsAudit(actor,'initial_records_imported',{source:'Approved user brief; original COSCO/PAV/Ideal emails verified',automaticApprovals:0,automaticPayments:0});
}
export async function readEntities<T extends Entity>(kind:EntityKind):Promise<T[]>{const rows=await db().prepare(`SELECT id,payload_json,revision FROM ${entityTables[kind]} ORDER BY updated_at,id`).all<{id:string;payload_json:string;revision:number}>();return rows.results.map(r=>({...JSON.parse(r.payload_json),id:r.id,revision:r.revision}));}
export async function readEntity<T extends Entity>(kind:EntityKind,id:string):Promise<T|null>{const row=await db().prepare(`SELECT payload_json,revision FROM ${entityTables[kind]} WHERE id=?`).bind(id).first<{payload_json:string;revision:number}>();return row?{...JSON.parse(row.payload_json),id,revision:row.revision}:null;}
export async function saveEntity(kind:EntityKind,payload:Entity,actor:string,batchId='batch-001'){
 const table=entityTables[kind],before=await readEntity(kind,payload.id),now=new Date().toISOString();
 if(before){if(payload.revision!==before.revision)throw Error('This record changed in another session. Refresh before saving.');const result=await db().prepare(`UPDATE ${table} SET payload_json=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?`).bind(JSON.stringify({...payload,revision:payload.revision+1}),now,payload.id,payload.revision).run();if(!result.meta.changes)throw Error('This record changed. Refresh before saving.');}
 else{if(kind==='payment')throw Error('Use the payment-evidence action.');await db().prepare(`INSERT INTO ${table}(id,batch_id,payload_json,revision,updated_at) VALUES(?,?,?,0,?)`).bind(payload.id,batchId,JSON.stringify({...payload,revision:0}),now).run();}
 await opsAudit(actor,kind+(before?'_updated':'_created'),{before,after:payload},batchId);
}
export async function approveSupplier(input:{batchId:string;scenarioId:string;stageId:string;quoteId:string;rationale:string;expectedApprovalId:string},actor:string){
 const id=crypto.randomUUID(),now=new Date().toISOString();
 // A single atomic D1 batch checks the current approval, preserves its history and installs one replacement.
 const result=await db().batch([
 db().prepare(`INSERT INTO ops_approvals(id,batch_id,scenario_id,stage_id,quote_id,rationale,actor,approved_at,active) SELECT ?,?,?,?,?,?,?,?,0 WHERE COALESCE((SELECT id FROM ops_approvals WHERE batch_id=? AND scenario_id=? AND stage_id=? AND active=1),'')=?`).bind(id,input.batchId,input.scenarioId,input.stageId,input.quoteId,input.rationale,actor,now,input.batchId,input.scenarioId,input.stageId,input.expectedApprovalId),
 db().prepare('UPDATE ops_approvals SET active=0,superseded_at=? WHERE batch_id=? AND scenario_id=? AND stage_id=? AND active=1 AND EXISTS(SELECT 1 FROM ops_approvals WHERE id=?)').bind(now,input.batchId,input.scenarioId,input.stageId,id),
 db().prepare('UPDATE ops_approvals SET active=1 WHERE id=?').bind(id)
 ]);if(!result[0].meta.changes)throw Error('The approved provider changed. Refresh before approving.');await opsAudit(actor,'supplier_approved',{...input,approvalId:id},input.batchId);
}
export async function towerData(batchId='batch-001'):Promise<TowerData>{
 const [batches,scenarios,suppliers,quotes,lines,sources,actions,milestones,actualPayments,rates,approvalRows,auditRows,receiptLinks]=await Promise.all([
 readEntities('batch'),readEntities('scenario'),readEntities('supplier'),readEntities('quote'),readEntities('line'),readEntities('source'),readEntities('action'),readEntities('milestone'),readEntities('payment'),readEntities('rate'),
 db().prepare('SELECT * FROM ops_approvals ORDER BY approved_at').all<any>(),
 db().prepare('SELECT id,actor,action,details_json,created_at FROM ops_audit WHERE batch_id=? ORDER BY created_at DESC LIMIT 50').bind(batchId).all<any>(),
 db().prepare('SELECT receipt_id,batch_id FROM ops_receipt_links').all<{receipt_id:string;batch_id:string}>()
 ]);
 const batch=batches.find(x=>x.id===batchId) as Batch|undefined;if(!batch)throw Error('Import batch not found');
 const deposits=await db().prepare(`SELECT q.attempt_id AS id,q.queue_number AS queue,q.paid_at AS paidAt,q.provider,9900 AS amount,'Reservation' AS stage FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE a.mode='live' AND s.refund_status IS NULL`).all<any>();
 const products=await db().prepare("SELECT id,queue_number AS queue,paid_at AS paidAt,provider,amount,stage FROM reservation_payments WHERE status='paid'").all<any>();
 // Include earlier verified product receipts without rewriting their original contracts.
 const legacy=await db().prepare("SELECT q.queue_number,w.state_json FROM order_workflows w JOIN live_queue_entries q ON q.queue_number=w.queue_number JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE a.mode='live' AND s.refund_status IS NULL").all<{queue_number:number;state_json:string}>();
 const legacyReceipts:any[]=[];for(const row of legacy.results){const state=JSON.parse(row.state_json);for(const stage of ['first','second','final']){const session=state.paymentSessions?.[stage];if(state[stage+'Paid']&&session?.amount&&session?.id&&!session.id.startsWith('creating-'))legacyReceipts.push({id:'legacy-'+row.queue_number+'-'+stage,queue:row.queue_number,paidAt:state[stage+'Paid'],provider:'stripe',amount:session.amount,stage:'Legacy '+stage});}}
 const customerReceipts=[...deposits.results,...products.results,...legacyReceipts].map(r=>({...r,batchId:receiptLinks.results.find(l=>l.receipt_id===r.id)?.batch_id}));
 const customerOrders=await db().prepare("SELECT COUNT(*) AS count FROM reservation_accounts WHERE json_extract(state_json,'$.acceptedAt') IS NOT NULL").first<{count:number}>();
 return {batch,batches,scenarios:scenarios.filter(x=>x.batchId===batchId),suppliers,quotes,lines,sources,actions:actions.filter(x=>x.batchId===batchId),milestones:milestones.filter(x=>x.batchId===batchId),actualPayments:actualPayments.filter(x=>x.batchId===batchId),rates,approvals:approvalRows.results.map(r=>({id:r.id,batchId:r.batch_id,scenarioId:r.scenario_id,stageId:r.stage_id,quoteId:r.quote_id,rationale:r.rationale,actor:r.actor,approvedAt:r.approved_at,active:r.active,supersededAt:r.superseded_at} as Approval)),audit:auditRows.results.map(r=>({id:r.id,actor:r.actor,action:r.action,details:r.details_json,createdAt:r.created_at})),customerReceipts,customerOrders:customerOrders?.count||0} as TowerData;
}
