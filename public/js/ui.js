/* Small interface helpers shared by the new screens.
   data-set="<select id>" data-value="x"  → a round or segmented button that drives a hidden <select>
   data-open="<details id>"               → opens that section and scrolls to it */
(function () {
  'use strict';
  const sync = () => document.querySelectorAll('[data-set]').forEach(b => {
    const s = document.getElementById(b.dataset.set);
    if (s) b.setAttribute('aria-pressed', String(s.value === b.dataset.value));
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-set]');
    if (b) {
      const s = document.getElementById(b.dataset.set);
      if (s && s.value !== b.dataset.value) {
        s.value = b.dataset.value;
        s.dispatchEvent(new Event('input', { bubbles: true }));
        s.dispatchEvent(new Event('change', { bubbles: true }));
      }
      sync();
    }
    const o = e.target.closest('[data-open]');
    if (o) {
      const d = document.getElementById(o.dataset.open);
      if (d) { const pane = d.classList.contains('read-pane'); d.open = pane ? !d.open : true; document.querySelectorAll('[data-open]').forEach(b => { const t = document.getElementById(b.dataset.open); if (t && t.classList.contains('read-pane')) b.setAttribute('aria-pressed', String(t.open)); }); if (pane && !d.open) return; d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }
    }
  });
  document.addEventListener('input', sync);
  sync();
})();

// Live filter for question lists: hides entries whose text does not contain what was typed.
document.querySelectorAll('input[data-filter]').forEach(inp=>{const n=t=>(t||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase();inp.addEventListener('input',()=>{const q=n(inp.value.trim());document.querySelectorAll(inp.dataset.filter).forEach(d=>{const hit=!q||n(d.textContent).includes(q);d.hidden=!hit;if(q&&hit)d.open=true;else if(!q)d.open=false;});});});
