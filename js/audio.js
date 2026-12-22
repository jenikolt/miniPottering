// miniPottering · audio.js
// Процедурный звук мастерской на Web Audio API: гул газа, треск горна, гудение круга, скрип дерева.
// Никаких внешних сэмплов. Контекст создаётся только после действия пользователя.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function makeNoiseBuffer(ac, seconds = 4, color = 'white') {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  let seed = color === 'brown' ? 1234567 : 9876543;
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    if (color === 'brown') {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    } else {
      data[i] = white;
    }
  }
  return buf;
}

export function createAudioEngine() {
  let ac = null;
  let enabled = false;
  let master = null;
  let gains = null;
  let sources = [];
  let buffers = null;
  let tickTimer = 0.4;
  let crackleTimer = 0.3;
  let settleTimer = 18;
  let cricketTimer = 7;
  let applyAcc = 0;
  let suspendTimer = null;
  let lastTargets = { gas: -1, kiln: -1, wheel: -1 };
  const noiseSeedState = { s: 4242 };
  const nrand = () => { noiseSeedState.s = (noiseSeedState.s * 1664525 + 1013904223) >>> 0; return noiseSeedState.s / 4294967296; };

  function buildGraph() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio API недоступен');
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);

    buffers = {
      white: makeNoiseBuffer(ac, 4, 'white'),
      brown: makeNoiseBuffer(ac, 5, 'brown'),
    };

    // --- Комната: низкий ровный гул ---
    const roomSrc = ac.createBufferSource(); roomSrc.buffer = buffers.brown; roomSrc.loop = true;
    const roomLp = ac.createBiquadFilter(); roomLp.type = 'lowpass'; roomLp.frequency.value = 330; roomLp.Q.value = 0.6;
    const roomGain = ac.createGain(); roomGain.gain.value = 0.05;
    roomSrc.connect(roomLp).connect(roomGain).connect(master); roomSrc.start(); sources.push(roomSrc);

    // --- Газ: тихое шипение и едва слышный низкий тон ---
    const gasSrc = ac.createBufferSource(); gasSrc.buffer = buffers.white; gasSrc.loop = true;
    const gasBp = ac.createBiquadFilter(); gasBp.type = 'bandpass'; gasBp.frequency.value = 2350; gasBp.Q.value = 0.75;
    const gasHi = ac.createBiquadFilter(); gasHi.type = 'highpass'; gasHi.frequency.value = 1300;
    const gasGain = ac.createGain(); gasGain.gain.value = 0;
    gasSrc.connect(gasBp).connect(gasHi).connect(gasGain).connect(master); gasSrc.start(); sources.push(gasSrc);
    const gasHum = ac.createOscillator(); gasHum.type = 'sine'; gasHum.frequency.value = 94;
    const gasHumGain = ac.createGain(); gasHumGain.gain.value = 0.004;
    gasHum.connect(gasHumGain).connect(gasGain); gasHum.start(); sources.push(gasHum);

    // --- Горн: низкий рокот ---
    const kilnSrc = ac.createBufferSource(); kilnSrc.buffer = buffers.brown; kilnSrc.loop = true;
    const kilnLp = ac.createBiquadFilter(); kilnLp.type = 'lowpass'; kilnLp.frequency.value = 155; kilnLp.Q.value = 0.9;
    const kilnGain = ac.createGain(); kilnGain.gain.value = 0;
    kilnSrc.connect(kilnLp).connect(kilnGain).connect(master); kilnSrc.start(); sources.push(kilnSrc);

    // --- Круг: низкое гудение и лёгкий шум вращения ---
    const wheelOsc = ac.createOscillator(); wheelOsc.type = 'sawtooth'; wheelOsc.frequency.value = 54;
    const wheelLp = ac.createBiquadFilter(); wheelLp.type = 'lowpass'; wheelLp.frequency.value = 190; wheelLp.Q.value = 1.1;
    const wheelGain = ac.createGain(); wheelGain.gain.value = 0;
    wheelOsc.connect(wheelLp).connect(wheelGain).connect(master); wheelOsc.start(); sources.push(wheelOsc);
    const wheelNoiseSrc = ac.createBufferSource(); wheelNoiseSrc.buffer = buffers.white; wheelNoiseSrc.loop = true;
    const wheelBp = ac.createBiquadFilter(); wheelBp.type = 'bandpass'; wheelBp.frequency.value = 380; wheelBp.Q.value = 0.9;
    const wheelNoiseGain = ac.createGain(); wheelNoiseGain.gain.value = 0;
    wheelNoiseSrc.connect(wheelBp).connect(wheelNoiseGain).connect(master); wheelNoiseSrc.start(); sources.push(wheelNoiseSrc);

    // --- Дождь: ровный шорох и редкий стук по карнизу ---
    const rainSrc = ac.createBufferSource(); rainSrc.buffer = buffers.white; rainSrc.loop = true; rainSrc.playbackRate.value = 0.83;
    const rainBp = ac.createBiquadFilter(); rainBp.type = 'bandpass'; rainBp.frequency.value = 1150; rainBp.Q.value = 0.35;
    const rainGain = ac.createGain(); rainGain.gain.value = 0.013;
    const swell = ac.createOscillator(); swell.frequency.value = 0.07; const swellGain = ac.createGain(); swellGain.gain.value = 0.004;
    swell.connect(swellGain).connect(rainGain.gain); swell.start(); sources.push(swell);
    rainSrc.connect(rainBp).connect(rainGain).connect(master); rainSrc.start(); sources.push(rainSrc);

    // --- Самовар: тихое пение закипающей воды ---
    const teaSrc = ac.createBufferSource(); teaSrc.buffer = buffers.white; teaSrc.loop = true; teaSrc.playbackRate.value = 1.13;
    const teaBp = ac.createBiquadFilter(); teaBp.type = 'bandpass'; teaBp.frequency.value = 900; teaBp.Q.value = 5;
    const teaGain = ac.createGain(); teaGain.gain.value = 0;
    teaSrc.connect(teaBp).connect(teaGain).connect(master); teaSrc.start(); sources.push(teaSrc);

    gains = { teaGain, teaBp, roomGain, gasGain, gasHumGain, kilnGain, wheelGain, wheelNoiseGain, wheelOsc, wheelLp };
  }

  async function enable(state = { gasOn: true, kilnTemp: 24, wheelRunning: false }) {
    try {
      // iOS: без этого беззвучный режим телефона глушит Web Audio.
      if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ } }
      if (suspendTimer) { clearTimeout(suspendTimer); suspendTimer = null; }
      if (!ac) buildGraph();
      if (ac.state !== 'running') await ac.resume().catch(() => {});
      enabled = true;
      const now = ac.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.72, now, 0.35);
      applyTargets(state, true);
      return true;
    } catch (err) {
      console.warn('[audio]', err && err.message ? err.message : err);
      enabled = false;
      return false;
    }
  }

  function disable() {
    enabled = false;
    if (!ac) return;
    const now = ac.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0, now, 0.12);
    suspendTimer = setTimeout(() => {
      if (!enabled && ac && ac.state === 'running') ac.suspend().catch(() => {});
    }, 600);
  }

  // Приложение свёрнуто: звук замолкает, при возврате продолжается.
  function setPaused(paused) {
    if (!ac || !enabled) return;
    const p = paused ? ac.suspend() : ac.resume();
    if (p && p.catch) p.catch(() => {});
  }

  async function setEnabled(on) {
    if (on) return enable();
    disable();
    return false;
  }

  function applyTargets(state, force = false) {
    if (!ac || !gains) return;
    const sing = state.tea === 'heating' ? 1 : (state.tea === 'hot' ? 0.55 : 0);
    if (force || lastTargets.tea !== sing) {
      lastTargets.tea = sing;
      gains.teaGain.gain.setTargetAtTime(0.05 * sing, ac.currentTime, sing ? 1.6 : 0.4);
      gains.teaBp.frequency.setTargetAtTime(sing ? 2300 : 900, ac.currentTime, 3);
    }
    const gas = state.gasOn ? 1 : 0;
    const kiln = clamp((state.kilnTemp - 24) / 956, 0, 1);
    const wheel = state.wheelRunning ? 1 : 0;
    const now = ac.currentTime;
    if (force || lastTargets.gas !== gas) {
      lastTargets.gas = gas;
      gains.gasGain.gain.setTargetAtTime(0.016 * gas, now, 0.45);
      gains.gasHumGain.gain.setTargetAtTime(0.0045 * gas, now, 0.5);
    }
    if (force || Math.abs(lastTargets.kiln - kiln) > 0.04) {
      lastTargets.kiln = kiln;
      gains.kilnGain.gain.setTargetAtTime(0.13 * Math.pow(kiln, 0.8), now, 0.6);
    }
    if (force || lastTargets.wheel !== wheel) {
      lastTargets.wheel = wheel;
      gains.wheelGain.gain.setTargetAtTime(0.055 * wheel, now, 0.35);
      gains.wheelNoiseGain.gain.setTargetAtTime(0.018 * wheel, now, 0.35);
      gains.wheelOsc.frequency.setTargetAtTime(wheel ? 57 : 42, now, 0.8);
    }
  }

  function makeNoiseBurst({ duration = 0.08, gainPeak = 0.05, freq = 1600, q = 0.8, type = 'bandpass' }) {
    if (!ac || !master) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = buffers.white;
    const filt = ac.createBiquadFilter();
    filt.type = type; filt.frequency.value = freq; filt.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + Math.min(0.02, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filt).connect(g).connect(master);
    src.start(now, nrand() * 3, duration + 0.03);
  }

  function crackle(heat = 0.5) {
    const dur = lerp(0.025, 0.13, nrand()) * (0.6 + heat * 0.7);
    makeNoiseBurst({ duration: dur, gainPeak: lerp(0.018, 0.075, nrand()) * (0.45 + heat * 0.75), freq: lerp(750, 2900, nrand()), q: lerp(0.6, 2.2, nrand()) });
    if (nrand() < 0.22) setTimeout(() => makeNoiseBurst({ duration: 0.035, gainPeak: 0.035 * (0.4 + heat), freq: 1200 + nrand() * 1500, q: 1.5 }), 60 + nrand() * 90);
  }

  function tick() {
    if (!ac || !enabled) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(nrand() > 0.5 ? 1480 : 1320, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.014, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g).connect(master);
    osc.start(now); osc.stop(now + 0.08);
  }

  // Короткие звуки действий.
  function ping(freq, gainPeak, decay, delay = 0, type = 'sine') {
    const t = ac.currentTime + delay, osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gainPeak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(master); osc.start(t); osc.stop(t + decay + 0.03);
  }
  // Сверчок за печкой: три коротких трели.
  function cricket() { for (let i = 0; i < 9; i += 1) ping(4150 + (i % 3) * 30, 0.0045, 0.035, Math.floor(i / 3) * 0.32 + (i % 3) * 0.055); }

  function sfx(name = 'click') {
    if (!enabled || !ac) return;
    const now = ac.currentTime;
    if (name === 'pot') { ping(310, 0.05, 0.16, 0, 'triangle'); makeNoiseBurst({ duration: 0.06, gainPeak: 0.03, freq: 520, q: 0.9 }); return; }
    if (name === 'cup') { ping(2100, 0.02, 0.4); ping(3170, 0.01, 0.28, 0.01); return; }
    if (name === 'boil') { ping(1480, 0.014, 0.9); ping(1865, 0.01, 1.1, 0.15); return; }
    if (name === 'pour') { for (let i = 0; i < 16; i += 1) ping(500 + i * 34 + nrand() * 160, 0.016, 0.07, i * 0.085); ping(2100, 0.012, 0.3, 1.45); return; }
    if (name === 'cat') {
      const osc = ac.createOscillator(); osc.type = 'sine'; osc.frequency.value = 47;
      const osc2 = ac.createOscillator(); osc2.type = 'triangle'; osc2.frequency.value = 94;
      const mod = ac.createOscillator(); mod.type = 'sine'; mod.frequency.value = 24;
      const modGain = ac.createGain(); modGain.gain.value = 0.045;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.15, now + 0.12);
      g.gain.setValueAtTime(0.13, now + 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      const g2 = ac.createGain(); g2.gain.value = 0.25;
      mod.connect(modGain).connect(g.gain);
      osc.connect(g); osc2.connect(g2).connect(g); g.connect(master);
      osc.start(now); osc2.start(now); mod.start(now);
      osc.stop(now + 1.2); osc2.stop(now + 1.2); mod.stop(now + 1.2);
      return;
    }
    if (name === 'glaze') {
      const src = ac.createBufferSource(); src.buffer = buffers.white; src.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(520, now); bp.frequency.linearRampToValueAtTime(1250, now + 0.7); bp.frequency.linearRampToValueAtTime(680, now + 1.6);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.09, now + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
      src.connect(bp).connect(g).connect(master); src.start(now); src.stop(now + 1.8);
      return;
    }
    if (name === 'clay' || name === 'kill') {
      const osc = ac.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(115, now); osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.17, now + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(g).connect(master); osc.start(now); osc.stop(now + 0.36);
      makeNoiseBurst({ duration: 0.09, gainPeak: 0.035, freq: 420, q: 0.9, type: 'lowpass' });
      return;
    }
    if (name === 'gasOn' || name === 'kilnOn') {
      makeNoiseBurst({ duration: 0.32, gainPeak: 0.06, freq: 1400, q: 0.5 });
      makeNoiseBurst({ duration: 0.5, gainPeak: 0.035, freq: 300, q: 0.7, type: 'lowpass' });
      return;
    }
    if (name === 'gasOff' || name === 'kilnOff') {
      makeNoiseBurst({ duration: 0.18, gainPeak: 0.035, freq: 900, q: 0.6, type: 'lowpass' });
      return;
    }
    // Мягкий деревянный клик по умолчанию.
    const osc = ac.createOscillator(); osc.type = 'triangle'; osc.frequency.setValueAtTime(680, now); osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.045, now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g).connect(master); osc.start(now); osc.stop(now + 0.11);
  }

  function update(dt, state) {
    if (!enabled || !ac) return;
    applyAcc += dt;
    if (applyAcc >= 0.12) {
      const step = applyAcc; // фактический шаг: иначе часы отставали
      applyAcc = 0;
      applyTargets(state);
      // Часы: тихий тик раз в секунду.
      tickTimer -= step;
      if (tickTimer <= 0) { tickTimer += 1; tick(); }
      // Треск горна.
      const heat = clamp((state.kilnTemp - 24) / 956, 0, 1);
      if (heat > 0.1) {
        crackleTimer -= step;
        if (crackleTimer <= 0) {
          crackle(heat);
          crackleTimer = lerp(1.4, 0.12, heat) * (0.45 + nrand() * 0.9);
        }
      }
      // Редкий скрип половиц.
      cricketTimer -= step;
      if (cricketTimer <= 0) { cricketTimer = 14 + nrand() * 22; cricket(); }
      settleTimer -= step;
      if (settleTimer <= 0) {
        settleTimer = 16 + nrand() * 24;
        makeNoiseBurst({ duration: 0.35, gainPeak: 0.018, freq: 210 + nrand() * 120, q: 5.5 });
      }
    }
  }

  function dispose() {
    enabled = false;
    if (suspendTimer) clearTimeout(suspendTimer);
    for (const s of sources) { try { s.stop(); } catch (e) { /* ignore */ } }
    if (ac) { ac.close().catch(() => {}); ac = null; }
  }

  return {
    enable, disable, setEnabled, setPaused, update, sfx, dispose,
    isEnabled: () => enabled,
    isSupported: () => !!(window.AudioContext || window.webkitAudioContext),
  };
}
