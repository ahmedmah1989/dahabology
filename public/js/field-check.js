/* One way to tell people a number they typed can't be used: a short line right under the field, and a red edge on it.
   Empty fields are never an error (the page already says what to type). Arabic digits and thousands commas are accepted. */
(function(){
 function parse(v){var s=String(v==null?'':v).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/[٬,\s]/g,'').replace(/٫/g,'.');return /^\d+(\.\d+)?$/.test(s)?Number(s):NaN;}
 // Why a typed value is not usable, or '' when it is fine (or blank). o: {zero:true allows 0, max:number, maxMsg:text}
 function problem(raw,o){o=o||{};var s=String(raw==null?'':raw).trim();if(!s)return '';
  if(/^[-−–]/.test(s))return 'الرقم لازم يكون أكبر من صفر.';
  var n=parse(s);if(!Number.isFinite(n))return 'اكتب أرقام بس، من غير حروف أو علامات.';
  if(n===0&&!o.zero)return 'الرقم لازم يكون أكبر من صفر.';
  if(o.max&&n>o.max)return o.maxMsg||'الرقم ده كبير قوي. راجعه تاني.';
  return '';}
 function show(input,msg){if(!input)return;var id=input.id+'Err',p=document.getElementById(id);
  if(!msg){if(p)p.remove();input.removeAttribute('aria-invalid');input.classList.remove('x-bad');return;}
  if(!p){p=document.createElement('p');p.id=id;p.className='x-ferr';p.setAttribute('role','alert');input.insertAdjacentElement('afterend',p);}
  p.textContent=msg;input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',id);input.classList.add('x-bad');}
 function check(input,o){var m=problem(input&&input.value,o);show(input,m);return !m;}
 var api={parse:parse,problem:problem,show:show,check:check};
 if(typeof module!=='undefined')module.exports=api;
 if(typeof window!=='undefined')window.DHB_FIELD=api;
})();
