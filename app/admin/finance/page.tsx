import TowerPage from '../control-tower/page-content';
export const dynamic='force-dynamic';
export const metadata={title:'Finance control tower · Tekoto',robots:{index:false,follow:false},referrer:'same-origin'};
export default async function Finance({searchParams}:{searchParams:Promise<{batch?:string}>}){const p=await searchParams;return <TowerPage batchId={p.batch} finance/>}
