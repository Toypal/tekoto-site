import {requestBrochure,reply} from '../../../../lib/brochure';
export async function POST(request:Request){try{return await requestBrochure(request)}catch{console.error('Brochure confirmation needs review');return reply({message:'The email service is temporarily unavailable. Please try again.'},503)}}
