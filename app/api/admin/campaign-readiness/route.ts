import {owner} from '../../../../lib/admin';
import {campaignReadiness} from '../../../../lib/campaign-readiness';
export const dynamic='force-dynamic';
export async function GET(){if(!await owner())return new Response('Administrator sign-in required',{status:401});return Response.json(await campaignReadiness(),{headers:{'Cache-Control':'private, no-store'}});}
