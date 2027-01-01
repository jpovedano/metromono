document.addEventListener('DOMContentLoaded', () => {
  // =========================================================================
  // 1. STATE & VERIFIED DOM REFERENCES
  // =========================================================================
  let audioCtx = null;
  let masterGain = null;
  let isPlaying = false;
  let bpm = 100;
  let beatsPerBar = 4;
  let hitMode = 'every'; // 'every' | 'half' | 'downbeat' | 'backbeat' | 'quavers' | 'triplets' | 'semiquavers'
  let clickEnabled = true;
  let instEnabled = true;
  let isMuted = false;
  let masterVolume = 0.85;
  let clickSound = 'gm_woodblock';
  let animMode = 'cymbals'; // 'cymbals' | 'snare'
  let snareHand = 0; // alternates 0 (left) and 1 (right)
  let lastHitHand = 0;

  // Sample-accurate Web Audio API lookahead scheduler
  const LOOKAHEAD_MS = 25;
  const SCHEDULE_AHEAD_SEC = 0.12;
  let schedulerTimer = null;
  let nextNoteTime = 0;
  let nextBeatIndex = 0;

  // Visual timeline queue synced to AudioContext.currentTime
  let beatQueue = [];
  let lastDrawnBeat = null;
  let currentBeatInfo = null;
  let rafId = null;

  // Manual hit animation state
  let manualHitTime = 0;
  let manualRafId = null;

  // Tap tempo history
  let tapTimes = [];

  // Controls & HUD DOM elements
  const chimpStage = document.getElementById('chimpStage');
  const startStopBtn = document.getElementById('startStopBtn');
  const startStopLabel = document.getElementById('startStopLabel');
  const playIcon = document.getElementById('playIcon');
  const stopIcon = document.getElementById('stopIcon');
  const bpmSlider = document.getElementById('bpmSlider');
  const bpmInput = document.getElementById('bpmInput');
  const bpmMinus = document.getElementById('bpmMinus');
  const bpmPlus = document.getElementById('bpmPlus');
  const tapBtn = document.getElementById('tapBtn');
  const testSoundBtn = document.getElementById('testSoundBtn');
  const timeSigSelect = document.getElementById('timeSigSelect');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumePct = document.getElementById('volumePct');
  const muteBtn = document.getElementById('muteBtn');
  const animSelect = document.getElementById('animSelect');
  const prevAnimBtn = document.getElementById('prevAnimBtn');
  const nextAnimBtn = document.getElementById('nextAnimBtn');
  const clickSoundSelect = document.getElementById('clickSoundSelect');
  const hitModeBtns = document.querySelectorAll('.hit-mode-btn');
  const toggleClickBtn = document.getElementById('toggleClickBtn');
  const toggleInstBtn = document.getElementById('toggleInstBtn');
  const beatDotsContainer = document.getElementById('beatDots');
  const tapHint = document.getElementById('tapHint');
  const toggleSyncBtn = document.getElementById('toggleSyncBtn');
  const syncReadout = document.getElementById('syncReadout');
  const audioStatusBadge = document.getElementById('audioStatusBadge');
  const audioStatusText = document.getElementById('audioStatusText');
  const readoutAudio = document.getElementById('readoutAudio');
  const readoutBpm = document.getElementById('readoutBpm');
  const readoutBeat = document.getElementById('readoutBeat');
  const readoutPhase = document.getElementById('readoutPhase');
  const readoutClock = document.getElementById('readoutClock');

  // SVG rig DOM elements
  const monkeyBody = document.getElementById('monkeyBody');
  const monkeyHead = document.getElementById('monkeyHead');
  const leftEyeSclera = document.getElementById('leftEyeSclera');
  const rightEyeSclera = document.getElementById('rightEyeSclera');
  const leftPupil = document.getElementById('leftPupil');
  const rightPupil = document.getElementById('rightPupil');
  const eyelids = document.getElementById('eyelids');

  const cymbalsModeGroup = document.getElementById('cymbalsModeGroup');
  const leftArmPath = document.getElementById('leftArmPath');
  const leftArmFill = document.getElementById('leftArmFill');
  const rightArmPath = document.getElementById('rightArmPath');
  const rightArmFill = document.getElementById('rightArmFill');
  const leftCymbalRig = document.getElementById('leftCymbalRig');
  const rightCymbalRig = document.getElementById('rightCymbalRig');
  const impactEffects = document.getElementById('impactEffects');
  const ringOuter = document.getElementById('ringOuter');
  const ringInner = document.getElementById('ringInner');
  const starburst = document.getElementById('starburst');
  const sparkLines = document.getElementById('sparkLines');

  const snareModeGroup = document.getElementById('snareModeGroup');
  const numbersModeGroup = document.getElementById('numbersModeGroup');
  const numberBadge = document.getElementById('numberBadge');
  const beatNumberText = document.getElementById('beatNumberText');
  const beatNumberShadow = document.getElementById('beatNumberShadow');
  const metronomeModeGroup = document.getElementById('metronomeModeGroup');
  const metronomeBody = document.getElementById('metronomeBody');
  const metronomePendulum = document.getElementById('metronomePendulum');
  const snareLeftArmPath = document.getElementById('snareLeftArmPath');
  const snareLeftArmFill = document.getElementById('snareLeftArmFill');
  const snareRightArmPath = document.getElementById('snareRightArmPath');
  const snareRightArmFill = document.getElementById('snareRightArmFill');
  const leftStickRig = document.getElementById('leftStickRig');
  const rightStickRig = document.getElementById('rightStickRig');
  const snareFlash = document.getElementById('snareFlash');
  const snareRipple = document.getElementById('snareRipple');
  const snareBuzz = document.getElementById('snareBuzz');

  // =========================================================================
  // 2. SAFE WEB AUDIO API ENGINE & MASTER GAIN
  // =========================================================================
  function updateAudioStatusUI() {
    const state = audioCtx ? audioCtx.state : 'idle';
    audioStatusText.textContent = `Audio: ${state}`;
    readoutAudio.textContent = state;
    audioStatusBadge.classList.toggle('running', state === 'running');
  }

  function applyMasterVolume() {
    if (!masterGain || !audioCtx) return;
    const target = isMuted ? 0 : masterVolume;
    masterGain.gain.setValueAtTime(target, audioCtx.currentTime);
  }

  function ensureAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        audioStatusText.textContent = 'Audio: unsupported';
        return null;
      }
      if (!audioCtx) {
        audioCtx = new AudioCtx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = isMuted ? 0 : masterVolume;
        masterGain.connect(audioCtx.destination);
        audioCtx.addEventListener('statechange', updateAudioStatusUI);
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      updateAudioStatusUI();
      return audioCtx;
    } catch (err) {
      audioStatusText.textContent = 'Audio: error';
      return null;
    }
  }

  // =========================================================================
  // 3. GENERAL MIDI (GM) PERCUSSION SYNTHESIS
  // =========================================================================
  function scheduleClick(time, isAccent, beatInBar) {
    if (!clickEnabled || !audioCtx || !masterGain) return;

    if (clickSound === 'gm_woodblock') {
      // GM High/Low Woodblock (MIDI 76 / 77)
      const baseFreq = isAccent ? 1046.5 : 783.99;
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const oscGain = audioCtx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(baseFreq * 1.12, time);
      osc1.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.018);
      osc2.frequency.setValueAtTime(baseFreq * 2.52, time);
      osc2.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, time + 0.014);

      oscGain.gain.setValueAtTime(isAccent ? 0.72 : 0.52, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

      osc1.connect(oscGain);
      osc2.connect(oscGain);
      oscGain.connect(masterGain);
      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + 0.095);
      osc2.stop(time + 0.095);

      const bufLen = Math.floor(audioCtx.sampleRate * 0.032);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.22));
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buf;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isAccent ? 1850 : 1380, time);
      bp.Q.setValueAtTime(5.0, time);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(isAccent ? 0.6 : 0.42, time);
      nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(masterGain);
      noise.start(time);
      noise.stop(time + 0.035);
      return;
    }

    if (clickSound === 'gm_metronome') {
      // GM Metronome Click (33) & Bell (34)
      if (isAccent) {
        const bellRatios = [1, 2.756, 5.404];
        bellRatios.forEach((ratio, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1760 * ratio, time);
          g.gain.setValueAtTime(0.34 / (idx + 1), time);
          g.gain.exponentialRampToValueAtTime(0.0008, time + 0.3 / (idx * 0.6 + 1));
          osc.connect(g);
          g.connect(masterGain);
          osc.start(time);
          osc.stop(time + 0.32);
        });
      }

      const bufLen = Math.floor(audioCtx.sampleRate * 0.016);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.18));
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buf;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(isAccent ? 2400 : 1900, time);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(isAccent ? 0.68 : 0.78, time);
      nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.016);

      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(masterGain);
      noise.start(time);
      noise.stop(time + 0.02);

      const osc = audioCtx.createOscillator();
      const oGain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isAccent ? 2200 : 1650, time);
      osc.frequency.exponentialRampToValueAtTime(isAccent ? 1200 : 880, time + 0.014);
      oGain.gain.setValueAtTime(isAccent ? 0.32 : 0.44, time);
      oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.022);
      osc.connect(oGain);
      oGain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.024);
      return;
    }

    if (clickSound === 'gm_sidestick') {
      // GM Side Stick / Rim (MIDI 37)
      const osc = audioCtx.createOscillator();
      const oGain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isAccent ? 1920 : 1580, time);
      osc.frequency.exponentialRampToValueAtTime(isAccent ? 460 : 390, time + 0.016);
      oGain.gain.setValueAtTime(isAccent ? 0.75 : 0.56, time);
      oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      osc.connect(oGain);
      oGain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.048);

      const bufLen = Math.floor(audioCtx.sampleRate * 0.028);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.2));
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buf;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isAccent ? 2800 : 2250, time);
      bp.Q.setValueAtTime(3.2, time);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(isAccent ? 0.75 : 0.58, time);
      nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.028);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(masterGain);
      noise.start(time);
      noise.stop(time + 0.032);
      return;
    }

    // Mechanical (Tick-Tock)
    const isTick = beatInBar % 2 === 0;
    const freq = isAccent ? 2250 : (isTick ? 1750 : 1380);
    const bufLen = Math.floor(audioCtx.sampleRate * 0.018);
    const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buf;

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, time);
    bp.Q.setValueAtTime(5.5, time);

    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(isAccent ? 0.85 : 0.62, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.018);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(masterGain);
    noise.start(time);
    noise.stop(time + 0.02);

    const ping = audioCtx.createOscillator();
    const pGain = audioCtx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(isAccent ? 1850 : (isTick ? 1480 : 1180), time);
    ping.frequency.exponentialRampToValueAtTime(isAccent ? 900 : 620, time + 0.018);
    pGain.gain.setValueAtTime(isAccent ? 0.34 : 0.24, time);
    pGain.gain.exponentialRampToValueAtTime(0.001, time + 0.022);
    ping.connect(pGain);
    pGain.connect(masterGain);
    ping.start(time);
    ping.stop(time + 0.025);
  }

  function scheduleCymbal(time, isAccent) {
    if (!instEnabled || !audioCtx || !masterGain) return;

    // GM Crash Cymbal (MIDI 49)
    const duration = isAccent ? 1.1 : 0.62;
    const ratios = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

    const metalBus = audioCtx.createGain();
    metalBus.gain.setValueAtTime(isAccent ? 0.22 : 0.14, time);
    metalBus.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    const metalBP = audioCtx.createBiquadFilter();
    metalBP.type = 'bandpass';
    metalBP.frequency.setValueAtTime(isAccent ? 8200 : 7600, time);
    metalBP.Q.setValueAtTime(0.9, time);

    const metalHP = audioCtx.createBiquadFilter();
    metalHP.type = 'highpass';
    metalHP.frequency.setValueAtTime(5200, time);

    ratios.forEach((freq) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq * (isAccent ? 1.0 : 1.04), time);
      osc.connect(metalBP);
      osc.start(time);
      osc.stop(time + duration + 0.02);
    });

    metalBP.connect(metalHP);
    metalHP.connect(metalBus);
    metalBus.connect(masterGain);

    const bufSize = Math.floor(audioCtx.sampleRate * duration);
    const buffer = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const nBP = audioCtx.createBiquadFilter();
    nBP.type = 'bandpass';
    nBP.frequency.setValueAtTime(isAccent ? 6800 : 6200, time);
    nBP.Q.setValueAtTime(0.85, time);

    const nHP = audioCtx.createBiquadFilter();
    nHP.type = 'highpass';
    nHP.frequency.setValueAtTime(3800, time);

    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(isAccent ? 0.42 : 0.28, time);
    nGain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    noise.connect(nBP);
    nBP.connect(nHP);
    nHP.connect(nGain);
    nGain.connect(masterGain);
    noise.start(time);
    noise.stop(time + duration + 0.02);
  }

  function scheduleSnare(time, isAccent) {
    if (!instEnabled || !audioCtx || !masterGain) return;

    // GM Acoustic Snare Drum (MIDI 38)
    const bodyOsc = audioCtx.createOscillator();
    const bodyGain = audioCtx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(isAccent ? 215 : 195, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(110, time + 0.07);
    bodyGain.gain.setValueAtTime(isAccent ? 0.65 : 0.48, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(masterGain);
    bodyOsc.start(time);
    bodyOsc.stop(time + 0.16);

    const duration = isAccent ? 0.24 : 0.18;
    const bufSize = Math.floor(audioCtx.sampleRate * duration);
    const buffer = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, time);

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isAccent ? 3200 : 2800, time);
    bp.Q.setValueAtTime(0.75, time);

    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(isAccent ? 0.72 : 0.52, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(nGain);
    nGain.connect(masterGain);
    noise.start(time);
    noise.stop(time + duration + 0.02);
  }

  function scheduleInstrument(time, isAccent) {
    if (animMode === 'snare') {
      scheduleSnare(time, isAccent);
    } else {
      scheduleCymbal(time, isAccent);
    }
  }

  // =========================================================================
  // 4. LOOKAHEAD SCHEDULER
  // =========================================================================
  function shouldHitOnBeat(beatInBar) {
    return window.AppMetronome.shouldHitOnBeat(hitMode, beatInBar, beatsPerBar);
  }

  function scheduler() {
    if (!audioCtx || !isPlaying) return;
    const secondsPerBeat = 60.0 / bpm;
    while (nextNoteTime < audioCtx.currentTime + SCHEDULE_AHEAD_SEC) {
      const beatInBar = nextBeatIndex;
      const isAccent = beatInBar === 0;
      const willHit = shouldHitOnBeat(beatInBar);
      const subdivisions = window.AppMetronome.getSubdivisions(hitMode);
      const subDuration = secondsPerBeat / subdivisions;

      scheduleClick(nextNoteTime, isAccent, beatInBar);
      for (let sub = 0; sub < subdivisions; sub++) {
        const subTime = nextNoteTime + sub * subDuration;
        const subIsAccent = isAccent && sub === 0;
        let hand = lastHitHand;
        if (willHit) {
          hand = snareHand;
          snareHand = 1 - snareHand;
          lastHitHand = hand;
          scheduleInstrument(subTime, subIsAccent);
        }

        beatQueue.push({
          beatInBar,
          time: subTime,
          duration: subDuration,
          willHit,
          isAccent: subIsAccent,
          hand
        });
      }

      nextNoteTime += secondsPerBeat;
      nextBeatIndex = (nextBeatIndex + 1) % beatsPerBar;
    }
  }

  // =========================================================================
  // 5. SVG ANIMATION RIGS (CYMBALS & SNARE DRUM)
  // =========================================================================
  function setArmsPose(clashAmount, wobble) {
    const c = Math.max(-0.2, Math.min(1.08, clashAmount));
    const w = wobble || 0;

    const lHandX = 114 + c * (238 - 114);
    const lHandY = 204 + c * (224 - 204);
    const lCtrlX = 152 + c * (198 - 152);
    const lCtrlY = 266 + c * (270 - 266);
    const lRot = -22 + c * 26 + w;

    const rHandX = 384 + c * (260 - 384);
    const rHandY = 204 + c * (224 - 204);
    const rCtrlX = 346 + c * (300 - 346);
    const rCtrlY = 266 + c * (270 - 266);
    const rRot = 22 - c * 26 - w;

    const lD = `M206 218 Q${lCtrlX.toFixed(1)} ${lCtrlY.toFixed(1)} ${lHandX.toFixed(1)} ${lHandY.toFixed(1)}`;
    const rD = `M292 218 Q${rCtrlX.toFixed(1)} ${rCtrlY.toFixed(1)} ${rHandX.toFixed(1)} ${rHandY.toFixed(1)}`;

    leftArmPath.setAttribute('d', lD);
    leftArmFill.setAttribute('d', lD);
    rightArmPath.setAttribute('d', rD);
    rightArmFill.setAttribute('d', rD);

    leftCymbalRig.setAttribute('transform', `translate(${lHandX.toFixed(1)}, ${lHandY.toFixed(1)}) rotate(${lRot.toFixed(1)})`);
    rightCymbalRig.setAttribute('transform', `translate(${rHandX.toFixed(1)}, ${rHandY.toFixed(1)}) rotate(${rRot.toFixed(1)})`);
  }

  function setSnarePose(leftStrike, rightStrike) {
    const lS = Math.max(0, Math.min(1.05, leftStrike));
    const rS = Math.max(0, Math.min(1.05, rightStrike));

    const lHandX = 186 + lS * 10;
    const lHandY = 232 + lS * 20;
    const lRot = -38 + lS * 54;
    const lD = `M206 218 Q166 ${(228 + lS * 10).toFixed(1)} ${lHandX.toFixed(1)} ${lHandY.toFixed(1)}`;
    snareLeftArmPath.setAttribute('d', lD);
    snareLeftArmFill.setAttribute('d', lD);
    leftStickRig.setAttribute('transform', `translate(${lHandX.toFixed(1)}, ${lHandY.toFixed(1)}) rotate(${lRot.toFixed(1)})`);

    const rHandX = 314 - rS * 10;
    const rHandY = 232 + rS * 20;
    const rRot = 38 - rS * 54;
    const rD = `M292 218 Q332 ${(228 + rS * 10).toFixed(1)} ${rHandX.toFixed(1)} ${rHandY.toFixed(1)}`;
    snareRightArmPath.setAttribute('d', rD);
    snareRightArmFill.setAttribute('d', rD);
    rightStickRig.setAttribute('transform', `translate(${rHandX.toFixed(1)}, ${rHandY.toFixed(1)}) rotate(${rRot.toFixed(1)})`);
  }

  function applyImpactEffects(progress, isAccent) {
    if (progress < 0 || progress >= 1) {
      impactEffects.setAttribute('opacity', '0');
      starburst.setAttribute('opacity', '0');
      return;
    }
    const opacity = Math.max(0, 1 - progress);
    const scale = isAccent ? (1 + progress * 2.2) : (1 + progress * 1.55);

    impactEffects.setAttribute('opacity', opacity.toFixed(2));
    ringOuter.setAttribute('r', (18 * scale).toFixed(1));
    ringInner.setAttribute('r', (11 * scale).toFixed(1));
    starburst.setAttribute('opacity', Math.max(0, 1 - progress * 2.6).toFixed(2));
    starburst.setAttribute('transform', `scale(${(0.85 + progress * 0.65).toFixed(2)})`);
    sparkLines.setAttribute('transform', `scale(${(0.8 + progress * 0.7).toFixed(2)})`);
  }

  function applySnareEffects(progress, isAccent, hand) {
    if (progress < 0 || progress >= 1) {
      snareFlash.setAttribute('opacity', '0');
      snareRipple.setAttribute('opacity', '0');
      snareBuzz.setAttribute('opacity', '0');
      return;
    }
    const opacity = Math.max(0, 1 - progress);
    const cx = hand === 0 ? 236 : 264;
    snareFlash.setAttribute('opacity', (Math.max(0, 1 - progress * 3.2) * (isAccent ? 0.9 : 0.65)).toFixed(2));
    snareRipple.setAttribute('cx', String(cx));
    snareRipple.setAttribute('rx', (10 + progress * (isAccent ? 44 : 34)).toFixed(1));
    snareRipple.setAttribute('ry', (3 + progress * (isAccent ? 10 : 8)).toFixed(1));
    snareRipple.setAttribute('opacity', opacity.toFixed(2));
    const buzzOffset = Math.sin(progress * 60) * 1.6;
    snareBuzz.setAttribute('transform', `translate(${buzzOffset.toFixed(1)}, 0)`);
    snareBuzz.setAttribute('opacity', (Math.max(0, 1 - progress * 2.2) * 0.9).toFixed(2));
  }

  function applyChimpPose(phase, willHit, isAccent, nextBeatWillHit, hand) {
    if (animMode === 'numbers') {
      const beatNum = currentBeatInfo ? currentBeatInfo.beatInBar + 1 : 1;
      beatNumberText.textContent = String(beatNum);
      beatNumberShadow.textContent = String(beatNum);
      beatNumberText.setAttribute('fill', isAccent ? '#dc3f68' : '#a564b3');
      const pop = 1 + Math.exp(-phase * 8) * (isAccent ? 0.22 : 0.14);
      const sx = pop;
      const sy = 1 + (pop - 1) * 0.85;
      numberBadge.setAttribute('transform', `translate(250, 210) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`);
      return;
    }

    if (animMode === 'metronome') {
      const dir = hand === 0 ? 1 : -1;
      const angle = Math.cos(phase * Math.PI) * 28 * dir;
      metronomePendulum.setAttribute('transform', `rotate(${angle.toFixed(2)} 250 286)`);
      const bodyBounce = Math.exp(-phase * 9) * (isAccent ? 4.5 : 2.5);
      metronomeBody.setAttribute('transform', `translate(0, ${bodyBounce.toFixed(2)})`);
      return;
    }

    let clashAmount = 0;
    let wobble = 0;

    if (animMode === 'snare') {
      let lStrike = 0;
      let rStrike = 0;
      if (willHit) {
        const strikeCurve = phase < 0.08 ? 1.0 : Math.max(0, 1 - (phase - 0.08) / 0.36);
        if (hand === 0) lStrike = strikeCurve;
        else rStrike = strikeCurve;
      }
      setSnarePose(lStrike, rStrike);
      applySnareEffects(willHit && phase < 0.45 ? phase / 0.45 : 1, isAccent, hand);
      applyImpactEffects(1, isAccent);
    } else {
      if (willHit) {
        if (phase < 0.14) {
          clashAmount = 1.0;
          wobble = Math.sin(phase * 140) * Math.exp(-phase * 14) * (isAccent ? 7 : 4.5);
        } else if (nextBeatWillHit) {
          const t = (phase - 0.14) / 0.86;
          if (t < 0.72) {
            clashAmount = 1.0 - 1.05 * Math.sin((t / 0.72) * (Math.PI / 2));
          } else {
            const slamT = (t - 0.72) / 0.28;
            clashAmount = -0.05 + 1.05 * (slamT * slamT * slamT);
          }
        } else {
          const t = (phase - 0.14) / 0.86;
          clashAmount = 1.0 - Math.sin(Math.min(1, t * 1.5) * (Math.PI / 2));
        }
      } else if (nextBeatWillHit && phase > 0.42) {
        const t = (phase - 0.42) / 0.58;
        if (t < 0.68) {
          clashAmount = 0.05 - 0.12 * Math.sin((t / 0.68) * (Math.PI / 2));
        } else {
          const slamT = (t - 0.68) / 0.32;
          clashAmount = -0.07 + 1.07 * (slamT * slamT * slamT);
        }
      } else {
        clashAmount = 0.04 + 0.05 * Math.sin(phase * Math.PI * 2);
      }

      setArmsPose(clashAmount, wobble);
      applySnareEffects(1, isAccent, hand);
      applyImpactEffects(willHit && phase < 0.48 ? phase / 0.48 : 1, isAccent);
    }

    const bounceStrength = willHit ? (isAccent ? 10 : 6.5) : 2.5;
    const bounceY = Math.exp(-phase * 8) * bounceStrength;
    monkeyBody.setAttribute('transform', `translate(0, ${bounceY.toFixed(2)})`);

    const headNod = Math.exp(-phase * 8.5) * (willHit ? (isAccent ? 4.8 : 3.0) : 1.2);
    monkeyHead.setAttribute('transform', `rotate(${headNod.toFixed(2)} 250 205)`);

    const widen = (animMode === 'cymbals' && clashAmount < 0.15) ? 1.04 : 1.0;
    leftEyeSclera.setAttribute('rx', (22 * widen).toFixed(1));
    leftEyeSclera.setAttribute('ry', (20 * widen).toFixed(1));
    rightEyeSclera.setAttribute('rx', (21 * widen).toFixed(1));
    rightEyeSclera.setAttribute('ry', (19 * widen).toFixed(1));

    const jiggleX = Math.sin(phase * Math.PI * 4) * Math.exp(-phase * 6.5) * (willHit ? 4 : 1);
    const jiggleY = Math.cos(phase * Math.PI * 3) * Math.exp(-phase * 6.5) * (willHit ? 2.5 : 0.8);
    leftPupil.setAttribute('cx', (232 + jiggleX).toFixed(2));
    leftPupil.setAttribute('cy', (147 + jiggleY).toFixed(2));
    rightPupil.setAttribute('cx', (278 - jiggleX).toFixed(2));
    rightPupil.setAttribute('cy', (148 + jiggleY).toFixed(2));

    eyelids.setAttribute('opacity', (willHit && isAccent && phase < 0.08) ? '1' : '0');
  }

  function updateVisualDots(beatInBar) {
    const dots = beatDotsContainer.querySelectorAll('.beat-dot');
    dots.forEach((dot, idx) => {
      dot.classList.remove('active', 'accent');
      if (idx === beatInBar) {
        dot.classList.add('active');
        if (idx === 0) dot.classList.add('accent');
      }
    });
  }

  function animate() {
    if (!isPlaying || !audioCtx) return;
    const now = audioCtx.currentTime;

    while (beatQueue.length > 0 && beatQueue[0].time <= now) {
      currentBeatInfo = beatQueue.shift();
      if (currentBeatInfo.beatInBar !== lastDrawnBeat) {
        lastDrawnBeat = currentBeatInfo.beatInBar;
        updateVisualDots(currentBeatInfo.beatInBar);
      }
    }

    if (currentBeatInfo) {
      const elapsed = now - currentBeatInfo.time;
      const phase = Math.max(0, Math.min(1, elapsed / currentBeatInfo.duration));
      const nextIdx = (currentBeatInfo.beatInBar + 1) % beatsPerBar;
      const nextWillHit = shouldHitOnBeat(nextIdx);

      applyChimpPose(phase, currentBeatInfo.willHit, currentBeatInfo.isAccent, nextWillHit, currentBeatInfo.hand);

      if (!syncReadout.classList.contains('hidden')) {
        readoutBpm.textContent = String(bpm);
        readoutBeat.textContent = `${currentBeatInfo.beatInBar + 1}/${beatsPerBar}`;
        readoutPhase.textContent = phase.toFixed(2);
        readoutClock.textContent = `${now.toFixed(2)}s`;
      }
    }

    rafId = requestAnimationFrame(animate);
  }

  function triggerManualHit() {
    const ctx = ensureAudioContext();
    const hitHand = snareHand;
    snareHand = 1 - snareHand;
    if (ctx) {
      scheduleInstrument(ctx.currentTime, true);
    }

    if (isPlaying) return;

    manualHitTime = performance.now();
    if (manualRafId) cancelAnimationFrame(manualRafId);

    function manualStep(ts) {
      const elapsed = (ts - manualHitTime) / 1000;
      const dur = 0.46;
      if (elapsed >= dur) {
        setArmsPose(0, 0);
        setSnarePose(0, 0);
        monkeyBody.setAttribute('transform', 'translate(0, 0)');
        monkeyHead.setAttribute('transform', 'rotate(0 250 205)');
        eyelids.setAttribute('opacity', '0');
        applyImpactEffects(1, true);
        applySnareEffects(1, true, hitHand);
        manualRafId = null;
        return;
      }
      const phase = elapsed / dur;
      if (animMode === 'snare') {
        const strike = phase < 0.16 ? 1.0 : Math.max(0, 1 - (phase - 0.16) / 0.45);
        setSnarePose(hitHand === 0 ? strike : 0, hitHand === 1 ? strike : 0);
        applySnareEffects(phase, true, hitHand);
      } else {
        const clash = phase < 0.25 ? 1.0 : 1.0 - ((phase - 0.25) / 0.75);
        const wobble = Math.sin(phase * 45) * Math.exp(-phase * 5) * 6.5;
        setArmsPose(clash, wobble);
        applyImpactEffects(phase, true);
      }

      const bounceY = Math.exp(-phase * 7) * 9;
      monkeyBody.setAttribute('transform', `translate(0, ${bounceY.toFixed(2)})`);
      monkeyHead.setAttribute('transform', `rotate(${(Math.exp(-phase * 7) * 4.5).toFixed(2)} 250 205)`);
      eyelids.setAttribute('opacity', phase < 0.14 ? '1' : '0');

      manualRafId = requestAnimationFrame(manualStep);
    }

    manualRafId = requestAnimationFrame(manualStep);
  }

  function triggerTestSound() {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const prevClick = clickEnabled;
    const prevInst = instEnabled;
    clickEnabled = true;
    instEnabled = true;
    scheduleClick(now, true, 0);
    scheduleInstrument(now + 0.04, true);
    clickEnabled = prevClick;
    instEnabled = prevInst;

    testSoundBtn.classList.add('flash');
    setTimeout(() => testSoundBtn.classList.remove('flash'), 180);
  }

  // =========================================================================
  // 6. TRANSPORT & UI CONTROLS
  // =========================================================================
  function startMetronome() {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    if (manualRafId) {
      cancelAnimationFrame(manualRafId);
      manualRafId = null;
    }
    isPlaying = true;
    beatQueue = [];
    currentBeatInfo = null;
    lastDrawnBeat = null;
    nextBeatIndex = 0;
    nextNoteTime = ctx.currentTime + 0.05;

    startStopLabel.textContent = t('stop');
    playIcon.classList.add('hidden');
    stopIcon.classList.remove('hidden');
    startStopBtn.classList.add('playing');

    scheduler();
    schedulerTimer = setInterval(scheduler, LOOKAHEAD_MS);
    rafId = requestAnimationFrame(animate);
  }

  function stopMetronome() {
    isPlaying = false;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    beatQueue = [];
    currentBeatInfo = null;
    lastDrawnBeat = null;

    startStopLabel.textContent = t('start');
    playIcon.classList.remove('hidden');
    stopIcon.classList.add('hidden');
    startStopBtn.classList.remove('playing');

    beatDotsContainer.querySelectorAll('.beat-dot').forEach((d) => d.classList.remove('active', 'accent'));
    setArmsPose(0, 0);
    setSnarePose(0, 0);
    monkeyBody.setAttribute('transform', 'translate(0, 0)');
    monkeyHead.setAttribute('transform', 'rotate(0 250 205)');
    eyelids.setAttribute('opacity', '0');
    applyImpactEffects(1, false);
    applySnareEffects(1, false, 0);
    leftPupil.setAttribute('cx', '232');
    leftPupil.setAttribute('cy', '147');
    rightPupil.setAttribute('cx', '278');
    rightPupil.setAttribute('cy', '148');
  }

  function setBpm(newBpm) {
    const clamped = window.AppStorage.clampBpm(newBpm);
    bpm = clamped;
    bpmSlider.value = String(clamped);
    bpmInput.value = String(clamped);
    readoutBpm.textContent = String(clamped);
    saveState();
  }

  function renderBeatDots() {
    beatDotsContainer.innerHTML = '';
    for (let i = 0; i < beatsPerBar; i++) {
      const dot = document.createElement('div');
      dot.className = 'beat-dot';
      dot.setAttribute('aria-label', `Beat ${i + 1}`);
      beatDotsContainer.appendChild(dot);
    }
  }

  function applyAnimModeUI() {
    const isSnare = animMode === 'snare';
    const isNumbers = animMode === 'numbers';
    const isMetronome = animMode === 'metronome';
    const isMonkey = !isNumbers && !isMetronome;

    monkeyBody.classList.toggle('hidden', !isMonkey);
    cymbalsModeGroup.classList.toggle('hidden', animMode !== 'cymbals');
    snareModeGroup.classList.toggle('hidden', !isSnare);
    numbersModeGroup.classList.toggle('hidden', !isNumbers);
    metronomeModeGroup.classList.toggle('hidden', !isMetronome);

    applyImpactEffects(1, false);
    applySnareEffects(1, false, 0);
    setArmsPose(0, 0);
    setSnarePose(0, 0);
    numberBadge.setAttribute('transform', 'translate(250, 210) scale(1)');
    metronomePendulum.setAttribute('transform', 'rotate(0 250 286)');
    metronomeBody.setAttribute('transform', 'translate(0, 0)');

    if (isNumbers) {
      tapHint.innerHTML = t('hintNumbers');
    } else if (isMetronome) {
      tapHint.innerHTML = t('hintMetronome');
    } else if (isSnare) {
      tapHint.innerHTML = t('hintSnare');
    } else {
      tapHint.innerHTML = t('hintCymbals');
    }

    const label = isSnare ? t('snareLabel') : t('cymbalLabel');
    toggleInstBtn.innerHTML = `<span class="dot"></span>${label}: ${instEnabled ? t('on') : t('off')}`;
  }

  // Language toggle wired after DOM refs are initialized below

  // Wire Event Listeners
  chimpStage.addEventListener('click', triggerManualHit);
  startStopBtn.addEventListener('click', () => (isPlaying ? stopMetronome() : startMetronome()));
  testSoundBtn.addEventListener('click', triggerTestSound);

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (isPlaying) stopMetronome();
      else startMetronome();
    } else if (e.key === 'c' || e.key === 'C') {
      triggerManualHit();
    }
  });

  bpmSlider.addEventListener('input', (e) => setBpm(e.target.value));
  bpmInput.addEventListener('change', (e) => setBpm(e.target.value));
  bpmMinus.addEventListener('click', () => setBpm(bpm - 1));
  bpmPlus.addEventListener('click', () => setBpm(bpm + 1));

  tapBtn.addEventListener('click', () => {
    ensureAudioContext();
    const now = performance.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes = [];
    tapTimes.push(now);
    if (tapTimes.length > 5) tapTimes.shift();

    if (tapTimes.length >= 2) {
      let totalDiff = 0;
      for (let i = 1; i < tapTimes.length; i++) totalDiff += tapTimes[i] - tapTimes[i - 1];
      setBpm(60000 / (totalDiff / (tapTimes.length - 1)));
    }

    tapBtn.classList.add('flash');
    setTimeout(() => tapBtn.classList.remove('flash'), 120);
  });

  timeSigSelect.addEventListener('change', (e) => {
    beatsPerBar = parseInt(e.target.value, 10);
    nextBeatIndex = 0;
    renderBeatDots();
    saveState();
  });

  volumeSlider.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    masterVolume = val / 100;
    volumePct.textContent = `${val}%`;
    if (val > 0 && isMuted) {
      isMuted = false;
      muteBtn.setAttribute('aria-pressed', 'false');
      muteBtn.classList.remove('muted');
      muteBtn.innerHTML = `<span class="dot"></span>Mute`;
    }
    applyMasterVolume();
    saveState();
  });

  muteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    muteBtn.setAttribute('aria-pressed', String(isMuted));
    muteBtn.classList.toggle('muted', isMuted);
    muteBtn.innerHTML = `<span class="dot"></span>${isMuted ? 'Muted' : 'Mute'}`;
    applyMasterVolume();
    saveState();
  });

  animSelect.addEventListener('change', (e) => {
    animMode = e.target.value;
    applyAnimModeUI();
    saveState();
  });

  function stepAnimMode(delta) {
    const options = Array.from(animSelect.options);
    if (!options.length) return;
    const idx = options.findIndex((o) => o.value === animMode);
    const nextIdx = (idx + delta + options.length) % options.length;
    animMode = options[nextIdx].value;
    animSelect.value = animMode;
    applyAnimModeUI();
    saveState();
  }

  prevAnimBtn.addEventListener('click', () => stepAnimMode(-1));
  nextAnimBtn.addEventListener('click', () => stepAnimMode(1));

  clickSoundSelect.addEventListener('change', (e) => {
    clickSound = e.target.value;
    saveState();
  });

  hitModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      hitMode = btn.dataset.mode;
      hitModeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      saveState();
    });
  });

  toggleClickBtn.addEventListener('click', () => {
    clickEnabled = !clickEnabled;
    toggleClickBtn.setAttribute('aria-pressed', String(clickEnabled));
    toggleClickBtn.classList.toggle('click-on', clickEnabled);
    toggleClickBtn.innerHTML = `<span class="dot"></span>Click: ${clickEnabled ? 'ON' : 'OFF'}`;
    saveState();
  });

  toggleInstBtn.addEventListener('click', () => {
    instEnabled = !instEnabled;
    toggleInstBtn.setAttribute('aria-pressed', String(instEnabled));
    toggleInstBtn.classList.toggle('inst-on', instEnabled);
    const label = animMode === 'snare' ? 'Snare' : 'Cymbal';
    toggleInstBtn.innerHTML = `<span class="dot"></span>${label}: ${instEnabled ? 'ON' : 'OFF'}`;
    saveState();
  });

  toggleSyncBtn.addEventListener('click', () => {
    const isHidden = syncReadout.classList.toggle('hidden');
    toggleSyncBtn.setAttribute('aria-pressed', String(!isHidden));
  });

  const langBtn = document.getElementById('langBtn');
  const flagEn = document.getElementById('flagEn');
  const flagEs = document.getElementById('flagEs');

  if (langBtn) {
    langBtn.addEventListener('click', () => {
      applyLanguage(currentLang === 'en' ? 'es' : 'en');
      saveState();
    });
  }

  const { TRANSLATIONS, detectLanguage, translate } = window.AppI18n;
  let currentLang = detectLanguage();

  function t(key) {
    return translate(currentLang, key);
  }

  function applyLanguage(lang) {
    currentLang = TRANSLATIONS[lang] ? lang : 'en';
    document.documentElement.lang = currentLang;
    if (flagEn) flagEn.classList.toggle('hidden', currentLang !== 'en');
    if (flagEs) flagEs.classList.toggle('hidden', currentLang !== 'es');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    if (startStopLabel) startStopLabel.textContent = isPlaying ? t('stop') : t('start');
    if (muteBtn) muteBtn.innerHTML = `<span class="dot"></span>${isMuted ? t('muted') : t('mute')}`;
    if (toggleClickBtn) {
      toggleClickBtn.innerHTML = `<span class="dot"></span>${t('clickLabel')}: ${clickEnabled ? t('on') : t('off')}`;
    }
    applyAnimModeUI();
    updateAudioStatusUI();
  }

  function saveState() {
    window.AppStorage.saveState(window.localStorage, {
      bpm,
      beatsPerBar,
      hitMode,
      clickEnabled,
      instEnabled,
      isMuted,
      masterVolume,
      clickSound,
      animMode,
      lang: currentLang,
    });
  }

  function loadState() {
    const saved = window.AppStorage.loadState(window.localStorage);
    if (!saved) return;

      if (typeof saved.bpm === 'number' && !Number.isNaN(saved.bpm)) {
        setBpm(saved.bpm);
      }
      if (typeof saved.beatsPerBar === 'number' && timeSigSelect.querySelector(`option[value="${saved.beatsPerBar}"]`)) {
        beatsPerBar = saved.beatsPerBar;
        timeSigSelect.value = String(beatsPerBar);
      }
      if (['every', 'half', 'downbeat', 'backbeat', 'quavers', 'triplets', 'semiquavers'].includes(saved.hitMode)) {
        hitMode = saved.hitMode;
        hitModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === hitMode));
      }
      if (typeof saved.clickEnabled === 'boolean') {
        clickEnabled = saved.clickEnabled;
        toggleClickBtn.setAttribute('aria-pressed', String(clickEnabled));
        toggleClickBtn.classList.toggle('click-on', clickEnabled);
        toggleClickBtn.innerHTML = `<span class="dot"></span>Click: ${clickEnabled ? 'ON' : 'OFF'}`;
      }
      if (typeof saved.instEnabled === 'boolean') {
        instEnabled = saved.instEnabled;
        toggleInstBtn.setAttribute('aria-pressed', String(instEnabled));
        toggleInstBtn.classList.toggle('inst-on', instEnabled);
      }
      if (typeof saved.masterVolume === 'number' && saved.masterVolume >= 0 && saved.masterVolume <= 1) {
        masterVolume = saved.masterVolume;
        const pct = Math.round(masterVolume * 100);
        volumeSlider.value = String(pct);
        volumePct.textContent = `${pct}%`;
      }
      if (typeof saved.isMuted === 'boolean') {
        isMuted = saved.isMuted;
        muteBtn.setAttribute('aria-pressed', String(isMuted));
        muteBtn.classList.toggle('muted', isMuted);
        muteBtn.innerHTML = `<span class="dot"></span>${isMuted ? 'Muted' : 'Mute'}`;
      }
      if (typeof saved.clickSound === 'string' && clickSoundSelect.querySelector(`option[value="${saved.clickSound}"]`)) {
        clickSound = saved.clickSound;
        clickSoundSelect.value = clickSound;
      }
      if (typeof saved.animMode === 'string' && animSelect.querySelector(`option[value="${saved.animMode}"]`)) {
        animMode = saved.animMode;
        animSelect.value = animMode;
      }
      if (typeof saved.lang === 'string' && TRANSLATIONS[saved.lang]) {
        currentLang = saved.lang;
      }
  }

  // Initialize UI
  loadState();
  renderBeatDots();
  applyLanguage(currentLang);
});
