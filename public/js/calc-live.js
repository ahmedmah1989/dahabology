/* Mobile only: repeats the result right under the inputs so it stays visible while the keyboard is open. */
(function(){
 var src=document.getElementById('cResult'),lbl=document.getElementById('cResultLabel'),box=document.getElementById('cLive'),
  l2=document.getElementById('cLiveLbl'),v2=document.getElementById('cLiveVal');
 if(!src||!box)return;
 function sync(){var v=(src.textContent||'').trim();var ok=v&&v!=='\u2014'&&v!=='-';box.hidden=false;box.classList.toggle('empty',!ok);if(!ok){var al=document.getElementById('cAmountLabel');l2.textContent=(al&&/الوزن/.test(al.textContent)?'اكتب الوزن':'اكتب المبلغ')+' لتظهر النتيجة هنا';v2.textContent='';return;}l2.textContent=(lbl&&lbl.textContent||'').trim()+':';v2.textContent=v;}
 new MutationObserver(sync).observe(src.parentNode,{childList:true,characterData:true,subtree:true});sync();
})();
