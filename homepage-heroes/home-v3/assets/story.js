(() => {
  'use strict';
  const $ = (q, n = document) => n.querySelector(q);
  const $$ = (q, n = document) => Array.from(n.querySelectorAll(q));
  const DATA = JSON.parse($('#data').textContent);
  const STEP = 5;          // seconds each step stays up
  const SETTLE = 1.5;      // every entrance is finished by here
  const LAST = DATA.steps.length - 1;
  const END = STEP * (LAST + 1);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp = v => Math.max(0, Math.min(1, v));
  const out = v => 1 - Math.pow(1 - clamp(v), 3);
  const smooth = v => { const f = clamp(v); return f * f * (3 - 2 * f); };
  const icon = (node, name) => $('use', node).setAttribute('href', '#' + name);
  const svg = name => '<svg><use href="#' + name + '"/></svg>';

  const scene = $('.scene'), rig = $('.rig'), swivel = $('.swivel'), badge = $('.badge'), flip = $('.flip');
  const sheet = $('.paper'), portrait = $('.portrait'), scanner = $('.scanner'), meeting = $('.meeting');
  const fan = $('.fan'), forms = $$('.proposal'), worker = $('.worker'), stage = $('.stage');
  const panel = Object.fromEntries(['need', 'rates', 'route', 'scores', 'discovery', 'dates', 'audit'].map(k => [k, $('.print > .' + k)]));
  const run = $('.run'), row = $('.steps ol'), stepButtons = $$('.steps ol button'), bars = $$('.steps ol i b');
  const choices = $$('.choices button'), reader = $('dialog'), transcript = $('.transcript'), fallback = $('.text-story');

  // Badge artwork for each track. The words beside the badge come from the page data.
  const ART = {
    ob: {
      role: 'OB/GYN', blank: 'physician',
      // The first badge is the one the story follows. The rest fill the wall.
      wall: [['Hospitalist', 'covered'], ['Imaging tech', 'covered'], ['ICU RN', 'covered'], ['Med-surg RN', 'flagged'], ['Dialysis RN', 'covered']],
      need: ['9 uncovered call nights', 31, [3, 4, 9, 10, 15, 16, 21, 22, 28]],
      rates: [['Requested rate', 'Your contract']],
      scores: [['check', 'Board certified'], ['check', '12 yrs in practice'], ['check', 'References in'], ['same', 'Duplicate settled']],
      discovery: ['Physician discovery', 'Specialty', 'Case mix', 'Call expectations'],
      dates: ['Typical range', '60 to 120', 'days', ''],
      audit: ['Expense review', 'Contract rate', 'Call pay', 'Travel'],
      state: ['Open', 'Open request', 'Rate checked', 'Request sent', 'Proposed', 'First interview', 'Offer made', 'Credentialing', 'Covered', 'Review travel']
    },
    rn: {
      role: 'Med-surg RN', blank: 'vacancy',
      wall: [['Imaging tech', 'covered'], ['OB/GYN', 'covered'], ['ICU RN', 'covered'], ['Hospitalist', 'flagged'], ['Dialysis RN', 'covered']],
      need: ['Travel contract, 13 weeks', 13, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]],
      rates: [['Med-surg RN', 'In range', .60], ['Imaging tech', 'Above range', .86]],
      scores: [['check', 'RN license'], ['check', 'Unit experience'], ['flag', 'ACLS due soon']],
      discovery: ['Unit discovery', 'Patient population', 'Required experience', 'Behavioral fit'],
      dates: ['Typical range', '18 to 21', 'business days', ''],
      audit: ['Timecard review', 'Contract rate', 'Shift differential', 'Overtime'],
      state: ['Open', 'Open request', 'Rate checked', 'Request sent', 'Proposed', 'First interview', 'Offer made', 'Credentialing', 'Covered', 'Review overtime']
    }
  };
  const TONE = [['open', 'clock'], ['open', 'clock'], ['active', 'check'], ['active', 'send'], ['active', 'papers'], ['active', 'person'], ['active', 'send'], ['active', 'clock'], ['ready', 'check'], ['open', 'flag']];
  const WALL_TONE = { open: ['open', 'clock', 'Open'], covered: ['ready', 'check', 'Covered'], flagged: ['flagged', 'flag', 'Flagged'] };
  const LEAN = [0, -3, 3, -3, 2, 0, -3, 3, 0, 3];
  const TURNS = new Set([2, 3, 5, 6, 7, 8, 9]);
  const phone = matchMedia('(max-width:800px)');
  const wide = i => i === 5 || i === 8 || (phone.matches && (i === 4 || i === 9));
  const WORKER = new Set([4, 9]);
  const HOME = [0, -35, .5];
  const RAISE = -11;       // room under the badge for the Digital Worker tag
  const SLOTS = [[-76, -35], [76, -35], [-76, 31], [0, 31], [76, 31]];

  let track = 'ob', chapter = -1, face = -1, from = null, elapsed = 0, last, raf;
  let playing = !reduced.matches, hover = false, visible = false, suspended = false, failed = false;
  let lift = 0, wall = [], coveredSoFar = -1, checks = [];

  /* ---------- building the badge ---------- */
  function setState(card, text, tone, name) {
    card.dataset.tone = tone;
    $('.state span', card).textContent = text;
    icon($('.state', card), name);
  }
  function buildWall() {
    wall = SLOTS.map((slot, k) => {
      const item = rig.cloneNode(true);
      item.className = 'rig rack ' + (k > 1 ? 'low' : 'high');
      item.setAttribute('aria-hidden', 'true');
      $$('.print > :not(.blank), .flip, .fan, .worker', item).forEach(el => el.remove());
      const seal = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      seal.setAttribute('class', 'seal');
      seal.innerHTML = '<use href="#check"/>';
      $('.print', item).append(seal);
      scene.append(item);
      return item;
    });
  }
  function rows(list) { return list.map(([name, label]) => '<div class="' + name + '">' + svg(name === 'same' ? 'papers' : name) + '<span>' + label + '</span></div>').join(''); }
  function photo(el, url) {
    if (el.getAttribute('src') !== url) { el.classList.add('missing'); el.src = url; }
    if (el.complete) el.classList.toggle('missing', !el.naturalWidth);
  }
  function populate() {
    const art = ART[track];
    document.body.dataset.track = track;
    choices.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.track === track)));
    $('.actions .primary').textContent = DATA.cta[track];
    $('.actions .primary').href = DATA.href[track];
    photo(portrait, 'assets/img/' + track + '.webp');
    photo(meeting, 'assets/img/meet-' + track + '.webp');
    $('.head b', rig).textContent = art.role;
    [$('.blank', rig), ...forms].forEach(el => icon(el, art.blank));
    $('b', panel.need).textContent = art.need[0];
    $('.cells', panel.need).className = 'cells ' + track;
    $('.cells', panel.need).innerHTML = (track === 'ob' ? '<u></u>' : '') + Array.from({ length: art.need[1] }, (_, i) => '<i' + (art.need[2].includes(i + 1) ? ' class="on"' : '') + '></i>').join('');
    panel.rates.innerHTML = track === 'ob'
      ? '<div class="terms"><span>Your contract</span><u></u><span class="ask">Requested rate</span><u class="ask"></u></div><em>' + svg('check') + 'Within contract</em>'
      : art.rates.map(([role, range, at]) => '<div class="gauge" style="--at:' + at * 100 + '%"><b>' + role + '<span>' + range + '</span></b><div><i></i><s></s></div></div>').join('') + '<em><i></i>Market range<s></s>Your rate</em>';
    panel.scores.innerHTML = '<b>' + (track === 'ob' ? '3 of 3 met' : '2 of 3 met') + '</b>' + rows(art.scores);
    panel.discovery.innerHTML = '<b>' + art.discovery[0] + '</b>' + rows(art.discovery.slice(1).map(l => ['check', l]));
    $('small', panel.dates).textContent = art.dates[0];
    $('strong', panel.dates).textContent = art.dates[1];
    $('b', panel.dates).textContent = art.dates[2];
    panel.audit.innerHTML = '<b>' + art.audit[0] + '</b>' + rows([['check', art.audit[1]], ['check', art.audit[2]], ['flag', art.audit[3] + '<small>Reason attached</small>']]) + '<p>$291K prevented so far</p>';
    wall.forEach((item, k) => {
      const role = art.wall[k][0];
      $('.head b', item).textContent = role;
      icon($('.blank', item), /RN|tech/.test(role) ? 'vacancy' : 'physician');
    });
    chapter = face = -1; from = null; coveredSoFar = -1;
  }

  /* ---------- words and badge faces ---------- */
  function caption(i) {
    const c = DATA.tracks[track][i];
    $('.caption h2').innerHTML = c.h;
    $('.caption h2').classList.toggle('long', c.h.replace(/<br>/g, ' ').length > 34);
    $('.caption p').innerHTML = c.p;
    $('.evidence').innerHTML = c.f;
    $('.counts').hidden = i !== 0;
    stage.classList.toggle('moment', i === 5);
    stage.classList.toggle('plain', !c.f);
    $('.caption').classList.toggle('first', i === 0);
    stepButtons.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    const li = stepButtons[i].parentNode;
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: li.offsetLeft - (row.clientWidth - li.offsetWidth) / 2, behavior: reduced.matches ? 'auto' : 'smooth' });
  }
  function setFace(i) {
    face = i;
    const on = (el, yes) => el.classList.toggle('show', yes);
    on(panel.need, i === 1); on(panel.rates, i === 2); on(panel.route, i === 3);
    on(sheet, i === 4 || i === 5 || i === 6); on(scanner, false);
    on(panel.scores, i === 4); on(panel.discovery, i === 5); on(panel.dates, i === 7);
    on(meeting, i === 8); on(panel.audit, i === 9);
    badge.dataset.face = i;
    $('.blank', rig).style.height = '';
    rig.classList.toggle('landscape', wide(i));
    worker.hidden = !WORKER.has(i);
    $('em', worker).textContent = i === 4 ? 'Submission Evaluator' : 'Timecard Auditor';
    sheet.style.transform = portrait.style.transform = '';
    fan.hidden = true;
    setState(badge, ART[track].state[i], ...TONE[i]);
    checks = i === 4 ? $$('div', panel.scores) : i === 5 ? $$('div', panel.discovery) : i === 9 ? $$('div', panel.audit) : [];
  }

  /* ---------- motion ---------- */
  // The strap pivots above the card. Compensate for scale to keep its center in place.
  function hang(node, x, y, angle, scale = 1) {
    node.style.transform = 'translate(' + x + '%,' + (y + (1 - scale) * 89) + '%) rotate(' + angle + 'deg) scale(' + scale + ')';
  }
  // One camera move: zoom 0 is the whole wall, zoom 1 is a single badge.
  function camera(z, sway) {
    rig.style.setProperty('--wall', 1 - z);
    const m = 1 + z, cx = HOME[0] * z, cy = HOME[1] * z, spread = 1 + .55 * z;
    hang(rig, (HOME[0] - cx) * m, (HOME[1] - cy) * m + lift, sway, HOME[2] * m * (1 + lift * .0065));
    wall.forEach((item, k) => {
      const gone = z >= 1;
      item.style.visibility = gone ? 'hidden' : '';
      if (gone) return;
      const [x, y] = SLOTS[k];
      item.style.opacity = 1 - smooth((z - .45) / .5);
      hang(item, (x - cx) * m * spread, (y - cy) * m * spread, sway * (k % 2 ? -1 : 1), HOME[2] * m);
    });
  }
  function statuses(count) {
    if (count === coveredSoFar) return;
    coveredSoFar = count;
    const tally = { open: 1, covered: 0, flagged: 0 };
    wall.forEach((item, k) => {
      const kind = k < count ? ART[track].wall[k][1] : 'open';
      tally[kind]++;
      const [tone, name, label] = WALL_TONE[kind];
      setState($('.badge', item), label, tone, name);
      icon($('.seal', item), name);
    });
    $$('.counts [data-k]').forEach(el => { $('b', el).textContent = tally[el.dataset.k]; });
  }
  function draw() {
    const i = Math.min(LAST, Math.floor(elapsed / STEP + 1e-9));
    const t = reduced.matches ? SETTLE : elapsed - i * STEP;
    if (i !== chapter) { from = chapter < 0 ? null : chapter; chapter = i; caption(i); }
    const zooming = i === 0 || from === 0;
    const turning = !zooming && TURNS.has(i) && face >= 0 && from !== null;
    const want = turning && t < .2 ? from : i;
    if (want !== face) setFace(want);

    let twist = 0;
    if (turning) twist = t < .2 ? 90 * Math.pow(t / .2, 2) : t < .62 ? -90 * (1 - out((t - .2) / .42)) : 0;
    swivel.style.transform = twist ? 'perspective(1500cqw) rotateY(' + twist + 'deg)' : '';
    worker.style.opacity = WORKER.has(face) ? smooth((t - .9) / .4) : 0;

    const up = k => WORKER.has(k) ? RAISE - (phone.matches ? 6 : 0) : 0;
    lift = up(i) + ((from === null ? up(i) : up(from)) - up(i)) * (1 - smooth(t / .6));
    const sway = reduced.matches ? 0 : .55 * Math.sin(elapsed * 1.15);
    const z = i === 0 ? (from ? 1 - smooth(t / 1.1) : 0) : from === 0 ? smooth(t / 1.15) : 1;
    camera(z, sway * (z < 1 ? 1 - z * .4 : 1) + LEAN[i] * z);
    if (i === 0) statuses(from ? 5 : Math.max(0, Math.min(5, Math.floor((t - .25) / .22) + 1)));

    // For the first moment of a turn the old face is still showing, already finished.
    const ft = face === i ? t : STEP;
    if (face === 1) {
      const up = out((ft - (from === 0 && face === i ? .75 : .1)) / .55);
      panel.need.style.transform = 'translateY(' + 100 * (1 - up) + '%)';
      $('.blank', rig).style.height = 100 - 54 * up + '%';
    }
    if (face === 2) panel.rates.style.setProperty('--in', out((ft - .5) / .8));
    if (face === 3) {
      $('svg', panel.route).style.transform = 'scaleY(' + out((ft - .5) / .45) + ')';
      $('span', panel.route).style.opacity = out((ft - .85) / .35);
    }
    if (face === 4) {
      fan.hidden = false;
      forms.forEach((el, k) => {
        const dir = k ? 1 : -1, f = i === 4 ? out((t - .1 - k * .1) / .5) : 1 - smooth(t / .18);
        el.style.transform = 'translate(' + dir * 55 * f + '%,' + (1 - f) * 11 + '%) rotate(' + dir * 14 * f + 'deg)';
      });
    }
    if (face === 4) {
      const p = smooth(ft / .65);
      sheet.style.transform = 'translateY(' + (p - 1) * 100 + '%)';
      portrait.style.transform = 'translateY(' + (1 - p) * 100 + '%)';
      scanner.classList.toggle('show', p < 1);
      scanner.style.transform = 'translateY(' + p * 6500 + '%)';
    }
    checks.forEach((el, k) => {
      const f = out((ft - .65 - k * .22) / .3);
      el.style.opacity = f;
      el.style.transform = 'translateY(' + 30 * (1 - f) + '%)';
    });
    bars.forEach((b, k) => { b.style.transform = 'scaleX(' + (k < i ? 1 : k > i ? 0 : reduced.matches ? 1 : clamp((elapsed - i * STEP) / STEP)) + ')'; });
  }

  /* ---------- the clock ---------- */
  const inStep = () => elapsed - Math.min(LAST, Math.floor(elapsed / STEP + 1e-9)) * STEP;
  const ended = () => elapsed >= END;
  // Entrances always finish. After that the clock runs only if nobody has paused or is reading.
  const moving = () => !ended() && (inStep() < SETTLE || (playing && !hover));
  function transport() {
    const verb = ended() ? 'Replay' : playing ? 'Pause' : 'Play';
    run.setAttribute('aria-label', verb + ' story');
    $('span', run).textContent = verb === 'Pause' && hover ? 'Paused' : verb;
    icon(run, ended() ? 'again' : playing ? 'pause' : 'play');
  }
  function sync() {
    cancelAnimationFrame(raf); last = undefined; transport();
    if (!failed && visible && !suspended && !document.hidden && !reduced.matches && document.body.classList.contains('ready') && moving()) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    try {
      if (last !== undefined) elapsed = Math.min(END, elapsed + Math.min(.1, (now - last) / 1000));
      last = now;
      if (ended()) { playing = false; elapsed = END; }
      draw();
      if (moving()) raf = requestAnimationFrame(tick); else transport();
    } catch (error) { restore(error); }
  }
  function go(i, keep) {
    playing = keep && playing;
    elapsed = i * STEP;
    if (reduced.matches) elapsed += SETTLE;
    draw(); sync(); announce();
  }
  function select(name) {
    track = name; elapsed = 0; playing = !reduced.matches; hover = false;
    populate(); draw(); sync(); announce();
  }
  function announce() { $('[role=status]').textContent = $('.caption h2').textContent + ' ' + $('.caption p').textContent + ' ' + $('.evidence').textContent; }
  function restore(error) {
    failed = true; cancelAnimationFrame(raf);
    document.body.classList.remove('ready'); document.documentElement.classList.remove('js');
    if (reader.open) reader.close();
    fallback.append(transcript); fallback.hidden = false;
    console.error(error);
  }

  try {
    if (!reader.showModal || !window.IntersectionObserver) { document.documentElement.classList.remove('js'); return; }
    [meeting, portrait].forEach(im => { im.addEventListener('error', () => im.classList.add('missing')); im.addEventListener('load', () => im.classList.remove('missing')); });
    buildWall();
    const wanted = new URLSearchParams(location.search).get('track');
    if (wanted === 'nursing') track = 'rn';
    populate(); draw();
    choices.forEach(b => b.addEventListener('click', () => select(b.dataset.track)));
    stepButtons.forEach((b, i) => b.addEventListener('click', () => go(i, false)));
    flip.addEventListener('click', () => go((chapter + 1) % (LAST + 1), true));
    row.addEventListener('keydown', e => {
      const to = { Home: 0, End: LAST, ArrowLeft: Math.max(0, chapter - 1), ArrowRight: Math.min(LAST, chapter + 1) }[e.key];
      if (to === undefined) return;
      e.preventDefault(); go(to, false); stepButtons[to].focus({ preventScroll: true });
    });
    run.hidden = reduced.matches;
    run.addEventListener('click', () => { if (ended()) return select(track); playing = !playing; sync(); if (!playing) announce(); });
    // Reading pauses the story. A pointer that simply rests there when the page loads does not.
    [stage, row].forEach(zone => {
    zone.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !hover) { hover = true; sync(); } });
    zone.addEventListener('pointerleave', () => { if (hover) { hover = false; sync(); } });
    });
    const close = $('.dialog-bar button');
    $('.read').addEventListener('click', () => { suspended = true; sync(); reader.showModal(); $('.reader').scrollTop = 0; close.focus(); });
    close.addEventListener('click', () => reader.close());
    reader.addEventListener('click', e => { if (e.target === reader) reader.close(); });
    reader.addEventListener('close', () => { suspended = false; sync(); });
    const menu = $('.mobile');
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } });
    document.addEventListener('click', e => { if (!e.target.closest('.mobile summary')) menu.open = false; });
    reduced.addEventListener('change', () => { run.hidden = reduced.matches; playing = false; go(chapter, false); });
    phone.addEventListener('change', () => { if (face >= 0) { setFace(face); draw(); } });
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: [0, .15] }).observe(scene);
    $('.reader').append(transcript); fallback.hidden = true;
    const loaded = src => new Promise(done => { const im = new Image(); im.onload = im.onerror = done; im.src = src; });
    const start = () => { if (start.done || failed) return; start.done = true; document.body.classList.add('ready'); sync(); };
    Promise.race([Promise.all([document.fonts ? document.fonts.ready : null, loaded('assets/trio-mark.png'), loaded('assets/clip.svg')]), new Promise(done => setTimeout(done, 800))]).then(start, start);
  } catch (error) { restore(error); }
})();
