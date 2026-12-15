export function createVehicleService(config: Record<string,string>): {lookup(value:string):Promise<{status:number;body:unknown}>};
