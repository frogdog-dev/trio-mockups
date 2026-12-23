// Homepage below the badge story. story.js owns the track; everything here follows body[data-track].
(() => {
  'use strict';
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const track = () => document.body.dataset.track, still = matchMedia('(prefers-reduced-motion:reduce)');
  const DATA = JSON.parse($('#data').textContent);

  // What the visitor has chosen. Empty until they choose it, so nothing false reaches sales.
  const picks = { track: track(), seat: '', model: '', problems: '', reason: '', notice_by: '' };
  const send = (name, detail = {}) => {
    const e = { ...picks, ...detail };
    document.dispatchEvent(new CustomEvent('trio:event', { detail: { name, ...e } }));
    (window.dataLayer = window.dataLayer || []).push({ event: 'trio_' + name.replace(/-/g, '_'), ...e });
    fill();
  };
  const forms = $$('.close form');
  const fill = () => forms.forEach(f => Object.keys(picks).forEach(k => { const i = f.elements['trio_' + k]; if (i) i.value = picks[k]; }));

  // Who runs it: the operator changes, the sheet above it stays.
  const MODEL = { msp: 'Trio MSP', plus: 'Trio VMS+', vms: 'Trio VMS' };
  function model(k, live) {
    $$('.switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.model === k));
    $$('.result p, .ops div').forEach(e => e.classList.toggle('on', e.dataset.model === k));
    if (live) { picks.model = k; print(); send('model-chosen'); }
  }
  $$('.switch button').forEach(b => b.addEventListener('click', () => model(b.dataset.model, true)));

  // Leaders: the words change, and the same record opens at that leader's part.
  const tabs = $$('.rail [role=tab]'), panel = $('#seats-panel');
  const SEAT = { finance: 'Finance', operations: 'Operations', clinical: 'Clinical', people: 'People', all: 'All four' };
  function seat(name, focus) {
    tabs.forEach(t => { const on = t.dataset.seat === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) { panel.setAttribute('aria-labelledby', t.id); if (focus) t.focus({ preventScroll: true }); } });
    $$('.says article').forEach(a => { a.hidden = a.dataset.seat !== name; });
    $$('.record').forEach(rec => {
      rec.dataset.open = name;
      $$('.rg', rec).forEach(g => { const on = name === 'all' || g.dataset.seat === name; g.classList.toggle('on', on); $('button', g).setAttribute('aria-expanded', on); });
    });
  }
  const choose = (name, focus) => { seat(name, focus); picks.seat = name; print(); send('seat-chosen'); };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => choose(t.dataset.seat));
    t.addEventListener('keydown', e => {
      const n = tabs.length, to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); choose(tabs[to].dataset.seat, true); }
    });
  });
  $$('.rg button').forEach(b => b.addEventListener('click', () => choose(b.dataset.seat)));
  const asked = new URLSearchParams(location.search).get('seat'), linked = SEAT[asked];
  seat(linked ? asked : 'finance');
  const nav = performance.getEntriesByType('navigation')[0];
  if (linked && (!nav || nav.type === 'navigate')) requestAnimationFrame(() => $('.seats').scrollIntoView({ behavior: 'instant' }));

  // Something worth forwarding: the leader's question and answer, or the whole case, with a link to this view.
  const words = el => el ? [...el.childNodes].filter(n => n.nodeName !== 'MARK').map(n => n.textContent).join('').replace(/\s+/g, ' ').trim() : '';
  function letter(a) {
    const u = new URL(location.href); u.hash = ''; u.searchParams.set('seat', a.dataset.seat);
    if (a.dataset.seat === 'all') return [...DATA.case[track()], u.href].join('\n');
    const fact = $('.fact', a);
    return [words($('h3', a)), words($('p', a)), fact ? words($('strong', fact)) + ' ' + words($('span', fact)) + '.' : '', 'See it on Trio’s site: ' + u.href].filter(Boolean).join('\n');
  }
  $$('[data-copy]').forEach(b => {
    const was = b.textContent;
    b.addEventListener('click', async () => {
      const text = letter(b.closest('article'));
      let ok = true;
      try { await navigator.clipboard.writeText(text); } catch {
        const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
        ok = document.execCommand('copy'); t.remove();
      }
      b.textContent = ok ? 'Copied. Paste it in an email.' : 'Copying is blocked in this browser.';
      send('case-copied', { button: b.closest('article').dataset.seat });
      setTimeout(() => { b.textContent = was; }, 4500);
    });
  });

  // Picker: up to two problems, answered in all three models at once.
  const chips = $$('.chips button'), names = chips.map(b => b.textContent.trim());
  const fits = $$('.lane .fit'), sum = $('.sum'), intro = fits.map(f => f.innerHTML), start = { ob: [3], rn: [1] };
  let picked = [], swapped = false, example = true;
  function show() {
    const shown = [...picked].sort((a, b) => a - b);
    chips.forEach((b, i) => b.setAttribute('aria-pressed', picked.includes(i)));
    sum.textContent = example ? 'Showing an example. Pick your own.' : swapped ? 'Showing your last two.' : picked.length > 1 ? '2 selected.' : picked.length ? '1 selected. You can add one more.' : 'Pick a problem to see how each model handles it.';
    fits.forEach((f, m) => { f.innerHTML = shown.length ? shown.map(i => `<div>${shown.length > 1 ? `<h4>${names[i]}</h4>` : ''}<p>${DATA.fit[track()][i][m]}</p></div>`).join('') : intro[m]; f.classList.toggle('pair', shown.length > 1); });
  }
  const setProblems = () => { picks.problems = [...picked].sort((a, b) => a - b).map(i => names[i]).join('; '); };
  chips.forEach((b, i) => b.addEventListener('click', () => {
    // The first answer shown is an example. The visitor's first pick replaces it.
    if (example) { example = false; if (!picked.includes(i)) picked = []; }
    swapped = !picked.includes(i) && picked.length === 2;
    picked = picked.includes(i) ? picked.filter(p => p !== i) : [...picked, i].slice(-2);
    setProblems(); show(); print(); send('problem-chosen');
  }));
  const reset = () => { picked = [...start[track()]]; swapped = false; example = true; picks.problems = ''; show(); };

  // Renewal date: their contract, their arithmetic. The spend figure never leaves the page.
  const renew = $('.renew'), out = $('.out', renew), DAY = 864e5;
  const day = v => { const [y, m, d] = v.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const long = t => new Date(t).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });
  let told = '', noticeKnown = false;
  // Reads 12,000,000, $12M, 12 million or 800K. Anything else comes back as NaN.
  const money = v => { const m = v.trim().toLowerCase().match(/^\$?\s*([\d,]*\.?\d+)\s*(m|mm|million|k|thousand|b|billion)?$/); return m ? Number(m[1].replace(/,/g, '')) * ({ m: 1e6, mm: 1e6, million: 1e6, k: 1e3, thousand: 1e3, b: 1e9, billion: 1e9 }[m[2]] || 1) : NaN; };
  function due() {
    const end = renew.elements.end.value, now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    picks.notice_by = '';
    if (!/^20\d\d-/.test(end)) out.textContent = 'Add your contract end date to see your notice date.';
    else {
      const last = day(end), by = last - renew.elements.notice.value * DAY, left = Math.round((by - today) / DAY), rest = Math.round((last - today) / DAY);
      const typed = renew.elements.spend.value.trim(), spend = money(typed);
      if (rest < 0) out.textContent = 'That contract has ended. Check whether it renewed on its own.';
      else {
        if (noticeKnown) picks.notice_by = new Date(by).toISOString().slice(0, 10);
        out.innerHTML = (left < 0 ? `Your notice date was <strong>${long(by)}</strong>Ask what your renewal terms allow now.` : `Give notice by <strong>${long(by)}</strong>${left === 0 ? 'That’s today.' : `That’s ${left} day${left > 1 ? 's' : ''} from now.`} Check your contract for auto-renewal.`)
          + (typed && !(spend >= 1e4) ? '<em>Enter the full yearly amount, such as 12,000,000 or 12M.</em>' : spend ? `<em>At your current rate, you’ll spend about $${rounded(spend / 365 * rest)} before it ends.</em>` : '');
      }
    }
    forms.forEach(f => { f.elements.ends.value = end; f.elements.notice.value = noticeKnown ? renew.elements.notice.value : ''; });
    print(); fill();
    if (picks.notice_by && picks.notice_by !== told) { told = picks.notice_by; send('renewal-checked'); }
  }
  const rounded = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : Math.round(n);
  renew.addEventListener('input', e => { noticeKnown = !!renew.elements.end.value || e.target.name === 'notice'; due(); }); renew.addEventListener('submit', e => e.preventDefault());

  // The request badge: it prints only what the visitor chose, and each line can be taken off.
  function lines() {
    const f = forms.find(x => x.dataset.for === track()), l = [];
    if (picks.notice_by) l.push(['notice', 'Notice by ' + new Date(day(picks.notice_by)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })]);
    else if (/^20\d\d-/.test(renew.elements.end.value)) l.push(['notice', 'Contract ends ' + new Date(day(renew.elements.end.value)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })]);
    if (!picks.reason && f.elements.when && f.elements.when.value) l.push(['when', f.elements.when.value]);
    if (picks.seat) l.push(['seat', picks.seat === 'all' ? 'All four leaders' : SEAT[picks.seat] + ' view']);
    picks.problems.split('; ').filter(Boolean).forEach(p => l.push(['problem', p]));
    if (picks.model) l.push(['model', MODEL[picks.model]]);
    return l;
  }
  function print() {
    const l = lines(), f = forms.find(x => x.dataset.for === track());
    $$('.lines').forEach(u => {
      u.innerHTML = l.map(([k, t]) => `<li><span>${t}</span><button type="button" data-off="${k}" data-name="${t}" aria-label="Remove ${t}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button></li>`).join('');
    });
    $$('.hang.big').forEach(b => { b.classList.toggle('filled', l.length > 0); b.dataset.rows = l.length; $('.head b', b).textContent = (!picks.reason && f.elements.line.value) || 'Your request'; });
    // Coverage plans and benchmarks print on the badge. The other requests use a plain list.
    const card = picks.reason === 'governance' ? 'governance' : picks.reason && l.length ? 'mine' : '';
    $('.close').classList.toggle('asked', !!card); $('.close').classList.toggle('listed', card === 'governance'); $$('.req').forEach(d => d.classList.toggle('on', d.dataset.doc === card));
    if (picks.reason === 'demo') $('p', f).textContent = l.length ? REASON.demo[1] : 'A 30-minute demo for your team.';
    const held = $('.held'); if (held) held.textContent = l.length > 1 ? `${l.length} choices on your request` : l.length ? 'On your request: ' + l[0][1] : '';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-off]'); if (!b) return;
    const k = b.dataset.off, list = b.closest('.lines');
    if (k === 'notice') { renew.elements.end.value = ''; noticeKnown = false; due(); }
    if (k === 'when') forms.forEach(f => { if (f.elements.when) f.elements.when.value = ''; });
    if (k === 'seat') picks.seat = '';
    if (k === 'model') picks.model = '';
    if (k === 'problem') { picked = picked.filter(i => names[i] !== b.dataset.name); swapped = false; setProblems(); show(); }
    print(); fill(); ($('button', list) || $('.close form:not([hidden]) h2')).focus({ preventScroll: true });
  });

  // One form, five requests. Hidden fields are switched off so they can't send a default.
  const REASON = {
    governance: ['Get the governance pack.', 'The scorecard, the ranking rules and your right to leave AHS off the list, in writing.', 'Send me the governance pack'],
    switch: ['Plan your switch.', 'In 30 minutes we’ll go through your contract dates and what a phased move would take.', 'Talk through a switch'],
    advisor: ['Which model fits?', 'Spend 30 minutes with a workforce advisor.', 'Talk to an advisor'],
    demo: ['See the platform.', 'A 30-minute demo, built around what you picked on this page.', 'Request a demo'],
  };
  const parts = forms.map(f => { const e = [$('h2', f), $('p', f), $('.primary', f)]; e[0].tabIndex = -1; return { f, e, was: e.map(x => x.innerHTML) }; });
  function reason(k, focus) {
    picks.reason = k || '';
    parts.forEach(({ f, e, was }) => {
      e.forEach((x, i) => { x.innerHTML = k ? REASON[k][i] : was[i]; });
      f.classList.toggle('short', !!k); f.classList.toggle('moving', k === 'switch');
      ['line', 'when', 'state'].forEach(n => { if (f.elements[n]) f.elements[n].disabled = !!k; });
      f.elements.ends.disabled = f.elements.notice.disabled = k !== 'switch';
      $('.back', f).hidden = !k;
      $('.demo', f).hidden = k === 'demo'; $('.done', f).hidden = true;
    });
    print(); fill();
    if (focus) parts.find(p => p.f.dataset.for === track()).e[0].focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#start"]'); if (a) { reason(a.dataset.reason); setTimeout(() => parts.find(p => p.f.dataset.for === track()).e[0].focus({ preventScroll: true }), 50); } });
  forms.forEach(f => {
    f.addEventListener('change', e => { if (e.target.name === 'ends') { renew.elements.end.value = e.target.value; due(); } else if (e.target.name === 'notice') { noticeKnown = !!e.target.value; if (noticeKnown) renew.elements.notice.value = e.target.value; due(); } else print(); });
    f.addEventListener('submit', e => {
      e.preventDefault(); fill();
      send('form-submitted', { offer: picks.reason || f.dataset.offer, line: f.elements.line.disabled ? '' : f.elements.line.value });
      const d = $('.done', f); d.hidden = false; d.textContent = 'This is a preview, so nothing was sent. The live page will use a HubSpot form here.';
    });
  });

  // The docked bar: appears once the hero button is gone, leaves when the closing form arrives.
  const dock = $('.dock'), heroBtn = $('.actions .primary'), end = $('#start');
  if (dock) {
    dock.classList.add('off'); dock.hidden = false;
    let waiting = 0;
    const place = () => { waiting = 0; dock.classList.toggle('off', heroBtn.getBoundingClientRect().bottom > 0 || end.getBoundingClientRect().top < innerHeight); };
    const ask = () => { waiting = waiting || requestAnimationFrame(place); };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); ask();
    $('button', dock).addEventListener('click', () => {
      // Stay on the section being read while its content changes.
      const mark = $$('main > section, .strip').filter(s => s.offsetHeight).find(s => s.getBoundingClientRect().bottom > 120), top = mark && mark.getBoundingClientRect().top;
      const inStrip = mark && mark.classList.contains('strip');
      $(`.fd-tracks [data-track=${track() === 'ob' ? 'rn' : 'ob'}]`).click();
      const now = inStrip ? $$('.strip').find(s => s.offsetHeight) : mark;
      if (now) scrollBy({ top: now.getBoundingClientRect().top - top, behavior: 'instant' });
    });
  }

  // The result, the seams and the switch board each draw once, when they arrive.
  if (window.IntersectionObserver && !still.matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { threshold: .35 });
    $$('.big, .lanes, .board').forEach(b => { b.classList.add('wait'); io.observe(b); });
  }

  let last = track(); model('msp'); reset(); reason('');
  new MutationObserver(() => {
    if (track() === last) return;
    last = picks.track = track(); reset(); reason(''); send('track-chosen');
    const u = new URL(location.href); last === 'rn' ? u.searchParams.set('track', 'nursing') : u.searchParams.delete('track');
    history.replaceState(null, '', u);
  }).observe(document.body, { attributes: true, attributeFilter: ['data-track'] });
  document.addEventListener('click', e => { const a = e.target.closest('[data-cta]'); if (a) return send('button-clicked', { button: a.dataset.cta }); const l = e.target.closest('main a[href]'); if (l) send('link-clicked', { button: l.textContent.trim().slice(0, 80) }); });
  $$('details[data-event]').forEach(d => d.addEventListener('toggle', () => { if (d.open) send(d.dataset.event); }));
  $$('.faq summary').forEach(q => q.addEventListener('click', () => { if (!q.parentElement.open) send('question-opened', { button: q.textContent }); }));
})();
