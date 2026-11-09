// Minimal stand-in for the dashboard runtime: loads the CSV files and redraws on data or width changes.
(() => {
  const FILES = ['analogs','bear_status','dimensions','first98_paths','gauge_daily','judges','key_facts','outlook','scenarios','signal_summary','signals98','taiwan','watch'];
  const state = new Map(FILES.map((id) => [id, { status: 'loading', data: null }]));
  const calcs = new Map();
  const draws = new Map();
  const listeners = [];
  const LOADING = { status: 'loading', data: null };

  const data = (id) => {
    if (state.has(id)) return state.get(id);
    const c = calcs.get(id);
    if (!c) return { status: 'missing', data: null };
    const inputs = c.inputs.map(data);
    const bad = inputs.find((d) => d.status !== 'ok' && d.status !== 'loading');
    if (bad) return { status: 'error', data: null };
    if (inputs.some((d) => d.status === 'loading')) return LOADING;
    if (!c.done) {
      try { c.done = { status: 'ok', data: c.fn(...inputs.map((d) => d.data)) }; }
      catch (e) { console.error(id, e); c.done = { status: 'error', data: null, message: String(e) }; }
    }
    return c.done;
  };
  const drawOne = (name, fn) => document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => {
    try { fn(el); } catch (e) { console.error(name, e.stack || e); }
  });
  let started = false;
  const redraw = () => {
    if (!started) return;
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    draws.forEach((fn, name) => drawOne(name, fn));
  };

  window.dash = {
    // Same order as the series colors the page expects: accent, then scenarios A, B, C.
    colors: [
      { light: '#b4552d', dark: '#e58a5f' }, { light: '#2f7d6b', dark: '#5fbfa8' },
      { light: '#a23b4a', dark: '#e0798a' }, { light: '#3d6fa8', dark: '#7fa9d9' },
      { light: '#8a6d1f', dark: '#cfae55' }, { light: '#6d5aa8', dark: '#a696dc' },
      { light: '#4f7f2f', dark: '#93c26a' }, { light: '#6b6b6b', dark: '#a8a8a8' },
    ],
    data,
    calc: (id, spec) => calcs.set(id, spec),
    draw: (name, fn) => {
      if (fn) draws.set(name, fn);
      if (started && draws.has(name)) drawOne(name, draws.get(name));
    },
    onData: (fn) => { listeners.push(fn); if (started) fn(); },
    setLink: (name) => history.replaceState(null, '', `#${encodeURIComponent(name)}`),
  };

  document.addEventListener('DOMContentLoaded', () => {
    started = true;
    redraw();
    Promise.all(FILES.map(async (id) => {
      try {
        const res = await fetch(`data/${id}.csv`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        state.set(id, { status: 'ok', data: d3.csvParse(await res.text()) });
      } catch (e) {
        console.error(id, e);
        state.set(id, { status: 'error', data: null, message: String(e) });
      }
    })).then(redraw);
    let width = window.innerWidth;
    let timer;
    window.addEventListener('resize', () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      clearTimeout(timer);
      timer = setTimeout(redraw, 150);
    });
  });
})();
