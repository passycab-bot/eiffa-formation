// No personal data is sent during capability discovery. Never retry through another provider after a POST.
window.eiffaBrevoSend=async function(type,data,legacy,status){
 let config;
 try{const r=await fetch("/api/formulaires-brevo",{cache:"no-store",signal:AbortSignal.timeout(4000)});if(r.ok)config=await r.json()}catch{}
 if(!config?.enabled)return {response:await fetch(legacy,{method:"POST",headers:{Accept:"application/json"},body:data}),provider:"Formspree"};
 let token;
 try{status.textContent="Vérification de sécurité…";token=await challenge(config.siteKey,status)}catch{return {response:new Response(JSON.stringify({ok:false,error:"captcha"}),{status:403}),provider:"Brevo"}}
 const fields=Object.fromEntries([...data].filter(([k,v])=>typeof v==="string"&&k!=="_subject"&&k!=="type_demande"));
 const response=await fetch("/api/formulaires-brevo",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({type,fields,token}),signal:AbortSignal.timeout(45000)});
 return {response,provider:"Brevo"};
};
async function challenge(sitekey,status){
 if(!window.turnstile){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;s.onload=resolve;s.onerror=reject;document.head.append(s);setTimeout(reject,12000)})}
 return new Promise((resolve,reject)=>{const box=document.createElement("div");status.after(box);let id,timer;const finish=(ok,value)=>{clearTimeout(timer);try{if(id!==undefined)window.turnstile.remove(id)}catch{}box.remove();ok?resolve(value):reject(Error("captcha"))};timer=setTimeout(()=>finish(false),120000);try{id=window.turnstile.render(box,{sitekey,action:"eiffa_forms",callback:t=>finish(true,t),"error-callback":()=>finish(false),"expired-callback":()=>finish(false),"timeout-callback":()=>finish(false)})}catch{finish(false)}});
}
