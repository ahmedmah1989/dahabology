// Owner rule: the site never names where prices come from (stores used as price feeds, banks, data providers).
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const FORBIDDEN=/isagha|dahabzaman|crosschecks|\bcbe\b|banque|misr\b|goldtimo|آي ?صاغة|اي صاغة|دهب زمان|ذهب زمان|جولد تيمو|Gold ?Timo|بنك مصر|البنك الأهلي|البنك المركزي|دولار المركزي|مرجع المركزي|المركزي|Dahab ?Zaman|Banque Misr|المصدر:|من مصدر احتياطي|السعر منقول من|الجلا|El Galla|جولد إيرا|Gold Era|بي تي سي|\bBTC\b|آل حسن|lazurde|لازوردي|jsdelivr|currency-api/i;
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);if(e.isDirectory())return e.name==='vendor'?[]:files(p);return /\.(astro|html|js|mjs|css|json|webmanifest)$/.test(e.name)?[p]:[];});}
test('no user-visible price source names in pages, panels or scripts',()=>{
 for(const f of [...files('src'),...files('public')]){
  // Matching what the visitor types (e.g. /دولار|مركزي|بنك/) is fine; only shown text and comments are checked.
  const lines=fs.readFileSync(f,'utf8').split('\n');
  lines.forEach((l,i)=>{const hit=l.replace(/\/[^/\n]*(?:مركزي|بنك)[^/\n]*\/\.test/g,'').replace(/'دولار مركزي صاغه صرف بنك بنوك عمله cbe ضمني'/,'').match(FORBIDDEN);assert.ok(!hit,f+':'+(i+1)+' names a price source: '+(hit&&hit[0]));});
 }
});
