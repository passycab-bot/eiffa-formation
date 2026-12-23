import fs from 'node:fs';
import {readCatalogue,renderCourse} from '../functions/_middleware.js';

const source=fs.readFileSync('fiche-formation.html','utf8');
const catalogue=readCatalogue(source);
const manifest=JSON.parse(fs.readFileSync('formations/migration-manifest.json','utf8'));
const courses=catalogue.courses.filter(course=>!course.reg);
if(courses.length!==60 || manifest.length!==courses.length ||
   new Set(manifest.map(item=>item.path)).size!==courses.length ||
   new Set(manifest.map(item=>item.id)).size!==courses.length) throw Error('Invalid course manifest');
const files=manifest.map(item=>{
  const course=courses.find(c=>c.id===item.id);
  if(!course || !/^formations\/[a-z0-9-]+\.html$/.test(item.path)) throw Error('Unexpected course or path '+item.id);
  const html=renderCourse(source,course.id,catalogue);
  if(!html.includes('<link rel="canonical" href="'+item.canonical+'">') ||
     html.includes('Formation introuvable') || !html.includes('Réf. EIFFA-'+item.id)) throw Error('Invalid page '+item.id);
  return [item.path,html];
});
for(const [path,html] of files) fs.writeFileSync(path,html);
console.log('Generated '+files.length+' static pages with the canonical URLs from the migration manifest.');
