// Render the existing catalogue on the server, using the HTML file as the single source.
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Both the browser and the server use the same embedded JSON and URL overrides.
export function readCatalogue(source) {
  const match=source.match(/const data\s*=\s*(\[[\s\S]*?\]);\s*(?:const seo\s*=|const d=data\.find)/);
  if (!match) throw new Error("Catalogue data not found");
  const extra=source.match(/const seo\s*=\s*(\{[\s\S]*?\});\s*const d=data\.find/);
  const links=source.match(/canonical\.href=\((\{[^;]*?\})\)\[id\]/);
  return {courses:JSON.parse(match[1]),seo:extra?JSON.parse(extra[1]):{},urls:links?JSON.parse(links[1]):{}};
}
export function renderCourse(source, id, catalogue = readCatalogue(source)) {
  const d = catalogue.courses.find(item => item.id === id);
  if (!d) return null;
  const e=catalogue.seo[d.id];
  const canonical=catalogue.urls[d.id] || "https://formation.eiffa.fr/fiche-formation?id="+encodeURIComponent(d.id);
  const title=e?.title || d.title+" | EIFFA Formation";
  const description=e?.description || (d.reg ? d.title+" : renseignements sur un parcours en développement. Aucune inscription ouverte chez EIFFA Formation." : d.title+" : découvrez le programme indicatif, les objectifs et les modalités de formation en entreprise. Demandez un devis à EIFFA Formation.");
  let html = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  const put = (id, value, raw=false) => {
    const re = new RegExp('(<([a-z0-9]+)\\b[^>]*\\bid="'+id+'"[^>]*>)[\\s\\S]*?(<\\/\\2>)');
    if (!re.test(html)) throw new Error("Missing element: "+id);
    html = html.replace(re, (_, open, tag, close) => open+(raw?value:escape(value))+close);
  };
  const attr = (id, name, value) => {
    html = html.replace(new RegExp('<([a-z0-9]+)\\b([^>]*\\bid="'+id+'"[^>]*)>'), (_,tag,attrs) => {
      attrs=attrs.replace(new RegExp('\\s'+name+'(?:="[^"]*")?(?=\\s|$)',"g"),"");
      return '<'+tag+attrs+(value===null?'':' '+name+'="'+escape(value)+'"')+'>';
    });
  };
  const duration=d.duration||(d.reg?"Selon référentiel et parcours individuel ; à confirmer par le partenaire.":"À déterminer après positionnement.");
  const delivery=d.reg?(d.delivery||"Selon les exigences du référentiel et les moyens autorisés du partenaire."):("Intra-entreprise : dans les locaux du client, sous réserve de faisabilité. "+(d.delivery||"Modalités pédagogiques à confirmer.")+" Les offres à distance et en salle de formation sont en préparation ; aucune inscription ouverte pour ces modalités.");
  const price=Number.isFinite(d.priceTTC)?new Intl.NumberFormat("fr-FR").format(d.priceTTC)+" € TTC / groupe":null;
  const chat=d.id==="4-1";
  const priceDetail=chat?price+" pour 7 heures de formation dans les locaux de votre entreprise. L’effectif et la date sont précisés dans votre devis.":d.reg?"Aucun tarif EIFFA ni inscription ouverte à ce stade.":price?"À partir de "+price+" pour la durée indiquée, en intra-entreprise. Tarif de lancement indicatif, non contractuel, sous réserve de validation commerciale, de la disponibilité du formateur, de l’effectif et des moyens nécessaires. Prix total et éventuels frais supplémentaires précisés avant engagement, selon le régime fiscal applicable.":"Sur devis personnalisé, après analyse du besoin, de la durée, des moyens et de la disponibilité de l’intervenant.";
  const values={
    "course-title":d.title,"family":d.family+" · "+(d.reg?"Parcours à conditions spécifiques":"Sans certification officielle"),
    "intro":d.reg?"Projet de parcours : renseignements uniquement, aucune inscription ouverte.":"Projet de formation professionnelle : contenu à adapter et valider avant engagement.",
    "audience":d.audience,"prereq":d.prereq||(d.reg?"Conditions d'accès, justificatifs et prérequis du référentiel à vérifier avec l'organisme compétent.":"Niveau et expérience à apprécier lors de l'analyse du besoin ; conditions de sécurité spécifiques à vérifier si nécessaire."),
    "methods":d.methods||(d.reg?"Modalités, exercices pratiques et évaluations à définir selon le référentiel applicable et les moyens autorisés. Aucun examen ni certification n'est proposé par EIFFA à ce stade.":"Apports, études de cas et exercices adaptés ; évaluation des acquis envisagée par mises en situation ou questionnaire, à confirmer dans le programme définitif."),
    "validation":d.reg?"Aucune habilitation, certification ou inscription garantie.":"Pas de certification officielle ; modalités de justificatif de réalisation à confirmer.",
    "notice":d.reg?"Parcours en développement — aucune inscription ouverte. "+(d.note||"").replace(/<[^>]*>/g,""):"Programme indicatif — non certifiant.",
    "duration":duration,"access":d.access,"delivery":delivery,"assessment":d.assessment||"Modalités d’évaluation du référentiel applicable à confirmer ; aucune évaluation certificative proposée par EIFFA à ce stade.",
    "course-reference":"Réf. EIFFA-"+d.id,"summary-duration":duration,"summary-delivery":delivery,"price-detail":priceDetail,
    "summary-price":chat?price+" · 7 heures":d.reg?"Renseignements uniquement — inscriptions fermées":price?"À partir de "+price+" — indicatif, sur devis":"Sur devis — proposition personnalisée",
    "request-link":d.reg?"Demander des renseignements":"Demander un devis gratuit",
    "top-request":d.reg?"Demander des renseignements":"Demander un devis gratuit"
  };
  if(e) {
    values.intro=e.intro;
    values["top-request"]="Demander un devis gratuit";
    values["request-link"]="Demander un devis gratuit";
    const links=e.links.map(link=>'<li><a href="'+escape(link.url)+'">'+escape(link.title)+'</a></li>').join("");
    const extra="<h2>"+escape(e.heading)+"</h2><p>"+escape(e.body)+"</p><h2>Formations complémentaires</h2><ul>"+links+"</ul>";
    const anchor="<h2>Accessibilité et accompagnement</h2>";
    html=html.replace(anchor,()=>extra+anchor);
  }
  for (const [key,value] of Object.entries(values)) put(key,value);
  put("objectives",d.program.map(t=>"<li>"+escape(t)+"</li>").join(""),true);
  put("modules",(d.modules||d.program).map((t,i)=>"<li>"+escape(d.modules?t:(["Repères et apports : ","Application encadrée : ","Exercice et synthèse : "][i]||"")+t)+"</li>").join(""),true);
  for (const id of ["top-request","request-link"]) attr(id,"href",d.url);
  if(!d.reg) html=html.replace(/(<a [^>]*id="request-link"[^>]*>.*?<\/div>)/, "$1"+"<p class=\"note eiffa-commercial-contact\">Devis gratuit et sans engagement. Programme, tarif et disponibilités confirmés avant tout engagement. <a href=\"tel:+33680272594\">06 80 27 25 94</a> · <a href=\"https://wa.me/33680272594\">WhatsApp Business</a></p>");
  if(d.source){attr("source-link","href",d.source);attr("source-wrap","hidden",null);}
  attr("sheet","hidden",null);attr("sheet","style",null);
  html=html.replace('<div class="eiffa-sticky-quote" style="display:none"><a href="/entreprises#request">Demander des renseignements</a>',()=>'<div class="eiffa-sticky-quote"><a href="'+escape(d.url)+'">'+values["request-link"]+'</a>').replace(/<noscript>[\s\S]*?<\/noscript>/g,"")
    .replace(/<div id="missing" hidden>[\s\S]*?<\/div>/,"")
    .replace(/(<div class="eiffa-sticky-quote"><a href=")[^"]+(")/,(_,start,end)=>start+escape(d.url)+end)
    .replace(/<title>[\s\S]*?<\/title>/,()=>"<title>"+escape(title)+"</title>");
  let meta='<meta name="robots" content="'+(d.reg?"noindex,nofollow":"index,follow")+'"><meta name="description" content="'+escape(description)+'">';
  if (!d.reg) {
    const schema={"@context":"https://schema.org","@type":"Course",name:d.title,description:d.program.join(" "),url:canonical,
      provider:{"@type":"Organization",name:"EIFFA Formation",url:"https://formation.eiffa.fr/"}};
    meta+='<link rel="canonical" href="'+escape(canonical)+'"><script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,"\\u003c")+'</script>';
  }
  html=html.replace("</head>",()=>meta+"</head>");
  return html.replace("</body>",'<script defer src="/assets/eiffa-statistiques.js"></script><script>document.getElementById("print-sheet").addEventListener("click",()=>window.print());</script></body>');
}
export async function onRequest(context) {
  const url=new URL(context.request.url);
  if(!["/fiche-formation","/fiche-formation.html"].includes(url.pathname)||!["GET","HEAD"].includes(context.request.method)) return context.next();
  if(url.pathname.endsWith(".html")){url.pathname="/fiche-formation";return Response.redirect(url.href,301);}
  const assetUrl=new URL("/fiche-formation",url.origin);
  const original=await context.env.ASSETS.fetch(new Request(assetUrl));
  if(!original.ok) return original;
  const source=await original.text();
  let rendered;
  try { rendered=renderCourse(source,url.searchParams.get("id")); }
  catch { return new Response(context.request.method==="HEAD"?null:source,{headers:{"Content-Type":"text/html; charset=utf-8"}}); }
  const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache"};
  if(!rendered){headers["X-Robots-Tag"]="noindex";return new Response(context.request.method==="HEAD"?null:'<!doctype html><html lang="fr"><title>Formation introuvable</title><h1>Formation introuvable</h1><a href="/formations">Consulter le catalogue</a></html>',{status:404,headers});}
  return new Response(context.request.method==="HEAD"?null:rendered,{headers});
}
