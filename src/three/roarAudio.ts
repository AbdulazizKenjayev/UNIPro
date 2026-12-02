import type { SequencePhase, SequenceState } from './uniproBlueprint';

export interface AmbientAudioParams {
  humFreqHz: number;
  harmonicFreqHz: number;
  filterCutoffHz: number;
  lfoRateHz: number;
  humGain: number;
}

export interface SequenceChirpProfile {
  freqsHz: readonly number[];
  stepDurationSec: number;
  peakGain: number;
}

const PHASE_CHIRPS: Record<SequencePhase, SequenceChirpProfile> = {
  opening: { freqsHz: [440, 660], stepDurationSec: 0.065, peakGain: 0.045 },
  hero: { freqsHz: [520, 780], stepDurationSec: 0.06, peakGain: 0.05 },
  formation: { freqsHz: [580, 870], stepDurationSec: 0.06, peakGain: 0.05 },
  education: { freqsHz: [660, 990], stepDurationSec: 0.055, peakGain: 0.058 },
  technology: { freqsHz: [880, 1320, 1760], stepDurationSec: 0.045, peakGain: 0.065 },
  consulting: { freqsHz: [740, 1110, 1480], stepDurationSec: 0.05, peakGain: 0.06 },
  final: { freqsHz: [880, 1320, 1980], stepDurationSec: 0.065, peakGain: 0.07 },
};

/**
 * Pure mapping from lion animation state to subtle low-frequency data-processing hum parameters.
 */
export function computeAmbientAudioParams(
  state: SequenceState,
  paused: boolean,
  enabled: boolean,
): AmbientAudioParams {
  if (paused || !enabled) {
    return {
      humFreqHz: 48,
      harmonicFreqHz: 96,
      filterCutoffHz: 150,
      lfoRateHz: 2.0,
      humGain: 0,
    };
  }

  const activity = Math.max(
    state.lion.strideActive,
    state.lion.pounceArc * 0.85,
    state.lion.upwardLeap,
    state.disassembly,
  );
  const morphEnergy = Math.max(state.lion.circuitMorph * (1 - state.logoLock * 0.5), state.traceBuild * 0.7);

  // Deep sub-bass range (46 Hz dark void -> 68 Hz peak stride/leap/circuit synthesis)
  const humFreqHz = 46 + activity * 14 + state.lion.roarIntensity * 8 + morphEnergy * 6;
  const harmonicFreqHz = humFreqHz * 2.0 + 0.6;
  const filterCutoffHz = 155 + activity * 165 + morphEnergy * 120 + state.lion.roarIntensity * 90;
  const lfoRateHz = 1.8 + state.lion.strideActive * 3.8 + state.disassembly * 2.2;

  // Whisper-quiet in dark hero eyes-only state, subtly swelling with movement & circuit construction
  const baseLevel = 0.016 + state.lion.bodyReveal * 0.024 + state.logoLock * 0.014;
  const humGain = Math.min(0.085, baseLevel + activity * 0.032 + morphEnergy * 0.018);

  return {
    humFreqHz,
    harmonicFreqHz,
    filterCutoffHz,
    lfoRateHz,
    humGain,
  };
}

export function getSequenceChirpProfile(phase: SequencePhase): SequenceChirpProfile {
  return PHASE_CHIRPS[phase] ?? PHASE_CHIRPS.hero;
}

/**
 * Procedural Web Audio API Engine (zero external audio files):
 * - Reactive low-frequency data-processing hum modulated by lion motion
 * - High-tech digital chirps on sequence phase changes
 * - Synthesized Lion Roar climax
 * Respects browser autoplay rules by unlocking cleanly on user gesture.
 */
export interface RoarAudioController {
  unlock: () => void;
  updateAmbient: (state: SequenceState, paused: boolean) => void;
  triggerSequenceChirp: (phase: SequencePhase) => void;
  triggerRoar: () => void;
  triggerShockwave: () => void;
  setEnabled: (enabled: boolean) => void;
  isEnabled: () => boolean;
  dispose: () => void;
}

