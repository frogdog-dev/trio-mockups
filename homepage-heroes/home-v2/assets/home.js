// Homepage below the badge story. story.js owns the track; everything here follows body[data-track].
(() => {
  'use strict';
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const track = () => document.body.dataset.track, still = matchMedia('(prefers-reduced-motion:reduce)');
  // One event per meaningful action, for HubSpot custom events. See HANDOFF.md for names.
  const picks = { track: track(), seat: '', model: '', problems: '', reason: '' };
  const send = (name, detail = {}) => {
    const e = { ...picks, ...detail };
    document.dispatchEvent(new CustomEvent('trio:event', { detail: { name, ...e } }));
    (window.dataLayer = window.dataLayer || []).push({ event: 'trio_' + name.replace(/-/g, '_'), ...e });
    $$('.close form').forEach(f => ['track', 'seat', 'model', 'problems', 'reason'].forEach(k => { const i = f.elements['trio_' + k]; if (i) i.value = e[k] || ''; }));
  };

  // Who runs it: the operator changes, the three badges stay.
    function model(k, live) {
    $$('.switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.model === k));
    $$('.result p, .ops div, .doors article').forEach(e => e.classList.toggle('on', e.dataset.model === k));
    if (!live) return;
    picks.model = k; send('model-chosen');
  }
  $$('.switch button').forEach(b => b.addEventListener('click', () => model(b.dataset.model, true)));
  model('msp');

  // Seats
  const tabs = $$('.rail [role=tab]'), panel = $('#seats-panel');
  function seat(name, focus) {
    tabs.forEach(t => { const on = t.dataset.seat === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) { panel.setAttribute('aria-labelledby', t.id); if (focus) t.focus({ preventScroll: true }); } });
    $$('article', panel).forEach(a => { a.hidden = a.dataset.seat !== name; a.classList.toggle('play', !a.hidden && !still.matches); });
  }
  const choose = (name, focus) => { seat(name, focus); picks.seat = name; const u = new URL(location.href); u.searchParams.set('seat', name); history.replaceState(null, '', u); send('seat-chosen'); };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => choose(t.dataset.seat));
    t.addEventListener('keydown', e => {
      const n = tabs.length, to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); choose(tabs[to].dataset.seat, true); }
    });
  });
  const asked = new URLSearchParams(location.search).get('seat'), linked = tabs.some(t => t.dataset.seat === asked);
  seat(linked ? asked : 'finance');
  if (linked) { picks.seat = asked; requestAnimationFrame(() => $('.seats').scrollIntoView({ behavior: 'instant' })); }
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const u = new URL(location.href); u.searchParams.set('seat', $('.rail [aria-selected=true]').dataset.seat); u.hash = '';
    try { await navigator.clipboard.writeText(u.href); b.textContent = 'Link copied'; } catch { b.textContent = u.href; }
    send('view-shared'); setTimeout(() => { b.textContent = 'Copy link to this view'; }, 4000);
  }));

  // Picker: up to two problems, answered by all three models
  const fit = JSON.parse($('#data').textContent).fit, chips = $$('.chips button'), names = chips.map(b => b.textContent.trim());
  const fits = $$('.doors .fit'), sum = $('.sum'), intro = fits.map(f => f.innerHTML), start = { ob: [3], rn: [1] };
  let picked = [], swapped = false;
  function show() {
    const shown = [...picked].sort((a, b) => a - b);
    chips.forEach((b, i) => b.setAttribute('aria-pressed', picked.includes(i)));
    sum.textContent = swapped ? 'Showing your last two. See how each model handles them.' : picked.length > 1 ? '2 selected. See how each model handles them.' : picked.length ? '1 selected. See how each model handles it. You can add one more.' : 'Pick a problem to see how each model handles it.';
    fits.forEach((f, m) => { f.innerHTML = shown.length ? shown.map(i => `${shown.length > 1 ? `<h4>${names[i]}</h4>` : ''}<p>${fit[track()][i][m]}</p>`).join('') : intro[m]; });
  }
  chips.forEach((b, i) => b.addEventListener('click', () => {
    swapped = !picked.includes(i) && picked.length === 2;
    picked = picked.includes(i) ? picked.filter(p => p !== i) : [...picked, i].slice(-2);
    picks.problems = [...picked].sort((a, b) => a - b).map(i => names[i]).join('; ');
    show(); send('problem-chosen');
  }));
  const reset = () => { picked = [...start[track()]]; swapped = false; picks.problems = ''; show(); };

  // Closing form: the chosen role prints on the blank badge. The preview sends nothing.
  $$('.close form').forEach(f => {
    const card = $(`.hang.big[data-for=${f.dataset.for}]`), pick = $('select', f), done = $('.done', f);
    pick.addEventListener('change', () => { $('.head b', card).textContent = pick.value; card.classList.remove('print-new'); void card.offsetWidth; card.classList.add('print-new'); });
    f.addEventListener('submit', e => {
      e.preventDefault(); send('form-submitted', { offer: picks.reason || f.dataset.offer, line: pick.value });
      done.hidden = false; done.textContent = 'This is a preview, so nothing was sent. The live page will use a HubSpot form here.';
    });
  });

  // Buttons that ask for something else reuse the same form with its own heading, promise and button.
  const REASON = {
    governance: ['Get the governance pack.', 'The scorecard, the ranking rules and your right to leave AHS off the list, in writing.', 'Send me the governance pack'],
    switch: ['What do you run today?', 'In 30 minutes we’ll go through your contract dates and what a phased move would take.', 'Talk through a switch'],
    advisor: ['Which model fits?', 'Spend 30 minutes with a workforce advisor.', 'Talk to an advisor'],
  };
  const parts = $$('.close form').map(f => { const e = [$('h2', f), $('p', f), $('.primary', f)]; return { f, e, was: e.map(x => x.textContent) }; });
  function reason(k) {
    picks.reason = k || '';
    parts.forEach(({ f, e, was }) => { e.forEach((x, i) => { x.textContent = k ? REASON[k][i] : was[i]; }); f.classList.toggle('short', !!k); $('.done', f).hidden = true; });
    $('.close').classList.toggle('asked', !!k); $$('.req').forEach(d => d.classList.toggle('on', d.dataset.doc === k));
  }
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#start"]'); if (a) reason(a.dataset.reason); });

  // The docked bar: appears once the hero button is gone, leaves before the closing form.
  const dock = $('.dock'), heroBtn = $('.actions .primary'), end = $('#start');
  if (dock) {
    dock.classList.add('off'); dock.hidden = false;
    let due = 0;
    const place = () => { due = 0; dock.classList.toggle('off', heroBtn.getBoundingClientRect().bottom > 0 || end.getBoundingClientRect().top < innerHeight); };
    const ask = () => { due = due || requestAnimationFrame(place); };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); ask();
    $('button', dock).addEventListener('click', () => {
      // Stay on the section being read while its content changes.
      const mark = $$('main > section, .strip').filter(s => s.offsetHeight).find(s => s.getBoundingClientRect().bottom > 120), top = mark && mark.getBoundingClientRect().top;
      const shownTop = mark && mark.classList.contains('strip');
      $(`.fd-tracks [data-track=${track() === 'ob' ? 'rn' : 'ob'}]`).click();
      const now = shownTop ? $$('.strip').find(s => s.offsetHeight) : mark;
      if (now) scrollBy({ top: now.getBoundingClientRect().top - top, behavior: 'instant' });
    });
  }

  // Before and after bars grow once
  if (window.IntersectionObserver && !still.matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { threshold: .45 });
    $$('.bars, .board').forEach(b => { b.classList.add('wait'); io.observe(b); });
  }

  let last = track(); reset();
  new MutationObserver(() => {
    if (track() === last) return;
    last = picks.track = track(); reset(); reason(''); send('track-chosen');
    const u = new URL(location.href); last === 'rn' ? u.searchParams.set('track', 'nursing') : u.searchParams.delete('track');
    history.replaceState(null, '', u);
  }).observe(document.body, { attributes: true, attributeFilter: ['data-track'] });
  document.addEventListener('click', e => { const a = e.target.closest('[data-cta]'); if (a) return send('button-clicked', { button: a.dataset.cta }); const l = e.target.closest('main a[href]'); if (l) send('link-clicked', { button: l.textContent.trim().slice(0, 80) }); });
  $$('.faq details').forEach(d => d.addEventListener('toggle', () => { if (d.open) send('question-opened', { button: $('summary', d).textContent }); }));
  $$('details[data-event]').forEach(d => d.addEventListener('toggle', () => { if (d.open) send(d.dataset.event); }));
})();
