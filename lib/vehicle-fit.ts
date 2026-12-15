import catalogue from './van-fit-catalogue.json';

export { catalogue };
export type VanSelection = Record<string, unknown>;
export function lookupVanFit(van: VanSelection) {
  const year = String(van.modelYear ?? '');
  if (!/^\d{4}$/.test(year)) return undefined;
  return catalogue.profiles.find(profile =>
    profile.id === van.profileId && profile.family === van.family &&
    Number(year) >= profile.firstYear && Number(year) <= profile.lastYear);
}
export function canReserve(result?: string) {
  return result === 'fits' || result === 'paper';
}
export function confirmedVehicle(van: VanSelection) {
  const fit = lookupVanFit(van);
  if (!fit || van.fitAcknowledged !== true || van.fitReferenceVersion !== catalogue.version) return null;
  const checkDoor = fit.result === 'checkDoor';
  const measuredDoor = van.measuredRearHeightMm;
  if (checkDoor) {
    if (typeof measuredDoor !== 'number' || !Number.isSafeInteger(measuredDoor) || measuredDoor <= catalogue.manualClosedHeightMm) return null;
  } else if (!canReserve(fit.result)) return null;
  const family = fit.family.replace(' (full-size)', '');
  const space = family.indexOf(' ');
  return { family:fit.family, make:family.slice(0,space), model:family.slice(space+1),
    profileId:fit.id, body:fit.body, modelYear:String(van.modelYear),
    ...(checkDoor ? {measuredRearHeightMm:measuredDoor} : {}),
    fitStatus:checkDoor ? 'paper' : fit.result, fitReferenceVersion:catalogue.version, fitAcknowledged:true };
}