export function createRoarAudio(): RoarAudioController {
  let ctx: AudioContext | null = null;
  let masterOut: GainNode | null = null;
  let humSubOsc: OscillatorNode | null = null;
  let humTechOsc: OscillatorNode | null = null;
  let humLfoOsc: OscillatorNode | null = null;
  let humLfoDepth: GainNode | null = null;
  let humFilter: BiquadFilterNode | null = null;
  let humGainNode: GainNode | null = null;
  let humStarted = false;

  let enabled = true;
  let lastRoarTriggerMs = 0;
  let lastChirpTriggerMs = 0;
  let disposed = false;

  function initHumGraph(audio: AudioContext): void {
    if (humStarted || disposed) return;

    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, audio.currentTime);
    compressor.knee.setValueAtTime(18, audio.currentTime);
    compressor.ratio.setValueAtTime(4, audio.currentTime);
    compressor.attack.setValueAtTime(0.005, audio.currentTime);
    compressor.release.setValueAtTime(0.18, audio.currentTime);

    masterOut = audio.createGain();
    masterOut.gain.setValueAtTime(1.0, audio.currentTime);
    masterOut.connect(compressor);
    compressor.connect(audio.destination);

    humFilter = audio.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(175, audio.currentTime);
    humFilter.Q.setValueAtTime(2.2, audio.currentTime);

    humGainNode = audio.createGain();
    humGainNode.gain.setValueAtTime(0.0001, audio.currentTime);

    humSubOsc = audio.createOscillator();
    humSubOsc.type = 'sine';
    humSubOsc.frequency.setValueAtTime(48, audio.currentTime);

    humTechOsc = audio.createOscillator();
    humTechOsc.type = 'triangle';
    humTechOsc.frequency.setValueAtTime(96.6, audio.currentTime);

    const techMix = audio.createGain();
    techMix.gain.setValueAtTime(0.32, audio.currentTime);

    humLfoOsc = audio.createOscillator();
    humLfoOsc.type = 'sine';
    humLfoOsc.frequency.setValueAtTime(2.2, audio.currentTime);

    humLfoDepth = audio.createGain();
    humLfoDepth.gain.setValueAtTime(42, audio.currentTime);

    humLfoOsc.connect(humLfoDepth);
    humLfoDepth.connect(humFilter.frequency);

    humSubOsc.connect(humFilter);
    humTechOsc.connect(techMix);
    techMix.connect(humFilter);
    humFilter.connect(humGainNode);
    humGainNode.connect(masterOut);

    humSubOsc.start(audio.currentTime);
    humTechOsc.start(audio.currentTime);
    humLfoOsc.start(audio.currentTime);
    humStarted = true;
  }

  function ensureContext(): AudioContext | null {
    if (disposed || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (ctx.state === 'running' && !humStarted) {
      initHumGraph(ctx);
    }
    return ctx;
  }

  function updateAmbient(state: SequenceState, paused: boolean): void {
    if (disposed || !ctx || ctx.state !== 'running') return;
    if (!humStarted) initHumGraph(ctx);
    if (!humSubOsc || !humTechOsc || !humLfoOsc || !humFilter || !humGainNode) return;

    const params = computeAmbientAudioParams(state, paused, enabled);
    const now = ctx.currentTime;
    const tau = 0.09;

    humSubOsc.frequency.setTargetAtTime(params.humFreqHz, now, tau);
    humTechOsc.frequency.setTargetAtTime(params.harmonicFreqHz, now, tau);
    humFilter.frequency.setTargetAtTime(params.filterCutoffHz, now, tau);
    humLfoOsc.frequency.setTargetAtTime(params.lfoRateHz, now, tau);
    humGainNode.gain.setTargetAtTime(Math.max(0.0001, params.humGain), now, tau);
  }

  function triggerSequenceChirp(phase: SequencePhase): void {
    if (!enabled || disposed) return;
    const nowMs = performance.now();
    if (nowMs - lastChirpTriggerMs < 180) return;

    const audio = ensureContext();
    if (!audio || audio.state !== 'running') return;
    if (!humStarted) initHumGraph(audio);
    lastChirpTriggerMs = nowMs;

    const profile = getSequenceChirpProfile(phase);
    const t0 = audio.currentTime;
    const dest = masterOut ?? audio.destination;

    const bandpass = audio.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1600, t0);
    bandpass.Q.setValueAtTime(1.6, t0);
    bandpass.connect(dest);

    profile.freqsHz.forEach((freq, idx) => {
      const stepStart = t0 + idx * profile.stepDurationSec;
      const stepEnd = stepStart + profile.stepDurationSec * 1.35;

      const osc = audio.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.92, stepStart);
      osc.frequency.exponentialRampToValueAtTime(freq, stepStart + 0.018);

      const env = audio.createGain();
      env.gain.setValueAtTime(0.0001, stepStart);
      env.gain.exponentialRampToValueAtTime(profile.peakGain, stepStart + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, stepEnd);

      osc.connect(env);
      env.connect(bandpass);

      osc.start(stepStart);
      osc.stop(stepEnd + 0.02);
    });
  }

  function triggerRoar(): void {
    if (!enabled || disposed) return;
    const nowMs = performance.now();
    if (nowMs - lastRoarTriggerMs < 2400) return;

    const audio = ensureContext();
    if (!audio || audio.state !== 'running') return;
    if (!humStarted) initHumGraph(audio);
    lastRoarTriggerMs = nowMs;

    const t0 = audio.currentTime;
    const duration = 1.85;
    const dest = masterOut ?? audio.destination;

    const master = audio.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(0.38, t0 + 0.14);
    master.gain.setValueAtTime(0.36, t0 + 0.68);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    master.connect(dest);

    // Sub-bass chest resonance
    const subOsc = audio.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(118, t0);
    subOsc.frequency.exponentialRampToValueAtTime(74, t0 + 0.45);
    subOsc.frequency.exponentialRampToValueAtTime(42, t0 + duration);

    const subGain = audio.createGain();
    subGain.gain.setValueAtTime(0.55, t0);
    subOsc.connect(subGain);
    subGain.connect(master);

    // Vocal-chord sawtooth growl with formant bandpass sweep
    const growlOsc = audio.createOscillator();
    growlOsc.type = 'sawtooth';
    growlOsc.frequency.setValueAtTime(148, t0);
    growlOsc.frequency.exponentialRampToValueAtTime(92, t0 + 0.55);
    growlOsc.frequency.exponentialRampToValueAtTime(54, t0 + duration);

    const lfo = audio.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, t0);
    const lfoGain = audio.createGain();
    lfoGain.gain.setValueAtTime(14, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(growlOsc.frequency);

    const formantFilter = audio.createBiquadFilter();
    formantFilter.type = 'lowpass';
    formantFilter.Q.setValueAtTime(2.6, t0);
    formantFilter.frequency.setValueAtTime(680, t0);
    formantFilter.frequency.linearRampToValueAtTime(1050, t0 + 0.35);
    formantFilter.frequency.exponentialRampToValueAtTime(220, t0 + duration);

    growlOsc.connect(formantFilter);
    formantFilter.connect(master);

    // Breathy snarl noise layer
    const bufferSize = Math.floor(audio.sampleRate * duration);
    const noiseBuffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = audio.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const noiseFilter = audio.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.Q.setValueAtTime(1.4, t0);
    noiseFilter.frequency.setValueAtTime(840, t0);
    noiseFilter.frequency.exponentialRampToValueAtTime(260, t0 + duration);

    const noiseGain = audio.createGain();
    noiseGain.gain.setValueAtTime(0.42, t0);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);

    subOsc.start(t0);
    growlOsc.start(t0);
    lfo.start(t0);
    noiseSrc.start(t0);

    subOsc.stop(t0 + duration + 0.05);
    growlOsc.stop(t0 + duration + 0.05);
    lfo.stop(t0 + duration + 0.05);
    noiseSrc.stop(t0 + duration + 0.05);
  }

  function triggerShockwave(): void {
    if (!enabled || disposed) return;
    const audio = ensureContext();
    if (!audio || audio.state !== 'running') return;
    if (!humStarted) initHumGraph(audio);

    const t0 = audio.currentTime;
    const dest = masterOut ?? audio.destination;

    const sub = audio.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t0);
    sub.frequency.exponentialRampToValueAtTime(42, t0 + 0.42);

    const subGain = audio.createGain();
    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.48);

    sub.connect(subGain);
    subGain.connect(dest);
    sub.start(t0);
    sub.stop(t0 + 0.5);

    const ping = audio.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(980, t0);
    ping.frequency.exponentialRampToValueAtTime(420, t0 + 0.36);

    const pingGain = audio.createGain();
    pingGain.gain.setValueAtTime(0.001, t0);
    pingGain.gain.exponentialRampToValueAtTime(0.065, t0 + 0.01);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);

    ping.connect(pingGain);
    pingGain.connect(dest);
    ping.start(t0);
    ping.stop(t0 + 0.4);
  }

  return {
    unlock: () => {
      if (enabled) ensureContext();
    },
    updateAmbient,
    triggerSequenceChirp,
    triggerRoar,
    triggerShockwave,
    setEnabled: (next: boolean) => {
      enabled = next;
      if (enabled) {
        ensureContext();
      } else if (ctx && humGainNode) {
        humGainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      }
    },
    isEnabled: () => enabled,
    dispose: () => {
      disposed = true;
      try {
        humSubOsc?.stop();
        humTechOsc?.stop();
        humLfoOsc?.stop();
      } catch {
        // Ignore already-stopped oscillators
      }
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
      humStarted = false;
    },
  };
}

