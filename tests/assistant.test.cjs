const test=require('node:test'),assert=require('node:assert/strict'),H=require('../public/js/assistant-help.js'),Q=require('../public/js/quote-state.js');
test('Arabic guide routes real program questions, unsafe requests and unknown questions',()=>{
 for(const [q,id] of [['إزاي أضيف قطعة؟','add'],['غرض الاقتناء في الكسر','purpose'],['الفاتورة والضريبة','invoice'],['سبب توقف المؤشر','gauge'],['المركزي والدولار الضمني','fx'],['سعر الذهب والدولار','prices'],['خصوصية بياناتي','privacy'],['رصيدي كام عندي','privacy'],['احفظ القطعة','safety'],['الزكاة','zakat'],['أشتري دلوقتي؟','advice'],['كلمة المرور','privacy']])assert.equal(H.find(q)?.id,id,q);
 assert.equal(H.find('ازاي','invoice').id,'invoice');assert.equal(H.find('مطعم فراخ'),null);
});
test('price responses use shared dated reference and exclude missing/stale inputs',()=>{
 const now=Date.parse('2026-11-21T12:00:00Z'),sourceTime='2026-11-21T11:00:00Z',sources={fx:{status:'available',sell:53.8629,quoteDate:'2026-11-19'},misr:{status:'available',sell:999,sourceTime},local:{status:'available',sourceTime,'24':{sell:6400},'21':{sell:5600}},gold:{status:'available',sourceTime,sell:4000}};
 let s=H.priceAnswer(sources,Q,now);assert.match(s,/53.86/);assert.match(s,/5,600/);assert.match(s,/بتاريخ/);assert.doesNotMatch(s,/صاغة|زمان|المصدر|المركزي/);assert.doesNotMatch(s,/999/);
 delete sources.fx;s=H.priceAnswer(sources,Q,now);assert.match(s,/مش متاح دلوقتي/);
 sources.local.sourceTime='2025-01-01T00:00:00Z';s=H.priceAnswer(sources,Q,now);assert.doesNotMatch(s,/5,600/);assert.match(s,/أقدم من 24 ساعة/);
});
test('guide has safe internal paths, no unsupported autonomous functions',()=>{
 for(const t of H.topics){assert.match(t.path,/^(account-preview|wallet|invoice|calculator|market|analysis|products|guide|privacy|zakat)\/$|^market\/#(analysis|live)$|^calculator\/#invoice$/);assert.ok(t.text.length>70);}
 assert.match(H.find('دهبي').text,/الحفظ الجديد يحتاج تسجيل الدخول/);
});
test('karat difference and buying questions reach their own answers',()=>{
 for(const [q,id] of [['ايه الفرق بين عيار 21 و 24','karat'],['عيار 24 أحسن ولا 21؟','karat'],['عايز اشتري جنيه ذهب','buy'],['اجيب سبيكة منين ارخص','buy'],['إزاي أضيف قطعة؟','add']])assert.equal(H.find(q)?.id,id,q);
 assert.match(H.topics.find(t=>t.id==='karat').text,/87\.5%/);
});
