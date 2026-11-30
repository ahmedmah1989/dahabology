(function(){
 'use strict';
 const $=id=>(document.getElementById(id)||document.createElement('div'));
 const f=v=>Number.isFinite(v)?v.toLocaleString('ar-EG-u-nu-latn',{maximumFractionDigits:0})+' جنيه':'غير متاح';
 const t=v=>Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'غير منشور';
 function validOffer(o,now=Date.now()){
  const stamp=Date.parse(o.sourceTime);
  return o.status==='observed'&&o.identityVerified===true&&o.inStock===true&&[o.manufacturingIncluded,o.taxIncluded,o.stampIncluded].every(x=>x===true)&&Number.isFinite(o.listedPrice)&&o.listedPrice>0&&typeof o.sourceTime==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(o.sourceTime)&&Number.isFinite(stamp)&&now-stamp<=300000&&stamp-now<=120000;
 }
 const BASIC_KINDS=new Set(['quarter','half','pound','bars','ounce']);
 function safeSource(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch(_){return false;}}
 function displayable(o,now=Date.now()){
  const checked=Date.parse(o.checkedAt);
  return BASIC_KINDS.has(o.kind)&&safeSource(o.url)&&o.status==='observed'&&o.identityVerified===true&&Number.isFinite(o.listedPrice)&&o.listedPrice>0&&typeof o.checkedAt==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(o.checkedAt)&&Number.isFinite(checked)&&now-checked<=86400000&&checked-now<=120000;
 }
 function observationDelayed(o,now=Date.now()){const checked=Date.parse(o?.checkedAt);return !Number.isFinite(checked)||checked>now+120000||now-checked>600000;}
 function productRows(data,id){const c=(data.catalog||[]).find(c=>c.id===id);return (data.offers||[]).filter(o=>o.productId===id&&c&&BASIC_KINDS.has(c.kind)&&o.kind===c.kind&&o.karat===c.karat&&Math.abs(o.weight-c.weight)<.000001);}
 // A store that lists the making charge on its own (not inside the price) gets it added, so totals compare fairly.
 function addsMaking(o){return o.manufacturingIncluded!==true&&!Number.isFinite(o.makingAndVAT)&&Number.isFinite(o.declaredMakingCharge)&&o.declaredMakingCharge>0;}
 function totalCost(o){return o.listedPrice+(addsMaking(o)?o.declaredMakingCharge:0);}
 function groupMerchants(rows){return [...new Set(rows.map(o=>o.store))].map(store=>({store,offers:rows.filter(o=>o.store===store)}));}
 function priceChange(o){const prev=o.previousPrice,at=Date.parse(o.previousCheckedAt),checked=Date.parse(o.checkedAt);return Number.isFinite(prev)&&prev>0&&Number.isFinite(at)&&at<checked?{percent:(o.listedPrice-prev)/prev*100,at:o.previousCheckedAt}:null;}
 if(typeof module!=='undefined')module.exports={netGramRows,totalCost,validOffer,displayable,productRows,priceChange,safeSource,groupMerchants,observationDelayed};
 if(typeof document==='undefined')return;
 let catalogData=null,selected='pound',refreshBusy=false,selectedStores=null;
 try{const saved=JSON.parse(sessionStorage.getItem('dhb-merchant-selection'));if(Array.isArray(saved))selectedStores=new Set(saved.filter(v=>typeof v==='string'));}catch(_){}
 const productPage=!!document.getElementById('productOfferCards');
 const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 // Names as people say them: Arabic brand names, and "آل حسن" with its price source as a small note.
 const BRAND_AR={'El Galla':'الجلا','BTC':'بي تي سي','Gold Era':'جولد إيرا'};
 const brandName=b=>BRAND_AR[b]||b||'';
 const storeName=s=>{const n=String(s||'').replace(/\s*عبر\s+.+$/,'');return BRAND_AR[n]||n;};
 const storeVia=s=>{const m=/عبر\s+(.+)$/.exec(s||'');return m?'السعر منقول من '+m[1]:'';};
 const weight=c=>c.kind==='ounce'?'أونصة ترويسية ≈ 31.1035 جرام':c.weight+' جرام';
 async function load(path){const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);try{const r=await fetch(path+'?t='+Date.now(),{cache:'no-store',signal:c.signal});if(!r.ok)throw Error();return await r.json();}finally{clearTimeout(timer);}}
 function renderProduct(){
  if(!catalogData||!productPage)return;
  const data=catalogData,c=data.catalog.find(c=>c.id===selected)||data.catalog.find(c=>c.id==='pound');selected=c.id;
  $('selectedProductName').textContent=c.name;
  $('selectedProductSpec').textContent=weight(c)+' • عيار '+c.karat+(c.kind==='ounce'?' • سعر منتج فعلي بالجنيه، مستقل عن سعر الأونصة العالمي بالدولار':'');
  document.querySelectorAll('[data-product-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.productKind===c.kind)));
  $('barWeightControl').hidden=c.kind!=='bars';if(c.kind==='bars')$('barWeight').value=c.id;
  document.querySelectorAll('#barWeightChips button').forEach(b=>b.setAttribute('aria-pressed',String(b.value===c.id)));
  $('productPermalink').href=(window.DHB_BASE||'')+'products/'+c.id+'/';
  // The picker follows the chosen product: a store with no price for it is shown greyed, unticked and disabled, after the priced ones.
  const priced=new Set(productRows(data,c.id).filter(o=>displayable(o)).map(o=>o.store));
  document.querySelectorAll('#storeFilter .merchant-choice').forEach(l=>{const i=l.querySelector('input'),has=priced.has(i.value);i.disabled=!has;i.checked=has&&selectedStores.has(i.value);l.classList.toggle('off',!has);l.style.order=has?0:1;});
  const selectedRows=productRows(data,c.id).filter(o=>displayable(o)&&selectedStores?.has(o.store)&&(!$('stockOnly').checked||o.inStock===true));
  $('offersStatus').textContent=selectedRows.length?'أسعار المنتج بالجنيه المصري • راجع شمول الرسوم قبل الشراء':'السعر غير متاح حاليًا لهذا المنتج';
  renderRetailers(data,c);renderMerchantComparison(selectedRows,c);renderNetGram(data,c);
  const cards=$('productOfferCards');cards.replaceChildren();
  const sorted=[...selectedRows].sort((a,b)=>(a.inStock===false)-(b.inStock===false)||totalCost(a)-totalCost(b));
  const cheapest=sorted.filter(o=>o.inStock!==false).length>1?sorted[0]:null;
  sorted.forEach((o,i)=>{
   const card=element('article','retail-card'+(o===cheapest?' best':''));
   if(o===cheapest)card.append(element('span','best-tag','الأقل سعرًا'));
   const h=element('h3','','محل: '+(storeName(o.store)||'محل ذهب'));card.append(h);
   if(storeVia(o.store))card.append(element('p','x-note via',storeVia(o.store)));
   card.append(element('div','source-type',o.brand?'ماركة: '+brandName(o.brand):'الماركة مش منشورة'),element('p','retail-price',f(totalCost(o))));
   // The big number is always what the buyer pays; a making charge the store lists outside its price is already added in.
   if(addsMaking(o))card.append(element('p','x-note with-making','شامل مصنعية مكتوبة لوحدها '+f(o.declaredMakingCharge)+' • من غيرها '+f(o.listedPrice)));
   const ch=priceChange(o);if(ch&&Math.abs(ch.percent)>=0.005)card.append(element('p','x-note chg',(ch.percent>0?'زاد ':'نزل ')+'\u2066'+Math.abs(ch.percent).toFixed(2)+'%\u2069 من آخر فحص'));
   card.append(element('span','badge',o.inStock===false?'غير متوفر حاليًا':o.priceKind==='indicative'?'سعر استرشادي • الإجمالي يراجع قبل الشراء':'سعر المنتج'));
   const facts=element('dl','retail-facts');
   const lines=[['الوزن والعيار',weight(c)+' • عيار '+c.karat],['المصنعية والضريبة',Number.isFinite(o.makingAndVAT)?f(o.makingAndVAT)+' ضمن الإجمالي':o.manufacturingIncluded===true&&o.taxIncluded===true?'مشمولة':Number.isFinite(o.declaredMakingCharge)?'مصنعية معلنة '+f(o.declaredMakingCharge)+' • يُراجع شمولها والضريبة في السعر':'يُراجع شمولها قبل الشراء'],['الدمغة والشحن',o.stampIncluded===true?'الدمغة مشمولة • الشحن يُراجع عند الشراء':'يُراجع شمولها قبل الشراء'],['آخر فحص',t(o.checkedAt)+(observationDelayed(o)?' • تحديث متأخر':'')]];
   lines.forEach(([label,value])=>{const item=element('div');item.append(element('dt','',label),element('dd','',value));facts.append(item);});card.append(facts);
   if(Number.isFinite(o.buybackPrice))card.append(element('p','x-note','إعادة الشراء: '+f(o.buybackPrice)+' • وفق الفحص وشروط التغليف'));
   if(Number.isFinite(o.buybackPrice)&&o.buybackPrice>0){const diff=o.listedPrice-o.buybackPrice;card.append(element('div','liquidity-note','فرق التسييل: '+(diff>=0?'نقص ':'زيادة ')+f(Math.abs(diff))+' • الفرق بين السعرين المعلنين قبل أي رسوم إضافية.'));}
   const compare=element('button','x-btn ghost','أضف للمقارنة');compare.type='button';compare.addEventListener('click',()=>{
    if(compare.dataset.added){const t=$('comparisonTool');if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});return;}
    const detail={name:c.name+' • '+storeName(o.store)+(o.brand?' • '+brandName(o.brand):''),weight:c.weight,karat:c.karat,total:totalCost(o),buyback:Number.isFinite(o.buybackPrice)?o.buybackPrice:null,final:false};
    window.dispatchEvent(new CustomEvent('dhb-compare-add',{detail}));
    // The button itself confirms the add and becomes the way to the comparison.
    if(detail.added){compare.dataset.added='1';compare.textContent='اتضاف ✓ شوف المقارنة ('+detail.added+')';}
   });card.append(compare);
   cards.append(card);
  });
  if(!selectedRows.length)cards.append(element('p','notice','لا يوجد عرض موثق وحديث لهذا المنتج مع الفلاتر الحالية. لا نعرض أسعارًا تقديرية بدلًا منه.'));
 }

 function renderMerchantComparison(rows,c){
  // One compact row per offer, cheapest first, sized to fit a phone without sideways scrolling.
  const host=$('merchantComparison');host.replaceChildren();
  if(!rows.length){host.append(element('p','notice',selectedStores?.size?'مفيش أسعار للمحلات المختارة للمنتج ده.':'اختار محل واحد أو أكتر علشان تظهر الأسعار جنب بعض.'));return;}
  const list=[...rows].sort((a,b)=>(a.inStock===false)-(b.inStock===false)||totalCost(a)-totalCost(b)),min=totalCost(list[0]);
  const table=element('table','mc-table'),head=element('tr');['المحل','السعر','الفرق','المصنعية'].forEach(h=>{const th=element('th','',h);th.scope='col';head.append(th);});
  const thead=element('thead');thead.append(head);table.append(element('caption','',c.name+' • '+weight(c)+' • عيار '+c.karat),thead);
  const body=element('tbody');
  list.forEach((o,i)=>{const cost=totalCost(o),tr=element('tr',o.inStock!==false&&cost===min&&list.length>1?'best':(o.inStock===false?'out':''));
   const who=element('th');who.scope='row';who.append(element('b','',storeName(o.store)));if(o.brand)who.append(element('small','',brandName(o.brand)));
   const mk=Number.isFinite(o.makingAndVAT)?f(o.makingAndVAT):Number.isFinite(o.declaredMakingCharge)?f(o.declaredMakingCharge):'—';
   tr.append(who,element('td','p',f(cost).replace(' جنيه','')),element('td','d',o.inStock===false?'مش متوفر':cost===min?'الأرخص':'+'+f(cost-min).replace(' جنيه','')),element('td','m',mk.replace(' جنيه','')+(addsMaking(o)?' *':'')));
   body.append(tr);});
  table.append(body);host.append(table,element('p','x-note','الأرقام بالجنيه. السعر هنا شامل المصنعية. * المحل ده كاتب المصنعية لوحدها برّه السعر، فضفناها علشان المقارنة تبقى عادلة.'));
 }
 // Net-gram view: the cheapest in-stock offer of every product, divided by its pure gold (weight × karat ÷ 24).
 function netGramRows(data,now=Date.now()){
  return (data.catalog||[]).filter(c=>BASIC_KINDS.has(c.kind)).map(c=>{
   const best=productRows(data,c.id).filter(o=>displayable(o,now)&&o.inStock!==false&&o.priceKind!=='indicative').sort((a,b)=>totalCost(a)-totalCost(b))[0];
   if(!best)return null;const pure=c.weight*c.karat/24;
   return {id:c.id,name:c.name,kind:c.kind,karat:c.karat,weight:c.weight,price:totalCost(best),store:best.store,pure,perGram:totalCost(best)/pure};
  }).filter(Boolean).sort((a,b)=>a.perGram-b.perGram);
 }
 function renderNetGram(data,c){
  const host=$('netGram');host.replaceChildren();const rows=netGramRows(data);
  if(!rows.length){host.append(element('p','notice','مفيش أسعار متاحة دلوقتي للمقارنة.'));return;}
  const min=rows[0].perGram,table=element('table','mc-table ng-table'),head=element('tr');
  ['المنتج','للجرام الصافي','أغلى بـ'].forEach(h=>{const th=element('th','',h);th.scope='col';head.append(th);});
  const thead=element('thead');thead.append(head);table.append(thead);const body=element('tbody');
  rows.forEach((r,i)=>{const tr=element('tr',(i===0?'best':'')+(c&&r.id===c.id?' me':''));
   const who=element('th');who.scope='row';const a=element('a','',r.name);a.href=(window.DHB_BASE||'')+'products/'+r.id+'/';who.append(a,element('small','',(r.kind==='ounce'?'31.1 جم':r.weight+' جم')+' • عيار '+r.karat+' • '+storeName(r.store)));
   const pct=(r.perGram-min)/min*100;
   tr.append(who,element('td','p',f(r.perGram).replace(' جنيه','')),element('td','d',i===0?'الأرخص':'+'+f(r.perGram-min).replace(' جنيه','')+(pct>=0.1?' ('+pct.toFixed(1)+'%)':'')));body.append(tr);});
  table.append(body);
  const pound=rows.find(r=>r.id==='pound'),bar=rows.find(r=>r.id==='bar10'),out=[table];
  if(pound&&bar){const d=pound.perGram-bar.perGram;out.push(element('p','ng-say','الجنيه الدهب '+(d>0?'أغلى':'أرخص')+' من سبيكة 10 جرام بـ '+f(Math.abs(d))+' في كل جرام صافي، يعني '+f(Math.abs(d)*pound.pure)+' في الجنيه كله.'));}
  out.push(element('p','x-note','الأرقام بالجنيه، وده سعر الشراء بس. المنتجات الصغيرة مصنعيتها أعلى للجرام، وإعادة البيع بتختلف من محل لمحل.'));
  host.append(...out);
 }
 function renderSilverValues(q,now=Date.now()){
  const cells=document.querySelectorAll('#silverProducts td.sv');if(!cells.length)return;
  const at=Date.parse(q?.sourceTime),ok=q&&q.status==='available'&&q.currency==='EGP'&&q.unit==='gram'&&q.grades&&Number.isFinite(at)&&now-at<=86400000&&at-now<=120000;
  cells.forEach(td=>{const g=Number(td.dataset.g),p=ok&&q.grades[td.dataset.grade]?.sell;td.textContent=p>0&&g>0?f(g*p):'غير متاح';});
  const n=document.getElementById('silverValueNote');if(n&&ok)n.textContent='قيمة الفضة = الوزن × سعر بيع الجرام من آي صاغة ('+t(q.sourceTime)+' القاهرة)، من غير مصنعية، فسعر المنتج في المحل هيبقى أعلى.';
 }
 function renderRetailers(data,c){
  // Coverage answers "who sells THIS product": price or "no price", then how many other products the store has.
  const host=$('retailerCoverage');host.replaceChildren();
  const rows=c?productRows(data,c.id).filter(o=>displayable(o)):[];
  [...new Set((data.offers||[]).filter(o=>displayable(o)).map(o=>o.store))].sort((x,y)=>rows.some(o=>o.store===y)-rows.some(o=>o.store===x)).forEach(name=>{
   const mine=rows.filter(o=>o.store===name).sort((a,b)=>totalCost(a)-totalCost(b)),other=(data.offers||[]).filter(o=>o.store===name&&displayable(o)&&(!c||o.productId!==c.id)).length;
   const card=element('article','retailer-status'+(mine.length?' available':''));
   card.append(element('h3','',storeName(name)),element('p','',mine.length?(mine.length>1?'من ':'')+f(totalCost(mine[0])):'مفيش سعر للمنتج ده'),element('span','x-note',(storeVia(name)?storeVia(name)+' • ':'')+(other?other+' منتجات تانية بسعر':'مفيش منتجات تانية بسعر')));
   host.append(card);
  });
 }
 function offers(data){
  if(data.schemaVersion!==2||!Array.isArray(data.catalog)||!data.catalog.length)throw Error('Missing product catalog');
  data={...data,catalog:data.catalog.filter(c=>BASIC_KINDS.has(c.kind)),offers:(data.offers||[]).filter(o=>displayable(o))};
  if(!data.catalog.length)throw Error('Missing basic products');
  catalogData=data;
  if(productPage){
   const names=[...new Set(data.offers.map(o=>o.store))].sort();
   if(selectedStores===null)selectedStores=new Set(names);else selectedStores=new Set([...selectedStores].filter(name=>names.includes(name)));
   const host=$('storeFilter');host.replaceChildren();
   names.forEach(name=>{const label=element('label','merchant-choice'),input=element('input');input.type='checkbox';input.value=name;input.checked=selectedStores.has(name);input.addEventListener('change',()=>{if(input.checked)selectedStores.add(name);else selectedStores.delete(name);persistMerchantSelection();renderProduct();});label.append(input,element('span','',storeName(name)),element('small','merchant-none','مفيش سعر للمنتج ده'));host.append(label);});
  }
  const weights=$('barWeight');weights.replaceChildren();data.catalog.filter(c=>c.kind==='bars').forEach(c=>{const o=element('option','',c.weight+' جرام • عيار '+c.karat);o.value=c.id;weights.append(o);});
  weights.value='bar10';
  {const chips=$('barWeightChips');chips.replaceChildren();data.catalog.filter(c=>c.kind==='bars').forEach(c=>{const b=element('button','bar-chip',c.weight+' جم');b.type='button';b.value=c.id;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>choose(c.id));chips.append(b);});}
  const summary=$('productSummary');summary.replaceChildren();
  ['quarter','half','pound','bar10','ounce'].forEach(id=>{
   const c=data.catalog.find(p=>p.id===id);if(!c)return;
   const available=productRows(data,id).filter(o=>displayable(o));
   const representative=available.find(o=>o.inStock===true)||available.find(o=>o.inStock!==false)||available[0];
   const link=element('a','product-summary-card');link.href=(window.DHB_BASE||'')+'products/'+id+'/';
   link.append(element('span','label',c.name),element('strong','summary-price',representative?f(representative.listedPrice):'غير متاح'),element('span','small',weight(c)+' • عيار '+c.karat),element('span','small',representative?storeName(representative.store)+' • فحص '+t(representative.checkedAt)+' القاهرة'+(observationDelayed(representative)?' • تحديث متأخر':''):'انتظار السعر'));
   link.append(element('span','summary-action','تفاصيل المنتج ←'));
   summary.append(link);
  });
  route();
 }
 function choose(id){if(catalogData?.catalog.some(c=>c.id===id)){if(id!==selected)location.href=(window.DHB_BASE||'')+'products/'+id+'/';}}
 function route(){const [panel,id]=location.hash.slice(1).split('/');const want=panel==='products'&&id?id:window.DHB_PRODUCT;if(catalogData?.catalog.some(c=>c.id===want))selected=want;renderProduct();}
 document.querySelectorAll('[data-product-kind]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.productKind==='bars'?$('barWeight').value||'bar10':b.dataset.productKind)));
 $('barWeight').addEventListener('change',()=>choose($('barWeight').value));
 window.addEventListener('hashchange',route);
 function telegram(data){
  const status=data.service?.status,checked=Date.parse(data.service?.checkedAt),recent=Number.isFinite(checked)&&Date.now()-checked<=30*60000;
  const names={awaiting_configuration:'المفاتيح غير موصولة',connection_needs_review:'الربط يحتاج مراجعة',waiting_for_fresh_synchronized_quotes:'انتظار أسعار محلية حديثة ومصادر صالحة للمقارنة',local_monitoring_gap_waiting:'مراقبة القمم والهبوط المحلي جاهزة؛ تنبيهات الفجوة تنتظر مصادر حديثة ومتزامنة',baseline_created:'الربط جاهز وتم إنشاء مرجع صامت للمقارنة',no_material_change:'لم يتحقق تغير مهم يستدعي رسالة',sent:'أُرسل تنبيه لتغير مهم',delivery_needs_review:'نتيجة إرسال سابق تحتاج مراجعة قبل إعادة المحاولة'};
  $('telegramStatus').textContent=(recent?'':'حالة محفوظة؛ لم يصل فحص خلال آخر 30 دقيقة. ')+(names[status]||'الحالة لم تصل بعد')+' • آخر فحص '+t(data.service?.checkedAt);
  $('telegramConnection').textContent=data.connection?.status==='confirmed'?'Telegram أكد إرسال رسالة تأكيد الربط؛ لا يثبت ذلك فتحها أو قراءتها.':'لا يوجد تأكيد موثق لرسالة الربط حتى الآن.';
 }
 function catalogError(message){
  if(catalogData){offers(catalogData);$('offersStatus').textContent=message+' جرّب مرة أخرى لاحقًا.';}
  else{$('offersStatus').textContent=message;$('productSummary').replaceChildren(element('p','notice',message));}
 }
 async function refresh(){
  if(refreshBusy)return;refreshBusy=true;if(productPage){$('refresh').disabled=true;$('fetchStatus').textContent='تحميل أسعار المحلات…';}
  const D=window.DHB_DATA||'data/';
  if(productPage||document.getElementById('productSummary')){
   try{offers(await load(D+'offers.json'));}catch(_){catalogError('تعذر تحميل أسعار المنتجات.');}
  }
  if(document.querySelector('#silverProducts td.sv')){
   try{renderSilverValues((await load(D+'quotes.json')).sources?.isagha_silver);}catch(_){renderSilverValues(null);}
  }
  if(document.getElementById('telegramStatus')){
   try{telegram(await load(D+'alert-state.json'));}catch(_){$('telegramStatus').textContent='حالة التنبيهات غير متاحة.';}
  }

  refreshBusy=false;if(productPage){$('refresh').disabled=false;$('fetchStatus').textContent='';}
 }
 function persistMerchantSelection(){try{sessionStorage.setItem('dhb-merchant-selection',JSON.stringify([...selectedStores]));}catch(_){}}
 function chooseAllStores(all){selectedStores=new Set(all?(catalogData?.offers||[]).map(o=>o.store):[]);persistMerchantSelection();renderProduct();}
 if(productPage){$('storesAll').addEventListener('click',()=>chooseAllStores(true));$('storesNone').addEventListener('click',()=>chooseAllStores(false));$('stockOnly').addEventListener('change',renderProduct);$('refresh').addEventListener('click',refresh);}
 refresh();setInterval(refresh,60000);
})();
