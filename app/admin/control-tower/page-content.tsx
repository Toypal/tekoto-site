import {requireAdminUser} from '../../../lib/admin-auth';
import {isOwner} from '../../../lib/admin';
import {seedTower,towerData} from '../../../lib/control-tower/store';
import Tower from './tower';
export default async function TowerPage({batchId,finance=false}:{batchId?:string;finance?:boolean}){
 const path=finance?'/admin/finance':'/admin/operations',user=await requireAdminUser(path);if(!isOwner(user))return <main><h1>Access denied</h1><p>Owner sign-in is required for commercial operations and finance.</p></main>;
 await seedTower(user.email);const data=await towerData(batchId||'batch-001');
 return <><Tower initial={data} initialView={finance?'financial':'supply'}/></>;
}
