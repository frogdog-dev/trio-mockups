// Trio Digital Workers overview: Courtney's animation, played as live code.
// Usage: TrioDWOverview.mount(element, { autoplay, onState }) -> { play, pause, toggle, restart, seek, destroy }
import './prelude.js';
import './ds.js';
import './anim.jsx';
import './scenes.jsx';
import { SCENES } from './scenes-data.js';
import { createRoot } from 'react-dom/client';

const W = 1920, H = 1080, POSTER_T = 36;
const { TimelineContext, CompositionClock, ccDerive, ccCueProxy, DWPiece } = window;
const derived = ccDerive(JSON.parse(SCENES));
const cues = ccCueProxy(derived.table, { current: {} });
const TOTAL = derived.total;

function Player({ api, autoplay }) {
  const [time, setTime] = React.useState(autoplay ? 0 : POSTER_T);
  const [playing, setPlaying] = React.useState(!!autoplay);
  const tRef = React.useRef(time);
  tRef.current = time;
  React.useEffect(() => {
    if (!playing) return;
    let raf, last = performance.now();
    const tick = (now) => {
      const next = Math.min(tRef.current + (now - last) / 1000, TOTAL);
      last = now;
      setTime(next);
      if (next >= TOTAL) { setPlaying(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  React.useEffect(() => { api.state = { playing, time, ended: time >= TOTAL }; api.emit(); }, [playing, time >= TOTAL]);
  api.play = () => { if (tRef.current >= TOTAL || !api.started) setTime(0); api.started = true; setPlaying(true); };
  api.pause = () => setPlaying(false);
  api.toggle = () => (api.state && api.state.playing ? api.pause() : api.play());
  api.seek = (t) => { api.started = true; setPlaying(false); setTime(Math.max(0, Math.min(t, TOTAL))); };
  api.restart = () => { api.started = true; setTime(0); setPlaying(true); };
  if (autoplay) api.started = true;
  const tl = React.useMemo(() => ({ time, duration: TOTAL, playing }), [time, playing]);
  return (
    <div style={{ position: 'relative', width: W, height: H, overflow: 'hidden' }} aria-hidden="true">
      <TimelineContext.Provider value={tl}>
        <CompositionClock derived={derived} cues={cues}>
          <DWPiece hexGrid={true} />
        </CompositionClock>
      </TimelineContext.Provider>
    </div>
  );
}

function mount(el, opts = {}) {
  const api = { state: null, started: false, emit: () => opts.onState && api.state && opts.onState(api.state) };
  el.innerHTML = '';
  const host = document.createElement('div');
  host.className = 'dw-ov';
  host.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;transform-origin:0 0';
  el.appendChild(host);
  const fit = () => { host.style.transform = 'scale(' + el.clientWidth / W + ')'; };
  fit();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(fit) : null;
  if (ro) ro.observe(el); else window.addEventListener('resize', fit);
  const root = createRoot(host);
  root.render(<Player api={api} autoplay={!!opts.autoplay} />);
  api.destroy = () => { if (ro) ro.disconnect(); root.unmount(); };
  return api;
}

window.TrioDWOverview = { mount, duration: TOTAL };
