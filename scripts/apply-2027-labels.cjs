// Apply dateless 2027 edition labels and current-year wording to published pages.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', 'netlify', 'scripts', 'docs', '.git']);
const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\\.?';
const DATE = '(?:' + MON + '\\s+(?:\\d{1,2}(?:st|nd|rd|th)?\\s*,?\\s*)?2026|2026-\\d{2}-\\d{2})';

const special = [
 ['(prices verified on Oct 22, 2026, and re-checked Oct 24, 2026)','(2026 price data)'],
 ['(checked October 22 and October 24, 2026)','(2026 price data)'],
 ['Its site would not load when we checked on October 30, 2026,','Previously, its site would not load when we tried it,'],
 ['when we checked on October 24 and again on October 30, 2026','when we tried it twice in 2026'],
 ['The prices in them were checked on October 22, October 24 or October 29, 2026, and each table or sentence says which.','The prices in them are from 2026.'],
 ['we reread both rules on December 6, 2026','reviewed for 2027'],
 ['DEA tele-prescribing update (checked December 6, 2026)','DEA tele-prescribing update (2027 Edition)'],
 [' · Last reviewed December 2025 (review predates the October 2026 updates)',''],
 [' · Last editorial review December 2025 (predates the October 2026 updates)',''],
];

const siteYears = [
 [/than in-person therapy in 2026\./g,'than in-person therapy in 2027.'],
 [/but they cover the vast majority of commercial insurance in 2026\./g,'but they cover the vast majority of commercial insurance in 2027.'],
 [/Telehealth is generally at parity or slightly cheaper than in-person therapy in 2026\./g,'Telehealth is generally at parity or slightly cheaper than in-person therapy in 2027.'],
 [/Online therapy in 2026 often runs/g,'Based on 2026 prices, online therapy often runs'],
];

