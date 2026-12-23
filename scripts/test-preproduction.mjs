import fs from 'node:fs';
import {readCatalogue} from '../functions/_middleware.js';
import {chromium} from 'playwright';
const manifest=JSON.parse(fs.readFileSync('formations/migration-manifest.json','utf8'));
const source=fs.readFileSync('fiche-formation.html','utf8');
const data=readCatalogue(source).courses;
// Resolve the public extensionless quotes route on the local Python server.
function localRoute(route) {
  const url = new URL(route.request().url());
  if (url.origin !== new URL(base).origin) return route.abort();
  if (url.pathname === '/entreprises') url.pathname += '.html';
  return route.continue({url:url.href});
}
const base='http://127.0.0.1:8765/';
const browser=await chromium.launch({headless:true});
const results=[];
fs.mkdirSync('preproduction-report',{recursive:true});
try {
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
const context=await browser.newContext({viewport});
await context.route('**/*',localRoute);
const page=await context.newPage();
for(const item of manifest){
const d=data.find(x=>x.id===item.id);
const errors=[];
try{
const response=await page.goto(base+item.path,{waitUntil:'domcontentloaded'});
if(response.status()!==200)errors.push('HTTP '+response.status());
if(await page.locator('h1').count()!==1||await page.locator('h1').innerText()!==d.title)errors.push('H1');
if(!await page.locator('#sheet').isVisible())errors.push('sheet hidden');
if(await page.locator('link[rel=canonical]').getAttribute('href')!==item.canonical)errors.push('canonical');
if(!(await page.locator('meta[name=description]').getAttribute('content')))errors.push('description');
if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))errors.push('horizontal overflow');
if(Number.isFinite(d.priceTTC)&&!(await page.locator('#price-detail').innerText()).includes(new Intl.NumberFormat('fr-FR').format(d.priceTTC)))errors.push('price');
for(const id of ['top-request','request-link']){
const href=await page.locator('#'+id).getAttribute('href');
if(new URL(href,page.url()).href!==new URL(d.url,base).href)errors.push(id);
}
if(new URL(await page.locator('.eiffa-sticky-quote a').getAttribute('href'),page.url()).href!==new URL(d.url,base).href) errors.push('mobile quote');
if(['1-6','4-1','5-4','10-5'].includes(item.id))await page.screenshot({path:'preproduction-report/'+item.id+'-'+viewport.width+'.png',fullPage:true});
await page.locator('#top-request').click();
if(await page.locator('#domaine').inputValue()!==d.title)errors.push('form prefill');
if(!await page.locator('#request').isVisible())errors.push('form hidden');
if(await page.locator('#request').evaluate(f=>f.checkValidity()))errors.push('empty form unexpectedly valid');
}catch(e){errors.push(String(e))}
results.push({id:item.id,width:viewport.width,errors});
}
await context.close();
}
const context=await browser.newContext({javaScriptEnabled:false});
await context.route('**/*',localRoute);
const page=await context.newPage();
for(const item of manifest){await page.goto(base+item.path);results.push({id:item.id,mode:'no-js',errors:await page.locator('#sheet').isVisible()?[]:['hidden without JS']});}
await context.close();
}finally{await browser.close();fs.writeFileSync('preproduction-report/results.json',JSON.stringify(results,null,2));console.log(JSON.stringify({tests:results.length,failures:results.filter(x=>x.errors.length)}));}
if(results.length!==180||results.some(x=>x.errors.length))process.exitCode=1;
