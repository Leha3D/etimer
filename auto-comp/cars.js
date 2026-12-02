const key=(id,company)=>'etimer:auto:cars:v1:'+JSON.stringify([id,company||'']);
const code=s=>s.trim().toUpperCase().replace(/\s+/g,'');
export function vehicles(id,company){
  try{const a=JSON.parse(localStorage.getItem(key(id,company))||'[]');return a.filter(c=>typeof c?.plate==='string' && c.plate.trim() && typeof c.model==='string' && ['owned','leased'].includes(c.use)).slice(0,10);}catch{return [];}
}
export function updateVehicles(id,company,car,forget=false){
  const a=vehicles(id,company).filter(c=>code(c.plate)!==code(car.plate));
  if(!forget)a.unshift({plate:car.plate,model:car.model,use:car.use});
  try{localStorage.setItem(key(id,company),JSON.stringify(a.slice(0,10)));}catch{/* Optional even when storage is disabled. */}
}
