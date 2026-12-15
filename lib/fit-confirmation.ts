import reference from '../public/van-dimension-reference.json';

export function dimensionConfirmation(selection:Record<string,unknown>) {
  const review=selection.fitReview as {status?:string;confirmedAt?:string;referenceVersion?:string}|undefined;
  return review?.status==='customer_acknowledged_dimensions' && review.referenceVersion===reference.version &&
    typeof review.confirmedAt==='string' && Number.isFinite(Date.parse(review.confirmedAt)) ? review.confirmedAt : null;
}
export function orderQueue(value:unknown){
  const n=Number(value);
  return Number.isSafeInteger(n) && n>=13 ? n : null;
}
