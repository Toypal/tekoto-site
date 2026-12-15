import {owner} from '../../../../lib/admin';
import {brochureResponse} from '../../../../lib/brochure-document';
export async function GET(){
 if(!await owner())return new Response('Administrator sign-in required.',{status:403,headers:{'Cache-Control':'private, no-store'}});
 return brochureResponse(true);
}