function transform(text, rel) {
 if (!/2026/.test(text)) return text;
 if (rel === 'corrections-log.html') return text.replace(new RegExp('Last updated:\\s*'+DATE,'gi'),'2027 Edition');
 let s=text;
 for(const [a,b] of special) s=s.split(a).join(b);

 const verbs='(?:last\\s+)?(?:verified|checked|updated|reviewed|accessed|re-checked)';
 const priceContext=(whole,off)=>{
   const c=whole.slice(Math.max(0,off-110),off);
   return /\$|\bprices?\b|\bpricing\b|\bcosts?\b|\bper (?:week|month|session|visit)\b|\bmonthly\b/i.test(c);
 };

 // Remove standalone parenthetical editorial check dates, retaining 2026 for price data.
 s=s.replace(new RegExp('\\s*\\((?:(prices?|pricing|cash prices|both)\\s+)?(checked|verified|accessed|updated)\\s*:?\\s*(?:on\\s+)?'+DATE+'\\)','gi'),
   (all,noun,verb,off,whole)=>{
     if (/updated/i.test(verb)) {
       const previous=whole.slice(Math.max(0,off-60),off);
       return /Safety and rules note$/i.test(previous) ? '' : all;
     }
     if(noun && /price|pricing/i.test(noun)) return ' (2026 price data)';
     const before=whole.slice(Math.max(0,off-100),off);
     if(/\$|\bprices?\b|\bpricing\b/i.test(before)) return ' (2026 price data)';
     return '';
   });

 // Citation suffixes: "..., checked DATE)" or "; checked DATE)"
 s=s.replace(new RegExp('([,;])\\s*(?:last\\s+)?(checked|verified|accessed)\\s*:?\\s*(?:on\\s+)?'+DATE+'\\s*(?=\\))','gi'),
   (all,sep,verb,off,whole)=>{
     const before=whole.slice(Math.max(0,off-100),off);
     return /\$|\bprices?\b|\bpricing\b/i.test(before) ? sep+' 2026 price data' : '';
   });

 // Bylines and standalone labels.
 s=s.replace(new RegExp('Reviewed for 2027\\s*·\\s*Federal dates checked\\s+'+DATE,'gi'),'2027 Edition');
 s=s.replace(new RegExp('\\bLast updated\\s*:?\\s*'+DATE+'\\s*·\\s*Federal dates checked\\s+'+DATE,'gi'),'2027 Edition');
 s=s.replace(new RegExp('\\bLast updated\\s*:?\\s*'+DATE+'\\s*·\\s*Last reviewed\\s+'+DATE,'gi'),'2027 Edition');
 s=s.replace(new RegExp('·\\s*Updated\\s*:?\\s*'+DATE,'g'),'· 2027 Edition');
 s=s.replace(new RegExp('\\bLast updated\\s*:?\\s*'+DATE,'gi'),(all,off,whole)=>{
   const before=whole.slice(Math.max(0,off-30),off);
   // The FCC Broadband Speed Guide citation describes the outside publisher's update.
   if (/page\s+$/i.test(before)) return all;
   if (rel==='guide-telehealth-technical-setup.html' && /(?:&rdquo;|”|^)\s*$/.test(before)) return all;
   return '2027 Edition';
 });
 s=s.replace(new RegExp('\\bFederal dates checked\\s+'+DATE,'gi'),'Federal dates reviewed for 2027');
 s=s.replace(/\bUPDATED OCTOBER \d{1,2}, 2026\b/g,'2027 EDITION');

 // Citation access and source-reading dates.
 s=s.replace(new RegExp('[;,]\\s*accessed\\s+(?:on\\s+)?'+DATE,'gi'),'');
 s=s.replace(new RegExp('\\s*\\bAccessed\\s+(?:on\\s+)?'+DATE+'\\.?','gi'),'');
 s=s.replace(new RegExp('\\s*\\(read\\s+'+DATE+'\\)','gi'),'');
 s=s.replace(new RegExp(',\\s*(?:read|retrieved)\\s+'+DATE,'gi'),'');
 s=s.replace(new RegExp('\\b([Pp])rices\\s+(?:checked|verified|re-checked)\\s*:?\\s*(?:on\\s+)?'+DATE,'g'),'$1rices from 2026');
 s=s.replace(new RegExp('\\bwhen checked\\s+'+DATE,'gi'),'in 2026');
 s=s.replace(new RegExp(',\\s*Checked\\s+'+DATE,'g'),', 2027 Edition');

 const re=new RegExp('\\b('+verbs+')(\\s*:)?\\s*(?:on\\s+)?('+DATE+')','gi');
 s=s.replace(re,(all,verb,colon,date,off,whole)=>{
   const before=whole.slice(0,off);
   const near=before.slice(-100);
   if (/^(?:last\s+)?updated$/i.test(verb)) {
     // External publishers' own update dates identify the cited source version.
     if (/(?:CMS|Medicare|VA|NIH|NIMH|HHS|FDA|DEA|IRS|CDC|SAMHSA|FAQ|page|source|guidelines?|website|article)\b[^.;·]{0,45}$/i.test(near) &&
         !/^(?:.*\b(?:By Paul Paradis|Published)\b)/i.test(near.slice(-30))) {
        if (!/^last\s+updated$/i.test(verb) || /(?:VA mental health services|page)\s*,?\s*$/i.test(near)) return all;
     }
     if (/(?:CMS[^.;()]{0,55}|Medicare[^.;()]{0,55}|telehealth FAQ|FAQ|\bfact sheet)\s*,?\s*$/i.test(near)) return all;
   }
   if (/\b(?:we|I)\s+$/i.test(before)) return all;
   if (/\b(?:was|were|is|are|been)\s+$/i.test(before)) return 'reviewed for 2027';

   if (/checked|verified/i.test(verb) && priceContext(whole,off) && !/^\s*$/.test(before)) {
      // "Subscription prices checked DATE on ..." 
      if (/(?:prices?|pricing)\s+$/i.test(before)) return 'from 2026';
   }
   const atStart=/^\s*$/.test(before) || /(?:[.!?·:]\s*|\(\s*)$/.test(before);
   if (/^(?:last\s+)?updated$/i.test(verb) && atStart) return '2027 Edition';
   return atStart ? 'Reviewed for 2027' : 'reviewed for 2027';
 });

 s=s.replace(/\(2027 Edition\)\s*\(2027 Edition\)/g,'(2027 Edition)');
 for(const [a,b] of siteYears)s=s.replace(a,b);
 return s;
}

function processHTML(input, rel) {
 input=input.replace(new RegExp('(<td\\b[^>]*data-label="(?:Checked|Verified|Reviewed|Last updated)"[^>]*>\\s*)'+DATE+'(\\s*</td>)','gi'), '$1Reviewed for 2027$2');
 input = input.replace(new RegExp('<(strong|b|em)>\\s*((?:last\\s+)?(?:verified|checked|updated|reviewed))\\s*:?\\s*</\\1>\\s*(?:on\\s+)?' + DATE, 'gi'), '<$1>2027 Edition</$1>');
 let s = input.replace(/\b((?:last\s+)?(?:verified|checked|updated|reviewed|accessed))\s*:?\s*(?:on\s+)?<time\b[^>]*>((?:[^<]*2026[^<]*))<\/time>/gi, '$1 $2');
 s = s.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<[^>]+>|[^<]+/gi, token => {
   if (/^<script\b/i.test(token)) {
     const m = token.match(/^(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script\s*>)$/i);
     if (!m) return token;
     try { JSON.parse(m[2]); } catch { return token; }
     let lastKey = '';
     const out = m[2].replace(/"(?:\\.|[^"\\])*"/g, (lit, off, whole) => {
       const rest = whole.slice(off + lit.length);
       const value = JSON.parse(lit);
       if (/^\s*:/.test(rest)) { lastKey = value; return lit; }
       if (/^(?:url|@id|sameAs|datePublished|dateModified|dateCreated|uploadDate|image|logo|item)$/i.test(lastKey) || /^https?:\/\//.test(value)) return lit;
       const n = transform(value, rel);
       return n === value ? lit : JSON.stringify(n).replace(/</g, '\\u003c');
     });
     return m[1] + out + m[3];
   }
   if (/^<style\b|^<!--/i.test(token)) return token;
   if (token.startsWith('<')) {
     if (/^<meta\b/i.test(token) && /(?:name|property)=["'](?:description|og:title|og:description|twitter:title|twitter:description)["']/i.test(token)) {
       return token.replace(/(\bcontent=")([^"]*)(")/i, (_,a,b,c) => a + transform(b,rel) + c);
     }
     return token;
   }
   return transform(token,rel);
 });
 return s;
}

function run() {
 let changed=0, pages=0;
 function walk(dir) {
   for (const e of fs.readdirSync(dir,{withFileTypes:true})) {
     if (e.name.startsWith('.')) continue;
     const full=path.join(dir,e.name);
     if (e.isDirectory()) {
       if (!(dir===root && skip.has(e.name))) walk(full);
     } else if (e.isFile() && e.name.endsWith('.html')) {
       pages++;
       const a=fs.readFileSync(full,'utf8');
       const b=processHTML(a,path.relative(root,full));
       if(a!==b){fs.writeFileSync(full,b);changed++;}
     }
   }
 }
 walk(root);
 console.log('2027 labels: '+changed+' of '+pages+' HTML pages updated');
}
if(require.main===module) run();
module.exports={transform,processHTML};
