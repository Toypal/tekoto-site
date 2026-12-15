import {reconcileWebsiteFollowups} from '../../../../lib/mailing-reconcile';
import {owner,csrfOkay} from '../../../../lib/admin';
import {audienceReview,providerReview,saveReviewKey,stageLaunchDraft,stageMetricFlow,prepareCalSigning,stageAudienceBatch,recipientEstimate,stageDailyBrochureFlow,testOpeningBrochure,activateProductionFollowups,reconcilePersonalisation} from '../../../../lib/launch-review';
export const dynamic='force-dynamic';
export async function GET(){if(!await owner())return new Response('Administrator sign-in required',{status:401});return Response.json(await audienceReview(),{headers:{'Cache-Control':'private, no-store'}});}
export async function POST(request:Request){
 if(!await owner())return new Response('Administrator sign-in required',{status:401});if(!csrfOkay(request))return new Response('Invalid origin',{status:403});
 let message;try{const f=await request.formData(),action=f.get('action');
 if(action==='connection')message=await saveReviewKey(String(f.get('key')||''));
 else if(action==='cal-signing')message=await prepareCalSigning();
 else if(action==='providers'){const r=await providerReview();message='Provider reads and suppression review saved. '+r.profileCount+' profiles checked; sending stays paused.';}
 else if(action==='campaign')message=await stageLaunchDraft();
 else if(action==='audience')message=await stageAudienceBatch();
 else if(action==='estimate-refresh')message=await recipientEstimate(true);
 else if(action==='estimate-read')message=await recipientEstimate();
 else if(action==='owner-opening-test')message=await testOpeningBrochure();
 else if(action==='daily-brochure')message=await stageDailyBrochureFlow();
 else if(action==='names-audit')message=await reconcilePersonalisation();
 else if(action==='names-repair')message=await reconcilePersonalisation(true);
 else if(action==='activate-followups')message=await activateProductionFollowups();
 else if(action==='reconcile-followups')message=JSON.stringify(await reconcileWebsiteFollowups());
 else if(action==='flow')message=await stageMetricFlow();
 else throw Error('Unknown review action');
 }catch(e){message=e instanceof Error?e.message:'The check needs attention';}
 return Response.redirect(new URL('/admin/launch-review?message='+encodeURIComponent(message),request.url),303);
}
