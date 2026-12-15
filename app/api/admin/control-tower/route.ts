import {owner,csrfOkay} from '../../../../lib/admin';
import {db} from '../../../../lib/checkout';
import {towerData,seedTower,readEntity,saveEntity,approveSupplier,opsAudit,type EntityKind} from '../../../../lib/control-tower/store';
import {validators,paymentInput} from '../../../../lib/control-tower/validation';
import {stageList,type Quote,type Scenario,type Supplier,type Source,type Milestone,type ActualPayment,type Entity} from '../../../../lib/control-tower/types';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}});
export async function GET(request:Request){if(!await owner())return reply({error:'Owner sign-in required'},403);const batch=new URL(request.url).searchParams.get('batch')||'batch-001';try{return reply(await towerData(batch))}catch{return reply({error:'Batch not found'},404)}}
export async function POST(request:Request){
 const user=await owner();if(!user)return reply({error:'Owner sign-in required'},403);if(!csrfOkay(request))return reply({error:'Invalid request origin'},403);
 const raw=await request.text();if(raw.length>1500000)return reply({error:'This request is too large. Documents must be 1 MB or smaller.'},413);
 try{
 const input=JSON.parse(raw),batchId=String(input.batchId||'batch-001'),action=input.action;const batch=await readEntity('batch',batchId);if(!batch)throw Error('Batch not found');
 if(action==='save'){
  const kind=input.kind as keyof typeof validators;if(!Object.hasOwn(validators,kind))throw Error('Unknown record type');
  const parsed=validators[kind].parse(input.payload) as Entity;
  if(parsed.batchId&&parsed.batchId!==batchId)throw Error('Record belongs to another batch');
  if(kind==='scenario'){
   const s=parsed as Scenario;for(const [stage,qid]of Object.entries(s.quoteIds)){if(!stageList.some(x=>x[0]===stage))throw Error('Unknown supply-chain stage');const q=qid?await readEntity<Quote>('quote',qid):null;if(qid&&(!q||q.stageId!==stage))throw Error('Choose a quotation for the matching stage');}
   if(s.fxRateId&&!await readEntity('rate',s.fxRateId))throw Error('Select an existing dated exchange rate');
  }
  if(kind==='quote'){if(!await readEntity('supplier',String(parsed.supplierId)))throw Error('Supplier not found');if(parsed.sourceId&&!await readEntity('source',String(parsed.sourceId)))throw Error('Source not found');}
  if(kind==='milestone'){const m=parsed as Milestone,scenario=await readEntity<Scenario>('scenario',m.scenarioId);if(!scenario||scenario.batchId!==batchId)throw Error('Choose a scenario in this batch');const paid=(await towerData(batchId)).actualPayments.filter(p=>p.milestoneId===m.id&&p.status==='paid');if(paid.length&&(m.currency!==paid[0].currency||m.amount==null||m.amount<paid.reduce((n,p)=>n+p.amount,0)))throw Error('The milestone cannot be reduced below verified paid amounts or change currency');}
  if(kind==='line'&&!await readEntity('quote',String(parsed.quoteId)))throw Error('Quotation not found');
  const beforeScenario=kind==='scenario'?await readEntity<Scenario>('scenario',parsed.id):null;
  await saveEntity(kind,parsed,user.email,batchId);
  if(beforeScenario&&['container','sets','port','warehouse'].some(key=>beforeScenario[key]!==parsed[key])){await db().prepare('UPDATE ops_approvals SET active=0,superseded_at=? WHERE scenario_id=? AND active=1').bind(new Date().toISOString(),parsed.id).run();await opsAudit(user.email,'scenario_scope_changed_reapproval_required',{scenarioId:parsed.id},batchId);}
  if(kind==='quote'||kind==='line'){const quoteId=kind==='quote'?parsed.id:String(parsed.quoteId);await db().prepare('UPDATE ops_approvals SET active=0,superseded_at=? WHERE quote_id=? AND active=1').bind(new Date().toISOString(),quoteId).run();await opsAudit(user.email,'quotation_changed_reapproval_required',{quoteId},batchId);}
 }else if(action==='select_scenario'){
  const scenario=await readEntity<Scenario>('scenario',String(input.scenarioId));if(!scenario||scenario.batchId!==batchId)throw Error('Scenario not found');await saveEntity('batch',{...batch,revision:Number(input.revision),selectedScenarioId:scenario.id},user.email,batchId);
 }else if(action==='approve'){
  const s=await readEntity<Scenario>('scenario',String(input.scenarioId)),q=await readEntity<Quote>('quote',String(input.quoteId));if(!s||s.batchId!==batchId||!q||q.stageId!==input.stageId)throw Error('Quotation and scenario must match the selected stage');
  const supplier=await readEntity<Supplier>('supplier',q.supplierId);if(!supplier||supplier.status==='withdrawn'||['pending','withdrawn'].includes(q.status))throw Error('No active commercial quotation is available for approval');
  if((q.container&&q.container!==s.container)||(q.port&&q.port!==s.port))throw Error('This quotation is not compatible with this container or destination');
  if(q.validUntil&&q.validUntil<new Date().toISOString().slice(0,10))throw Error('Revalidate this expired quotation before approval');
  if(!(await towerData(batchId)).lines.some(l=>l.quoteId===q.id&&l.amount!==null&&(!l.port||l.port===s.port)))throw Error('Add the applicable quoted price lines before approving this provider');
  const rationale=String(input.rationale||'').trim();if(rationale.length<10||rationale.length>3000)throw Error('Record an approval rationale of 10–3,000 characters');
  await approveSupplier({batchId,scenarioId:s.id,stageId:q.stageId,quoteId:q.id,rationale,expectedApprovalId:String(input.expectedApprovalId||'')},user.email);
 }else if(action==='record_payment'){
  const p=paymentInput.parse(input.payload),m=await readEntity<Milestone>('milestone',p.milestoneId),evidence=await readEntity<Source>('source',p.evidenceId);if(p.batchId!==batchId||!m||m.batchId!==batchId)throw Error('Payment milestone not found in this batch');
  if(!evidence||!['attachment','payment_evidence'].includes(evidence.kind)||(!evidence.url&&!evidence.filename))throw Error('Attach payment evidence or a bank / payment evidence source before recording a paid amount');
  if(p.currency!==m.currency)throw Error('Record the invoice currency; enter the GBP bank amount separately for conversion');
  const existing=(await towerData(batchId)).actualPayments.filter(x=>x.milestoneId===m.id&&x.status==='paid').reduce((n,x)=>n+x.amount,0);if(m.amount==null||p.amount>m.amount-existing+0.001)throw Error('Payment exceeds the unpaid milestone amount; correct the invoice milestone first');
  const {attested,...payment}=p;const payload={...payment,status:'paid'},key=await crypto.subtle.digest('SHA-256',new TextEncoder().encode([p.milestoneId,p.evidenceId,p.amount,p.currency,p.paidAt].join('|'))),evidenceKey=Array.from(new Uint8Array(key),b=>b.toString(16).padStart(2,'0')).join('');
  const recorded=await db().prepare("INSERT INTO ops_payments(id,batch_id,payload_json,revision,updated_at,evidence_key) SELECT ?,?,?,0,?,? WHERE COALESCE((SELECT SUM(json_extract(payload_json,'$.amount')) FROM ops_payments WHERE json_extract(payload_json,'$.milestoneId')=? AND json_extract(payload_json,'$.status')='paid'),0)+?<=?+0.001").bind(p.id,batchId,JSON.stringify(payload),new Date().toISOString(),evidenceKey,m.id,p.amount,m.amount).run();if(!recorded.meta.changes)throw Error('Another payment changed the unpaid balance. Refresh before recording.');await opsAudit(user.email,'completed_payment_evidence_recorded',payload,batchId);
 }else if(action==='correct_payment'){
  const p=await readEntity<ActualPayment>('payment',String(input.id)),reason=String(input.reason||'').trim();if(!p||p.batchId!==batchId||p.revision!==Number(input.revision)||reason.length<10)throw Error('Select the current payment and record a correction reason');await saveEntity('payment',{...p,status:'reversed'},user.email,batchId);await opsAudit(user.email,'invalid_payment_record_corrected',{id:p.id,reason,moneyMoved:false},batchId);
 }else if(action==='upload'){
  const filename=String(input.filename||'').replace(/[^\w.() -]/g,'_').slice(0,150),mime=String(input.mime),content=String(input.content||'');if(!['application/pdf','image/png','image/jpeg'].includes(mime)||content.length>1400000||!content||!/^[A-Za-z0-9+/=]+$/.test(content))throw Error('Use a PDF, PNG or JPEG, 1 MB or smaller');
  const bytes=Uint8Array.from(atob(content),c=>c.charCodeAt(0));if(bytes.length>1048576)throw Error('Document exceeds 1 MB');const signature=Array.from(bytes.slice(0,5)).map(n=>String.fromCharCode(n)).join('');if(mime==='application/pdf'?!signature.startsWith('%PDF'):mime==='image/png'?bytes[0]!==137||bytes[1]!==80:bytes[0]!==255||bytes[1]!==216)throw Error('File contents do not match the selected document type');
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''),id=crypto.randomUUID(),payload={id,revision:0,title:String(input.title||filename).slice(0,180),kind:'attachment',url:'',notes:String(input.notes||'').slice(0,5000),verified:false,filename,mime,size:bytes.length,sha256};
  await db().prepare('INSERT INTO ops_documents(id,batch_id,payload_json,revision,updated_at,content_base64) VALUES(?,?,?,0,?,?)').bind(id,batchId,JSON.stringify(payload),new Date().toISOString(),content).run();await opsAudit(user.email,'private_source_document_uploaded',{id,filename,sha256},batchId);
 }else if(action==='link_receipt'){
  const data=await towerData(batchId),receipt=data.customerReceipts.find(r=>r.id===input.receiptId);if(!receipt)throw Error('Verified customer receipt not found');const current=receipt.batchId||'';if(current!==String(input.expectedBatchId||''))throw Error('This receipt allocation changed. Refresh first');
  await db().prepare('INSERT INTO ops_receipt_links(receipt_id,batch_id,linked_at,actor) VALUES(?,?,?,?) ON CONFLICT(receipt_id) DO UPDATE SET batch_id=excluded.batch_id,linked_at=excluded.linked_at,actor=excluded.actor').bind(receipt.id,batchId,new Date().toISOString(),user.email).run();await opsAudit(user.email,'verified_customer_receipt_allocated',{receiptId:receipt.id,from:current,to:batchId},batchId);
 }else if(action==='create_batch'){
  const name=String(input.name||'').trim();if(!name||name.length>100)throw Error('Enter a batch name');const id=crypto.randomUUID(),scenarioId=crypto.randomUUID(),data=await towerData(batchId),template=data.scenarios.find(s=>s.id===batch.selectedScenarioId)||data.scenarios[0],created={id,revision:0,name,selectedScenarioId:scenarioId,startDate:new Date().toISOString().slice(0,10),notes:'New batch; no supplier approvals or payments copied.'};
  const copies:[string,Entity][]=[['ops_batches',created],['ops_scenarios',{...template,id:scenarioId,batchId:id,revision:0,name:name+' · planning scenario'}],...data.actions.map(gap=>['ops_actions',{...gap,id:crypto.randomUUID(),batchId:id,revision:0,status:'open',notes:''}] as [string,Entity]),...data.milestones.filter(m=>m.scenarioId===template.id).map(m=>['ops_milestones',{...m,id:crypto.randomUUID(),batchId:id,scenarioId,revision:0,dueDate:'',dateBasis:'estimated'}] as [string,Entity])];
  await db().batch(copies.map(([table,payload])=>db().prepare(`INSERT INTO ${table}(id,batch_id,payload_json,revision,updated_at) VALUES(?,?,?,0,?)`).bind(payload.id,id,JSON.stringify(payload),new Date().toISOString())));await opsAudit(user.email,'import_batch_created',{id,name,paymentsCopied:0,approvalsCopied:0},id);
  return reply(await towerData(id));
 }else throw Error('Unknown control-tower action');
 return reply(await towerData(batchId));
 }catch(e){return reply({error:e instanceof Error?e.message:'This change could not be saved'},409);}
}
