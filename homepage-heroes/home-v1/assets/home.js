// Leader seats and the model picker. The badge story lives in story.js; both read body[data-track].
(() => {
  'use strict';
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const track = () => document.body.dataset.track;

  // Seats: an accessible tab set. Without JS every answer is on the page.
  const tabs = $$('.rail [role=tab]'), panel = $('#seats-panel');
  function seat(name, focus) {
    tabs.forEach(t => { const on = t.dataset.seat === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) { panel.setAttribute('aria-labelledby', t.id); if (focus) t.focus({ preventScroll: true }); } });
    $$('article', panel).forEach(a => { a.hidden = a.dataset.seat !== name; });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => seat(t.dataset.seat));
    t.addEventListener('keydown', e => {
      const n = tabs.length, to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); seat(tabs[to].dataset.seat, true); }
    });
  });
  seat('finance');

  // Picker: up to two problems; the three models answer them side by side.
  const fit = JSON.parse($('#data').textContent).fit, chips = $$('.chips button'), names = chips.map(b => b.textContent.trim());
  const fits = $$('.doors .fit'), sum = $('.sum'), intro = fits.map(f => f.innerHTML);
  const start = { ob: [3], rn: [1] }; let picked = [], swapped = false;
  function show() {
    chips.forEach((b, i) => b.setAttribute('aria-pressed', picked.includes(i)));
    const shown = [...picked].sort((a, b) => a - b);
    sum.textContent = swapped ? 'Showing your last two. See how each model handles them.' : picked.length ? `${picked.length} selected. See how each model handles ${picked.length > 1 ? 'them' : 'it'}.${picked.length === 1 ? ' You can add one more.' : ''}` : 'Pick a problem to see how each model handles it.';
    fits.forEach((f, m) => { f.innerHTML = picked.length ? shown.map(i => `<h4>${names[i]}</h4><p>${fit[track()][i][m]}</p>`).join('') : intro[m]; });
  }
  chips.forEach((b, i) => b.addEventListener('click', () => {
    swapped = !picked.includes(i) && picked.length === 2;
    picked = picked.includes(i) ? picked.filter(p => p !== i) : [...picked, i].slice(-2);
    show();
  }));
  const reset = () => { picked = [...start[track()]]; swapped = false; show(); };
  let last = track(); reset();
  new MutationObserver(() => { if (track() !== last) { last = track(); reset(); } }).observe(document.body, { attributes: true, attributeFilter: ['data-track'] });

  // The before and after bars grow once, when the story comes into view.
  const bars = $$('.bars');
  if (window.IntersectionObserver && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { threshold: .45 });
    bars.forEach(b => { b.classList.add('wait'); io.observe(b); });
  }
})();
