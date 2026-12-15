'use strict';
const {normalizeRegistration,validRegistration,normal}=require('./vehicle-registration-core.cjs');
const DVLA='https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry/v1/vehicles';
const DVSA='https://history.mot.api.gov.uk/v1/trade/vehicles/registration/';
function createVehicleService(config,{fetchImpl=fetch,now=Date.now}={}){
 let token=null,tokenUntil=0,tokenPromise=null;
 async function request(url,options){try{const response=await fetchImpl(url,{...options,redirect:'manual',signal:AbortSignal.timeout(12000)});if(!response.ok)console.warn('Tekoto vehicle provider response',{host:new URL(url).hostname,status:response.status});return {status:response.status,data:response.ok?await response.json():null}}catch(error){console.error('Tekoto vehicle provider connection',{host:new URL(url).hostname,error:error?.name||'Error',detail:error?.name==='TypeError'?String(error.message||'').replace(/https?:\/\/\S+/g,'[provider]').slice(0,180):undefined});return {status:503,data:null}}}
 async function accessToken(){
  if(token&&now()<tokenUntil)return token;
  if(tokenPromise)return tokenPromise;
  tokenPromise=(async()=>{
   const url=new URL(config.dvsaTokenUrl);if(url.origin!=='https://login.microsoftonline.com'||!/^\/[a-f0-9-]+\/oauth2\/v2\.0\/token$/.test(url.pathname))throw Error('Invalid authentication endpoint');
   const r=await request(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.dvsaClientId,client_secret:config.dvsaClientSecret,scope:config.dvsaScope,grant_type:'client_credentials'})});
   if(r.status!==200||!r.data?.access_token)return null;
   token=r.data.access_token;tokenUntil=now()+Math.max(0,(Number(r.data.expires_in)||0)-60)*1000;return token;
  })();try{return await tokenPromise}finally{tokenPromise=null}
 }
 async function lookup(value){
  const registration=normalizeRegistration(value);if(!validRegistration(registration))return {status:400,body:{error:'invalid_registration',message:'Enter a valid UK registration number.'}};
  const dvla=await request(DVLA,{method:'POST',headers:{'x-api-key':config.dvlaKey,'Content-Type':'application/json'},body:JSON.stringify({registrationNumber:registration})});
  const bearer=await accessToken();let dvsa={status:503,data:null};
  if(bearer){dvsa=await request(DVSA+encodeURIComponent(registration),{headers:{Authorization:'Bearer '+bearer,'X-API-Key':config.dvsaApiKey,Accept:'application/json'}});if(dvsa.status===401){token=null;tokenUntil=0}}
  // Reject mismatched records rather than mixing two vehicles or guessing.
  for(const [provider,result,field]of [['DVLA',dvla,'registrationNumber'],['DVSA',dvsa,'registration']])if(result.data?.[field]&&normalizeRegistration(result.data[field])!==registration)return {status:502,body:{error:'record_mismatch',message:'We could not confirm these vehicle details. Choose your van below.'}};
  if(!dvla.data&&!dvsa.data){const missing=dvla.status===404&&dvsa.status===404;return {status:missing?404:503,body:{error:missing?'not_found':'unavailable',message:missing?'We couldn’t find that registration. Check the number or choose your van below.':'Registration lookup is temporarily unavailable. You can choose your van below.'}}}
  const a=dvla.data||{},b=dvsa.data||{};
  const normalizeMake=s=>normal(s).replace(/^MERCEDES$/,'MERCEDES BENZ').replace(/^VW$/,'VOLKSWAGEN');
  if(a.make&&b.make&&normalizeMake(a.make)!==normalizeMake(b.make))return {status:502,body:{error:'record_mismatch',message:'The records do not agree on your van. Choose your details below.'}};
  const dvsaYear=Number(b.manufactureYear||String(b.manufactureDate||'').slice(0,4));
  if(a.yearOfManufacture&&dvsaYear&&Number(a.yearOfManufacture)!==dvsaYear)return {status:502,body:{error:'record_mismatch',message:'The records do not agree on the build year. Choose your details below.'}};
  const year=Number(a.yearOfManufacture||b.manufactureYear||String(b.manufactureDate||'').slice(0,4));
  return {status:200,body:{vehicle:{registration,make:String(a.make||b.make||''),model:String(b.model||''),year:Number.isInteger(year)&&year>1900?year:null,colour:String(a.colour||b.primaryColour||''),sources:[...(dvla.data?['DVLA']:[]),...(dvsa.data?['DVSA']:[])],checkedAt:new Date(now()).toISOString()},partial:!dvla.data||!dvsa.data}};
 }
 return {lookup,accessToken};
}
module.exports={createVehicleService};
