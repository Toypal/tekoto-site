import {receiveCal,scheduleFunnelDispatch} from '../../../../lib/email-funnel';
export async function POST(request:Request){const response=await receiveCal(request);if(response.ok)scheduleFunnelDispatch();return response;}
