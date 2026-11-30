// Moss Snake audio, all generated live with the Web Audio API (no sound files).
//   Music: a forest bed (wind in leaves, birdsong) with a slow, sparse pentatonic melody over a soft drone.
//   Effects: an apple bite, and a level-up chime every 10 apples.
(() => {
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) {} }
  };
  let musicOn = store.get('moss-music', true);
  let sfxOn = store.get('moss-sfx', true);

  let ctx = null, master, musicBus, sfxBus, noiseBuf, echo;
  let musicNodes = null, timers = [];

  // ---------- setup (only after the player taps or presses a key) ----------
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 1 : 0; sfxBus.connect(master);

    // Shared echo, like sound bouncing between trees
    echo = ctx.createDelay(1.5); echo.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2200;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    echo.connect(tone); tone.connect(fb); fb.connect(echo); tone.connect(wet); wet.connect(musicBus);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6; } // soft brown-ish noise

    if (musicOn) startMusic();
  }

  function unlock() {
    init();
    if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume();
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };

  // ---------- music ----------
  function startMusic() {
    if (!ctx || musicNodes) return;
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(0.55, t + 2.5);

    // Wind through leaves: looping noise, band-passed, slowly swelling
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuf; wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 600; wf.Q.value = 0.6;
    const wg = ctx.createGain(); wg.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 0.035;
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.045;
    const lfo2Amt = ctx.createGain(); lfo2Amt.gain.value = 250;
    lfo.connect(lfoAmt); lfoAmt.connect(wg.gain);
    lfo2.connect(lfo2Amt); lfo2Amt.connect(wf.frequency);
    wind.connect(wf); wf.connect(wg); wg.connect(musicBus);
    wind.start(); lfo.start(); lfo2.start();

    // Soft drone pad
    const pad = ctx.createGain(); pad.gain.value = 0.0; pad.connect(musicBus);
    pad.gain.linearRampToValueAtTime(0.05, t + 4);
    const padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 500; padFilter.connect(pad);
    const drones = [73.42, 110, 146.83].map((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 1 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = rand(-6, 6);
      o.connect(padFilter); o.start(); return o;
    });

    musicNodes = { stop: [wind, lfo, lfo2, ...drones], drones };
    let bar = 0;
    scheduleBirds();
    scheduleMelody(0);
    // Every 8 seconds the drone drifts between D and G, so the music breathes
    (function drift() {
      if (!musicNodes) return;
      const roots = bar % 2 === 0 ? [73.42, 110, 146.83] : [98, 123.47, 146.83];
      const now = ctx.currentTime;
      drones.forEach((o, i) => o.frequency.setTargetAtTime(roots[i], now, 1.2));
      bar++;
      later(drift, 8000);
    })();
  }

  function stopMusic() {
    timers.forEach(clearTimeout); timers = [];
    if (!ctx || !musicNodes) return;
    const t = ctx.currentTime, nodes = musicNodes;
    musicNodes = null;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(0, t + 0.6);
    setTimeout(() => nodes.stop.forEach(n => { try { n.stop(); } catch (e) {} }), 700);
  }

  function scheduleBirds() {
    if (!musicNodes) return;
    if (ctx.state === 'running') bird();
    later(scheduleBirds, rand(2200, 7000));
  }

  function bird() {
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = ctx.createGain(); out.gain.value = rand(0.018, 0.04);
    if (pan) { pan.pan.value = rand(-0.85, 0.85); out.connect(pan); pan.connect(musicBus); pan.connect(echo); }
    else { out.connect(musicBus); }
    const kind = Math.random();
    const notes = kind < 0.5 ? Math.floor(rand(2, 5)) : 1;
    let t = ctx.currentTime + 0.05;
    const base = rand(2400, 4200);
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      const dur = kind < 0.5 ? rand(0.05, 0.09) : rand(0.25, 0.4);
      const f0 = base * rand(0.9, 1.1);
      if (kind < 0.5) { // quick chirps
        o.frequency.setValueAtTime(f0 * 0.8, t);
        o.frequency.exponentialRampToValueAtTime(f0 * 1.25, t + dur);
      } else { // a slow two-tone whistle
        o.frequency.setValueAtTime(f0, t);
        o.frequency.setValueAtTime(f0 * 0.84, t + dur * 0.55);
      }
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.012);
      g.gain.setTargetAtTime(0, t + dur * 0.7, 0.02);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.2);
      t += dur + rand(0.03, 0.08);
    }
  }

  // D major pentatonic, two octaves, played gently with lots of space
  const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880];
  let lastIdx = 4;
  function scheduleMelody(step) {
    if (!musicNodes) return;
    if (ctx.state === 'running' && Math.random() < (step % 4 === 0 ? 0.75 : 0.35)) {
      lastIdx = Math.max(0, Math.min(SCALE.length - 1, lastIdx + pick([-2, -1, -1, 1, 1, 2, 0])));
      pluck(SCALE[lastIdx], ctx.currentTime + 0.03);
      if (Math.random() < 0.15) pluck(SCALE[Math.max(0, lastIdx - 2)] / 2, ctx.currentTime + 0.03, 0.6);
    }
    later(() => scheduleMelody(step + 1), 520);
  }

  function pluck(freq, t, level = 1) {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2; // wooden overtone
    const g = ctx.createGain(); g.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07 * level, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(musicBus); g.connect(echo);
    o.start(t); o2.start(t); o.stop(t + 1.5); o2.stop(t + 1.5);
  }

  // ---------- effects ----------
  function bite() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime + 0.005;
    // Crunch: two short noise bursts
    [0, 0.045].forEach((dt, i) => {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(1600, 2400) - i * 400; f.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(0.5, t + dt + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.06);
      n.connect(f); f.connect(g); g.connect(sfxBus);
      n.start(t + dt, rand(0, 1.5)); n.stop(t + dt + 0.08);
    });
    // Juicy "chomp": a quick downward pitch
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain();
    const f0 = rand(480, 560);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.35, t + 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(sfxBus);
    o.start(t); o.stop(t + 0.15);
  }

  function levelUp() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime + 0.02;
    // Dip the music so the chime stands out
    if (musicNodes) {
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(musicBus.gain.value, t);
      musicBus.gain.linearRampToValueAtTime(0.2, t + 0.08);
      musicBus.gain.linearRampToValueAtTime(0.55, t + 1.6);
    }
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, i) => chime(freq, t + i * 0.09, 0.9, 0.16));
    [587.33, 739.99, 880, 1174.66].forEach(freq => chime(freq, t + 0.42, 1.6, 0.07)); // final chord
    chime(1760, t + 0.42, 1.2, 0.04);
  }

  function chime(freq, t, len, level) {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 3.01; // bell shimmer
    const g = ctx.createGain(); const g2 = ctx.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(sfxBus);
    if (echo) g.connect(echo);
    o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  }

  // ---------- toggles ----------
  const musicBtn = document.getElementById('musicBtn');
  const sfxBtn = document.getElementById('sfxBtn');
  function paint() {
    musicBtn.setAttribute('aria-pressed', String(musicOn));
    musicBtn.textContent = musicOn ? 'Music on' : 'Music off';
    sfxBtn.setAttribute('aria-pressed', String(sfxOn));
    sfxBtn.textContent = sfxOn ? 'Sounds on' : 'Sounds off';
  }
  musicBtn.addEventListener('click', () => {
    musicOn = !musicOn; store.set('moss-music', musicOn); paint();
    unlock();
    if (musicOn) startMusic(); else stopMusic();
  });
  sfxBtn.addEventListener('click', () => {
    sfxOn = !sfxOn; store.set('moss-sfx', sfxOn); paint();
    unlock();
    if (ctx) sfxBus.gain.setTargetAtTime(sfxOn ? 1 : 0, ctx.currentTime, 0.02);
    if (sfxOn) bite();
  });
  paint();

  window.MossSound = { bite, levelUp };
})();
