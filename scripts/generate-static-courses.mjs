import fs from 'node:fs';
const src=fs.readFileSync('fiche-formation.html','utf8');
const data=JSON.parse(src.match(/const data=(\[[\s\S]*?\]);const d=data\.find/)[1]);
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const courses=data.filter(d=>!d.reg);
if(courses.length!==60)throw Error('Expected 60 courses');
const manifest=[];
for(const d of courses){
 const slug=d.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+d.id;
 const path='formations/'+slug+'.html';
 const canonical='https://formation.eiffa.fr/fiche-formation?id='+d.id;
 let h=src.replace(/<script>\(function\(\)\{const allowed=[\s\S]*?<\/script>/,'').replace(/<title>[\s\S]*?<\/title>/,'<title>'+esc(d.title)+' | EIFFA Formation</title><meta name="description" content="'+esc(d.title+' : programme indicatif, objectifs et modalités de formation en entreprise à Paris et en Île-de-France. Demandez un devis.')+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+canonical+'">');
 h=h.replace(/<script>const data=[\s\S]*?<\/script>/,'<script>document.getElementById("print-sheet").addEventListener("click",()=>window.print());</script>');
 if(h.includes('const data='))throw Error('Dynamic data not removed');
 const put=(id,v,raw=false)=>{const re=new RegExp('(<([a-z0-9]+)\\b[^>]*\\bid="'+id+'"[^>]*>)[\\s\\S]*?(</\\2>)','i');if(!re.test(h))throw Error(id);h=h.replace(re,(_,a,t,b)=>a+(raw?v:esc(v))+b)};
 const duration=d.duration||'À déterminer après positionnement.';
 const delivery='Intra-entreprise : dans les locaux du client, sous réserve de faisabilité. '+(d.delivery||'Modalités pédagogiques à confirmer.')+' Les offres à distance et en salle de formation sont en préparation ; aucune inscription ouverte pour ces modalités.';
 const price=Number.isFinite(d.priceTTC)?new Intl.NumberFormat('fr-FR').format(d.priceTTC)+' € TTC / groupe':null;
 const detail=d.id==='4-1'?price+' pour 7 heures de formation dans les locaux de votre entreprise. L’effectif et la date sont précisés dans votre devis.':price?'À partir de '+price+' pour la durée indiquée, en intra-entreprise. Tarif de lancement indicatif, non contractuel, sous réserve de validation commerciale, de la disponibilité du formateur, de l’effectif et des moyens nécessaires. Prix total et éventuels frais supplémentaires précisés avant engagement, selon le régime fiscal applicable.':'Sur devis personnalisé, après analyse du besoin, de la durée, des moyens et de la disponibilité de l’intervenant.';
 for(const [id,v] of Object.entries({'course-title':d.title,family:d.family+' · Sans certification officielle',intro:'Projet de formation professionnelle : contenu à adapter et valider avant engagement.',audience:d.audience,prereq:d.prereq||'Niveau et expérience à apprécier lors de l’analyse du besoin.',methods:d.methods||'Apports, études de cas et exercices adaptés.',validation:'Pas de certification officielle ; modalités de justificatif de réalisation à confirmer.',notice:'Programme indicatif — non certifiant.',duration,access:d.access,delivery,assessment:d.assessment||'Modalités d’évaluation à confirmer.', 'course-reference':'Réf. EIFFA-'+d.id,'summary-duration':duration,'summary-delivery':delivery,'price-detail':detail,'summary-price':d.id==='4-1'?price+' · 7 heures':price?'À partir de '+price+' — indicatif, sur devis':'Sur devis — proposition personnalisée'}))put(id,v);
 put('objectives',d.program.map(x=>'<li>'+esc(x)+'</li>').join(''),true);
 put('modules',(d.modules||d.program).map(x=>'<li>'+esc(x)+'</li>').join(''),true);
 h=h.replace('id="sheet" class="sheet" hidden style="display:none"','id="sheet" class="sheet"').replace(/<noscript>[\s\S]*?<\/noscript>/,'');
 for(const id of ['top-request','request-link']){h=h.replace('id="'+id+'"','id="'+id+'" href="'+esc(d.url)+'"');put(id,id==='top-request'?'Demander un devis':'Étudier mon besoin / demander un devis')}
 if(d.source&&/^https:\/\//.test(d.source))h=h.replace('id="source-wrap" hidden','id="source-wrap"').replace('id="source-link"','id="source-link" href="'+esc(d.source)+'"');
 h=h.replace(/href="(?!https?:|mailto:|tel:|#|\/)([^"]+)"/g,'href="../$1"');
 const schema={'@context':'https://schema.org','@type':'Course',name:d.title,description:d.program.join(' '),provider:{'@type':'Organization',name:'EIFFA Formation',url:'https://formation.eiffa.fr/'},url:canonical,inLanguage:'fr'};
 h=h.replace('</head>','<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script></head>');
 fs.mkdirSync('formations',{recursive:true});fs.writeFileSync(path,h);manifest.push({id:d.id,path,canonical});
}
if(new Set(manifest.map(x=>x.path)).size!==60)throw Error('Duplicate paths');
fs.writeFileSync('formations/manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log('Generated '+manifest.length+' static pages; legacy canonical URLs preserved.');
