/* Original quote age and observed transport state; never inferred from price changes. */
(function(){
'use strict';
const MAX=86400000,FRESH=300000;
function assess(q,now=Date.now()){
 const t=typeof q?.sourceTime==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(q.sourceTime)?Date.parse(q.sourceTime):NaN;
 const age=now-t,usable=q?.status==='available'&&Number.isFinite(t)&&age>=-120000&&age<=MAX;
 return {usable,fresh:usable&&age<=FRESH,age:Math.max(0,age),time:q?.sourceTime};
}
function when(v){return Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'غير معروف';}
function describe(q,now=Date.now()){
 const a=assess(q,now);if(!a.usable)return 'التسعيرة غير متاحة أو تجاوزت 24 ساعة؛ لا يوجد تسعير تلقائي.';
 return '';
}
function connection(t){
 if(!t)return 'لم يُتحقق من الاتصال بعد.';
 const stamp=t.lastOnline?' • آخر فحص ناجح أونلاين: '+when(t.lastOnline)+' القاهرة':'';
 if(t.mode==='network')return '';
 if(t.mode==='cache')return (t.offline?'غير متصل؛ نعرض بيانات محفوظة':'تعذر جلب أحدث ملف؛ نعرض بيانات محفوظة')+stamp;
 return (t.offline?'غير متصل؛ تعذر فحص الأسعار':'تعذر التحقق من أحدث الأسعار')+stamp;
}
// Last published figure of a quote that is too old to use. Display only: callers must not feed it into any calculation.
function lastPublished(q,label,unit,now=Date.now()){
 const t=typeof q?.sourceTime==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(q.sourceTime)?Date.parse(q.sourceTime):NaN;
 const v=Number(q?.sell);
 if(q?.status!=='available'||!Number.isFinite(t)||!(v>0)||assess(q,now).usable||t>now+120000)return '';
 const d=new Date(t).toLocaleString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
 return 'آخر سعر منشور ('+label+'): '+v.toLocaleString('en-US',{maximumFractionDigits:2})+' '+unit+'، '+d+' بتوقيت القاهرة. أقدم من 24 ساعة، فمش داخل في أي حساب.';
}
// Official daily reference, date only. Never passes the 24-hour live-quote gate; the explicit reference scenario uses its original date.
function official(q,now=Date.now()){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(q?.quoteDate||'');const v=Number(q?.sell);
 if(q?.status!=='available'||!m||!Number.isFinite(v)||!(v>0))return null;
 const t=Date.UTC(+m[1],+m[2]-1,+m[3],12);
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now).split('-').map(Number);
 const today=Date.UTC(parts[0],parts[1]-1,parts[2],12),days=Math.round((today-t)/86400000);
 // Never a future date. Too old (more than 10 days, enough for a long holiday) is not shown as the current official rate.
 if(!Number.isFinite(t)||new Date(t).getUTCMonth()!==+m[2]-1||days<0||days>10)return null;
 const d=new Date(t).toLocaleDateString('ar-EG-u-nu-latn',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
 return {sell:v,quoteDate:q.quoteDate,days,value:v.toLocaleString('en-US',{maximumFractionDigits:2}),label:'الدولار بالمركزي',text:'متوسط سوق، سعر البيع، '+d};
}
// A daily CBE reference is not a timestamped quote. It is only an explicitly dated scenario input.
function reference(sources,now=Date.now()){return official(sources?.cbe,now);}
function implied(sources,now=Date.now()){
 const g=sources?.isagha,o=sources?.gold,l=g?.['24']?.sell;
 return assess(g,now).usable&&assess(o,now).usable&&Number.isFinite(l)&&Number.isFinite(o.sell)&&l>0&&o.sell>0?l/(o.sell/31.1034768):null;
}
// Second local sell price (Dahab Zaman gram, published by gold-board as crosschecks.dahabzaman). Sell only, no buy.
// Used for display only when iSagha is unusable, or iSagha is over 2 hours old and the backup is fresh and differs by 1% or more.
const BACKUP_AGE=3600000,LAG=7200000,DIFF=0.01;
function localQuote(body,now=Date.now()){
 const d=body?.crosschecks?.dahabzaman,s21=Number(d?.['21']?.sell),s24=Number(d?.['24']?.sell),a=assess(d,now);
 if(!a.usable||a.age>BACKUP_AGE||!(s21>0)||!(s24>0)||Math.abs(s24/(s21*24/21)-1)>0.005)return null;
 return {status:'available',sourceTime:d.sourceTime,'21':{sell:s21},'24':{sell:s24},backup:'dahabzaman',name:'دهب زمان'};
}
function withLocal(body,now=Date.now()){
 const sources=body?.sources||{},g=sources.isagha,b=localQuote(body,now),a=assess(g,now),v=Number(g?.['21']?.sell);
 const use=b&&(!a.usable||!(v>0)||(a.age>LAG&&Math.abs(b['21'].sell/v-1)>=DIFF));
 return {sources:use?{...sources,isagha:b}:sources,backup:!!use};
}
// One date style for the whole app: "29 نوفمبر 2026" (or without the year). Input is a YYYY-MM-DD day.
function day(v,year=true){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');if(!m)return v||'';return new Date(Date.UTC(+m[1],+m[2]-1,+m[3],12)).toLocaleDateString('ar-EG-u-nu-latn',{timeZone:'UTC',day:'numeric',month:'long',...(year?{year:'numeric'}:{})});}
const api={day,assess,when,describe,connection,lastPublished,official,reference,implied,localQuote,withLocal};
if(typeof module!=='undefined')module.exports=api;
if(typeof window!=='undefined')window.DHB_QUOTE=api;
})();
