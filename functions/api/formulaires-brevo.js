// Migration staging: disabled by default. Never commit secrets.
const hosts=new Set(["formation.eiffa.fr","eiffa-formation.pages.dev"]);
const common={nom:[100,true],email:[254,true],telephone:[40,false]};
const schemas={contact:{...common,message:[2000,true]},formateurs:{...common,zone:[160,true],domaine:[250,true],tarif:[20,false],nda:[60,false],disponibilites:[250,false],experience:[2000,true]},entreprises:{...common,entreprise:[160,true],domaine:[250,true],modalite:[100,true],message:[1000,false]}};
const titles={contact:"Contact général",formateurs:"Candidature formateur partenaire",entreprises:"Demande de devis ou de renseignements"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const ready=e=>e.EIFFA_BREVO_ENABLED==="true"&&!!(e.BREVO_API_KEY&&e.DEVIS_SENDER_EMAIL&&e.TURNSTILE_SITE_KEY&&e.TURNSTILE_SECRET&&e.EIFFA_INBOX_EMAIL);
export function onRequestGet({request,env}){return json(ready(env)&&hosts.has(new URL(request.url).hostname)?{enabled:true,siteKey:env.TURNSTILE_SITE_KEY}:{enabled:false})}
async function read(request){const reader=request.body?.getReader();if(!reader)throw Error();let size=0,s="";const d=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();throw Error()}s+=d.decode(value,{stream:true})}return JSON.parse(s+d.decode())}
async function send(env,mail){return fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":env.BREVO_API_KEY,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({sender:{name:"EIFFA Formation",email:env.DEVIS_SENDER_EMAIL},...mail}),signal:AbortSignal.timeout(12000)})}
export async function onRequestPost({request,env}){
const url=new URL(request.url);if(!hosts.has(url.hostname)||request.headers.get("Origin")!==url.origin)return json({ok:false,error:"origin"},403);
if(!ready(env))return json({ok:false,error:"unavailable"},503);
if(!request.headers.get("Content-Type")?.startsWith("application/json"))return json({ok:false,error:"invalid"},415);
let input;try{input=await read(request)}catch{return json({ok:false,error:"invalid"},400)}
if(!input||!Object.hasOwn(schemas,input.type)||typeof input.token!=="string"||!input.token||input.token.length>2048||!input.fields||typeof input.fields!=="object")return json({ok:false,error:"invalid"},400);
const v={};for(const [k,[max,required]] of Object.entries(schemas[input.type])){const raw=input.fields[k]??"";if(typeof raw!=="string")return json({ok:false,error:"invalid"},400);v[k]=raw.trim();if(v[k].length>max||(required&&!v[k])||v[k].includes(String.fromCharCode(0)))return json({ok:false,error:"invalid"},400)}
if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v.email))return json({ok:false,error:"invalid"},400);
if(input.type==="entreprises"&&v.modalite!=="Intra-entreprise — dans vos locaux")return json({ok:false,error:"invalid"},400);
if(input.type==="formateurs"&&v.tarif&&(!/^\d+(\.\d{1,2})?$/.test(v.tarif)||Number(v.tarif)>100000))return json({ok:false,error:"invalid"},400);
try{const r=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:env.TURNSTILE_SECRET,response:input.token}),signal:AbortSignal.timeout(10000)});const x=await r.json();if(!r.ok||!x.success||x.hostname!==url.hostname||x.action!=="eiffa_forms")return json({ok:false,error:"captcha"},403)}catch{return json({ok:false,error:"captcha"},503)}
const reference=crypto.randomUUID();const title=titles[input.type];const body=[title,...Object.entries(v).filter(([,x])=>x).map(([k,x])=>k+": "+x),"Référence : "+reference].join("\n\n");
try{const r=await send(env,{to:[{email:env.EIFFA_INBOX_EMAIL}],replyTo:{email:v.email},subject:"EIFFA Formation — "+title,textContent:body});if(!r.ok)return json({ok:false,error:r.status>=500?"uncertain":"delivery",reference},502)}catch{return json({ok:false,error:"uncertain",reference},502)}
let acknowledgement=false;try{const r=await send(env,{to:[{email:v.email}],replyTo:{email:env.EIFFA_INBOX_EMAIL},subject:"EIFFA Formation — confirmation de transmission",textContent:"Bonjour,\n\nVotre demande a été transmise au service de messagerie EIFFA Formation. Référence : "+reference+". Elle sera étudiée par notre équipe. Ce message ne constitue ni un devis, ni une inscription, ni un engagement.\n\nEIFFA Formation"});acknowledgement=r.ok}catch{}
return json({ok:true,reference,acknowledgement});
}
