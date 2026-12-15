import {owner,csrfOkay} from '../../../../../lib/admin';
import {stageEmailDrafts,saveCampaignReviewFlow} from '../../../../../lib/funnel-staging';
export async function POST(request:Request){
 if(!await owner())return new Response('Administrator sign-in required',{status:401});
 if(!csrfOkay(request))return new Response('Request not allowed',{status:403});
 let message;try{const form=await request.formData();message=form.get('action')==='flow'?await saveCampaignReviewFlow():await stageEmailDrafts()}catch(e){message=e instanceof Error?e.message:'Draft setup needs review'}
 return Response.redirect(new URL('/admin/email-flow?setup='+encodeURIComponent(message),request.url),303);
}
