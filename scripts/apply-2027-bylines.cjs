// Replace only Telehealth Navigator's own byline and heading labels.
// Body text, source-list citations, external publisher dates, and JSON-LD are untouched.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', 'netlify', 'scripts', 'docs', '.git']);
const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const RAW = MON + '(?:\\s+\\d{1,2},?)?\\s+2026';
const DATE = '(?:<time\\b[^>]*>' + RAW + '</time>|' + RAW + ')';
const LABEL = '(?:Last\\s+(?:updated|reviewed)|Updated)\\s*:?\\s*' + DATE;

function byline(inner) {
 // Keep linked text unchanged.
 return inner.split(/(<a\b[^>]*>[\s\S]*?<\/a>)/i).map((part, i) => {
   if (i % 2 === 1) return part;
   // Match only a complete label segment at the start, after a separator, or inside <strong>.
   const seg = '(^|·\\s*|&middot;\\s*|<strong>\\s*|\\n\\s*)';
   let s = part.replace(new RegExp(seg + LABEL + '\\s*·\\s*' + LABEL + '(?=\\s*(?:·|$|<))', 'gi'), '$12027 Edition');
   s = s.replace(new RegExp(seg + LABEL + '(?=\\s*(?:·|&middot;|$|</strong>|</p>))', 'gi'), '$12027 Edition');
   return s;
 }).join('');
}

function processLabels(input, rel) {
 const chunks = input.split(/(<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>)/i);
 return chunks.map((chunk, i) => {
   if (i % 2 === 1) return chunk;
   let s = chunk.replace(/<p class="legal-date"(?:\s+style="[^"]*")?>[\s\S]*?<\/p>|<p class="legal-note">\s*<strong>By Paul Paradis<\/strong>[\s\S]*?<\/p>/gi,
     p => {
       const end = p.indexOf('>') + 1;
       return p.slice(0, end) + byline(p.slice(end));
     });
   if (rel === 'index.html') {
     s = s.replace(/(<div class="hero-tag">INDEPENDENT DECISION GUIDE · )UPDATED OCTOBER 30, 2026( · FREE TOOLS<\/div>)/g, '$12027 EDITION$2');
   }
   if (rel === 'affiliate-disclosure.html') {
     s = s.replace(new RegExp('<p><em>Last updated:\\s*' + DATE + '</em></p>', 'gi'), '<p><em>2027 Edition</em></p>');
   }
   if (rel === 'transparency-report.html') {
     s = s.replace(new RegExp('<span>Last updated:\\s*' + DATE + '</span>', 'gi'), '<span>2027 Edition</span>');
   }
   s = s.replace(/<h2>([^<]*)<\/h2>/g, (all, inner) => {
     if (new RegExp('^Prices checked ' + RAW + '$', 'i').test(inner)) {
       return '<h2>2026 Price Data</h2>';
     }
     const comma = new RegExp(', Checked ' + RAW + '$', 'i');
     const paren = new RegExp(' \\(Checked ' + RAW + '\\)$', 'i');
     if (comma.test(inner)) return '<h2>' + inner.replace(comma, ', 2027 Edition') + '</h2>';
     if (paren.test(inner)) return '<h2>' + inner.replace(paren, ' (2027 Edition)') + '</h2>';
     return all;
   });
   s = s.replace(new RegExp('<p>(?:Checked|Sources as of) ' + DATE + '\\.</p>', 'g'), '<p>2027 Edition. See the sources for their dates.</p>');
   if (rel === 'state-telehealth-resources.html') {
     s = s.replace(/(<caption class="map-subtitle"[^>]*>Psychology boards and PSYPACT status for the 50 states and the District of Columbia\. )Checked October 22, 2026\. Not a legal opinion\.<\/caption>/g,
       '$12027 Edition. Not a legal opinion.</caption>');
   }
   return s;
 }).join('');
}


// Preserve every check date removed from a heading or standalone check line.
// Each date gets its own visible source-list entry for that section; it is not
// copied onto unrelated sources.
function processHTML(input, rel) {
 let s=processLabels(input,rel);
 const moved=[];
 const original=input;
 const add=(label,date,local)=>moved.push({label,date:date.replace(/<[^>]+>/g,''),local:!!local});

 for(const m of original.matchAll(/<h2>([^<]*)<\/h2>/g)){
   const d=m[1].match(new RegExp(', Checked ('+RAW+')$| \\(Checked ('+RAW+')\\)$|^Prices checked ('+RAW+')$','i'));
   if(d){
     const label=m[1].slice(0,d.index).trim() || 'Prices';
     add('Section “'+(label || 'Prices')+'”',d[1]||d[2]||d[3],false);
   }
 }
 if(rel!=='trust-template.html'){
   for(const m of original.matchAll(new RegExp('<p>(?:Checked|Sources as of) ('+DATE+')\\.</p>','g'))){
     add('Recorded check for this source list',m[1],true);
   }
   if(rel==='guide-telehealth-laws-by-state.html' && !original.includes('Checked <time datetime="2026-10-29">October 29, 2026</time>.') && original.includes('<p>2027 Edition. See the sources below for their dates.</p>')){
     add('Recorded check for this source list','October 29, 2026',true);
   }
 }
 if(rel==='guide-telehealth-laws-by-state.html'){
   add('Federal telehealth information in this guide','October 22, 2026',false);
 }
 if(rel==='state-telehealth-resources.html' && original.includes('Checked October 22, 2026. Not a legal opinion.')){
   add('Psychology boards and PSYPACT status table','October 22, 2026',false);
 }

 let localIndex=0;
 for(const item of moved){
   const entry='<li>'+item.label+': original check date '+item.date+'.</li>';
   let pos=-1;
   if(item.local){
     const re=/<p>2027 Edition\. See the sources(?: below)? for their dates\.<\/p>\s*<ul\b[^>]*>/g;
     const matches=[...s.matchAll(re)];
     const m=matches[localIndex++];
     if(m)pos=s.indexOf('</ul>',m.index+m[0].length);
   }else if(rel==='state-telehealth-resources.html'){
     const h=s.indexOf('<h3>How this table was sourced</h3>');
     if(h>=0)pos=s.indexOf('</ul>',h);
   }else{
     const heads=[...s.matchAll(/<h2[^>]*>\s*(?:Sources|References)\s*<\/h2>\s*<ul\b[^>]*>/gi)];
     const h=heads[heads.length-1];
     if(h){
       const after=h.index+h[0].length;
       pos=s.indexOf('</ul>',after);
     }
   }
   if(pos>=0 && s.includes(entry))continue;
   if(pos<0)throw new Error('No source list for moved date in '+rel+': '+item.label);
   s=s.slice(0,pos)+entry+s.slice(pos);
 }
 return s;
}

function run() {
 let changed=0, pages=0;
 function walk(dir) {
   for (const e of fs.readdirSync(dir,{withFileTypes:true})) {
     if(e.name.startsWith('.'))continue;
     const full=path.join(dir,e.name);
     if(e.isDirectory()){
       if(!(dir===root && skip.has(e.name)))walk(full);
     }else if(e.isFile() && e.name.endsWith('.html')){
       pages++;
       const a=fs.readFileSync(full,'utf8');
       const b=processHTML(a,path.relative(root,full));
       if(a!==b){fs.writeFileSync(full,b);changed++;}
     }
   }
 }
 walk(root);
 console.log('2027 bylines: '+changed+' of '+pages+' HTML pages updated');
}
if(require.main===module)run();
module.exports={processHTML};
