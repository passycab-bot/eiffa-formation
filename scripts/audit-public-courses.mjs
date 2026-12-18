import fs from 'node:fs';
const m=JSON.parse(fs.readFileSync('formations/migration-manifest.json','utf8'));
const base='https://formation.eiffa.fr/';
const results=[];
for(const p of m){
const url=base+p.path;let current=url,chain=[],errors=[];
try{
let r;
for(let i=0;i<8;i++){r=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(20000)});chain.push({url:current,status:r.status});if(r.status>=300&&r.status<400&&r.headers.get('location')){current=new URL(r.headers.get('location'),current).href;continue;}break;}
const html=await r.text();
if(r.status!==200)errors.push('HTTP '+r.status);
if(new URL(current).origin!==new URL(base).origin)errors.push('unexpected host');
if(!html.includes('Réf. EIFFA-'+p.id))errors.push('wrong course');
if(html.includes('Formation introuvable'))errors.push('residual missing message');
if(!html.includes(p.canonical))errors.push('canonical');
}catch(e){errors.push(String(e))}
results.push({id:p.id,chain,errors});
}
fs.mkdirSync('public-audit',{recursive:true});fs.writeFileSync('public-audit/results.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({total:results.length,passed:results.filter(x=>!x.errors.length).length,results}));
if(results.length!==60||results.some(x=>x.errors.length))process.exitCode=1;
