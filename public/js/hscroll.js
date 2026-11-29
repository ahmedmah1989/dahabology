/* Makes every sideways-scrolling list visibly scrollable and movable on any device:
   edge fade, a ruler you can tap or drag, arrow buttons, mouse drag and mouse-wheel scrolling.
   RTL aware: in an RTL box scrollLeft runs from 0 (start, right edge) to -max. */
(function(){
 var SEL='.x-scroller,.tblw,.merchant-table-scroll,[data-hscroll]';
 function max(el){return Math.max(0,el.scrollWidth-el.clientWidth);}
 function rtl(el){return getComputedStyle(el).direction==='rtl';}
 // progress 0..1 from the inline start, whatever the direction
 function pos(el){var m=max(el);return m?Math.min(1,Math.abs(el.scrollLeft)/m):0;}
 function go(el,p,smooth){var m=max(el);p=Math.max(0,Math.min(1,p));el.scrollTo({left:(rtl(el)?-1:1)*p*m,behavior:smooth?'smooth':'auto'});}
 // SVG chevrons: text arrows like ‹ › get mirrored by the RTL page and end up pointing the same way.
 function arrow(label,d){var b=document.createElement('button');b.type='button';b.className='hs-step';b.setAttribute('aria-label',label);b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';return b;}
 function build(el){
  if(el.dataset.hsReady)return;el.dataset.hsReady='1';el.classList.add('hs-target');
  var bar=document.createElement('div');bar.className='hs-bar';bar.hidden=true;
  var hint=document.createElement('span');hint.className='hs-hint';hint.textContent='اسحب للمزيد';
  var track=document.createElement('span');track.className='hs-track';track.setAttribute('aria-hidden','true');
  var thumb=document.createElement('span');thumb.className='hs-thumb';track.appendChild(thumb);
  // In RTL the start is on the right: the right-pointing arrow goes back to the start, the left-pointing one shows more.
  var back=arrow('السابق','M9 5l7 7-7 7'),fwd=arrow('التالي','M15 5l-7 7 7 7');
  bar.append(hint,back,track,fwd);el.insertAdjacentElement('afterend',bar);
  var page=function(){return Math.max(120,el.clientWidth*0.8);};
  function step(dir){var m=max(el);if(!m)return;go(el,pos(el)+dir*page()/m,true);}
  back.addEventListener('click',function(){step(-1);});fwd.addEventListener('click',function(){step(1);});
  function update(){
   var m=max(el);bar.hidden=m<4;if(m<4){el.classList.remove('hs-more-start','hs-more-end');return;}
   var p=pos(el),w=Math.max(18,el.clientWidth/el.scrollWidth*100);
   thumb.style.width=w+'%';thumb.style.insetInlineStart=(p*(100-w))+'%';
   el.classList.toggle('hs-more-start',p>0.02);el.classList.toggle('hs-more-end',p<0.98);
   back.disabled=p<=0.02;fwd.disabled=p>=0.98;
  }
  // Ruler: tap anywhere on it to jump there, or drag along it.
  function fromTrack(x){var r=track.getBoundingClientRect(),w=thumb.offsetWidth,span=Math.max(1,r.width-w),from=rtl(el)?r.right-x:x-r.left;return (from-w/2)/span;}
  track.addEventListener('pointerdown',function(e){e.preventDefault();track.setPointerCapture(e.pointerId);go(el,fromTrack(e.clientX));
   function mv(ev){go(el,fromTrack(ev.clientX));}function up(){track.removeEventListener('pointermove',mv);track.removeEventListener('pointerup',up);track.removeEventListener('pointercancel',up);}
   track.addEventListener('pointermove',mv);track.addEventListener('pointerup',up);track.addEventListener('pointercancel',up);});
  // Mouse: an up/down wheel moves the strip sideways while it still has room in that direction, then lets the page scroll.
  el.addEventListener('wheel',function(e){
   if(e.ctrlKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;var m=max(el);if(m<4)return;
   var p=pos(el),dir=e.deltaY>0?1:-1;if((dir>0&&p>=0.995)||(dir<0&&p<=0.005))return;
   e.preventDefault();var d=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?el.clientWidth:1);go(el,p+d/m);
  },{passive:false});
  // Mouse drag (touch already scrolls natively). A real drag cancels the click that would follow, so cards are not opened by accident.
  var drag=null;
  el.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0||max(el)<4)return;drag={x:e.clientX,left:el.scrollLeft,moved:false,id:e.pointerId};});
  el.addEventListener('pointermove',function(e){if(!drag||e.pointerId!==drag.id)return;var dx=e.clientX-drag.x;if(!drag.moved&&Math.abs(dx)<6)return;
   if(!drag.moved){drag.moved=true;el.classList.add('hs-dragging');try{el.setPointerCapture(e.pointerId);}catch(_){}}el.scrollLeft=drag.left-dx;});
  function end(){if(!drag)return;var moved=drag.moved;drag=null;el.classList.remove('hs-dragging');
   if(moved)el.addEventListener('click',function c(ev){ev.preventDefault();ev.stopPropagation();el.removeEventListener('click',c,true);},true);}
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.addEventListener('dragstart',function(e){if(max(el)>=4)e.preventDefault();});
  el.addEventListener('scroll',update,{passive:true});
  if(window.ResizeObserver){var ro=new ResizeObserver(update);ro.observe(el);Array.prototype.forEach.call(el.children,function(c){ro.observe(c);});}
  window.addEventListener('resize',update);
  new MutationObserver(function(){update();}).observe(el,{childList:true,subtree:true});
  update();setTimeout(update,400);
 }
 function scan(root){(root||document).querySelectorAll(SEL).forEach(build);}
 function start(){scan();new MutationObserver(function(){scan();}).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
