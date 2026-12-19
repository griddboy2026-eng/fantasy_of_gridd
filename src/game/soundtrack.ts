// Continuous Dark-Fantasy Procedural Soundtrack for "Fantasy Of Gridd: The Last Dream"
// Inspired by Hide (CS01 Slowed), A Walk Along the Gates, A Warning Before Reading,
// Elmshore (Pillars of Eternity), Friendship Bracelet, Rich House (Neverwinter Nights),
// Mysteries of an Ancient Church, Silent Halls, El Bosque de los Sueños, Devil's Night,
// Lost in Broceliande, Outward and Inward, Tortoise I, and The Beyond.
//
// Runs continuously at 80% (0.80) nominal music bus gain during normal gameplay,
// and smoothly ducks down (~0.22) during dialogue, cutscenes, and spoken voice lines.

export type MusicContext = 'woods' | 'village' | 'dungeon' | 'cosmic' | 'boss';

interface MusicMovement {
  id: string;
  title: string;
  contexts: MusicContext[];
  tempoSec: number; // seconds per harmonic step
  rootHz: number;
  chords: number[][]; // semitone offsets from root
  melody: (number | null)[]; // semitone offsets for sparse pluck/flute/bell voice
  padStyle: 'cs_analog' | 'choir' | 'strings' | 'organ';
  leadStyle: 'harp' | 'flute' | 'bell' | 'lute';
  filterCutoff: number;
  padLevel: number;
  leadLevel: number;
  bassLevel: number;
}

const SEMITONE = Math.pow(2, 1 / 12);
const noteFreq = (root: number, semi: number): number => root * Math.pow(SEMITONE, semi);

const MOVEMENTS: MusicMovement[] = [
  {
    id: 'veil_cs01',
    title: 'Veil of the Sleeping Synth',
    contexts: ['woods', 'cosmic'],
    tempoSec: 4.4,
    rootHz: 73.42, // D2
    chords: [
      [0, 7, 12, 15, 19], // Dm
      [-2, 5, 10, 14, 17], // C/Bb lush nostalgic shift
      [-4, 3, 10, 14, 19], // Bbmaj7
      [-5, 2, 7, 14, 17], // Am7
    ],
    melody: [24, null, 27, 26, 22, null, 19, 24],
    padStyle: 'cs_analog',
    leadStyle: 'bell',
    filterCutoff: 640,
    padLevel: 0.22,
    leadLevel: 0.09,
    bassLevel: 0.2,
  },
  {
    id: 'pale_gates',
    title: 'Walk Along the Pale Gates',
    contexts: ['woods', 'dungeon'],
    tempoSec: 3.8,
    rootHz: 65.41, // C2
    chords: [
      [0, 7, 12, 15, 22],
      [-4, 3, 12, 15, 19],
      [-5, 2, 7, 14, 19],
      [-7, 0, 7, 12, 15],
    ],
    melody: [19, 22, 24, null, 27, 24, 22, 19],
    padStyle: 'strings',
    leadStyle: 'harp',
    filterCutoff: 760,
    padLevel: 0.2,
    leadLevel: 0.12,
    bassLevel: 0.19,
  },
  {
    id: 'elmshore_mist',
    title: 'Elmshore Mist',
    contexts: ['woods', 'village'],
    tempoSec: 3.4,
    rootHz: 82.41, // E2 (Dorian)
    chords: [
      [0, 7, 12, 15, 21], // Em6
      [2, 9, 14, 17, 21], // F#m/D
      [-2, 5, 12, 14, 19], // Dsus
      [0, 7, 12, 15, 19], // Em
    ],
    melody: [24, 26, 27, 24, 21, 19, 24, null],
    padStyle: 'strings',
    leadStyle: 'harp',
    filterCutoff: 880,
    padLevel: 0.18,
    leadLevel: 0.14,
    bassLevel: 0.16,
  },
  {
    id: 'hearth_hollowbrook',
    title: 'Hearth of Hollowbrook',
    contexts: ['village'],
    tempoSec: 3.0,
    rootHz: 98.0, // G2
    chords: [
      [0, 7, 12, 15, 19],
      [-2, 5, 10, 14, 17],
      [-5, 2, 7, 12, 15],
      [-7, 0, 7, 12, 14],
    ],
    melody: [19, 22, 24, 26, 24, 22, 19, 17],
    padStyle: 'strings',
    leadStyle: 'lute',
    filterCutoff: 960,
    padLevel: 0.15,
    leadLevel: 0.15,
    bassLevel: 0.14,
  },
  {
    id: 'thread_of_memory',
    title: 'Thread of Memory',
    contexts: ['village', 'woods'],
    tempoSec: 3.6,
    rootHz: 87.31, // F2
    chords: [
      [0, 7, 12, 16, 19], // Fmaj
      [-3, 4, 12, 16, 19], // Dm7
      [-5, 2, 9, 14, 17], // Csus
      [-7, 0, 7, 12, 16], // Bb/F
    ],
    melody: [28, 24, 21, null, 24, 26, 24, 19],
    padStyle: 'cs_analog',
    leadStyle: 'lute',
    filterCutoff: 840,
    padLevel: 0.18,
    leadLevel: 0.13,
    bassLevel: 0.15,
  },
  {
    id: 'ancient_church',
    title: 'Nave of the Ancient Church',
    contexts: ['dungeon', 'cosmic'],
    tempoSec: 4.8,
    rootHz: 55.0, // A1
    chords: [
      [0, 7, 12, 15, 19],
      [-1, 7, 11, 15, 19],
      [-4, 3, 12, 15, 20],
      [-5, 2, 7, 12, 15],
    ],
    melody: [24, null, null, 27, 26, null, 24, null],
    padStyle: 'choir',
    leadStyle: 'bell',
    filterCutoff: 580,
    padLevel: 0.24,
    leadLevel: 0.1,
    bassLevel: 0.22,
  },
  {
    id: 'silent_halls',
    title: 'Halls Without Echo',
    contexts: ['dungeon'],
    tempoSec: 4.6,
    rootHz: 61.74, // B1
    chords: [
      [0, 7, 12, 15, 22],
      [-2, 5, 12, 14, 19],
      [-5, 2, 7, 11, 15],
      [0, 7, 12, 14, 19],
    ],
    melody: [26, null, 24, null, 19, 22, null, 19],
    padStyle: 'choir',
    leadStyle: 'flute',
    filterCutoff: 540,
    padLevel: 0.22,
    leadLevel: 0.1,
    bassLevel: 0.21,
  },
  {
    id: 'bosque_suenos',
    title: 'Forest of Forgotten Dreams',
    contexts: ['woods'],
    tempoSec: 3.5,
    rootHz: 73.42, // D2
    chords: [
      [0, 7, 12, 15, 22],
      [3, 10, 15, 19, 22],
      [-2, 5, 12, 14, 19],
      [-4, 3, 10, 14, 17],
    ],
    melody: [27, 26, 24, 22, 24, null, 19, 22],
    padStyle: 'cs_analog',
    leadStyle: 'flute',
    filterCutoff: 780,
    padLevel: 0.2,
    leadLevel: 0.12,
    bassLevel: 0.17,
  },
  {
    id: 'broceliande',
    title: 'Lost in the Deep Wood',
    contexts: ['woods', 'village'],
    tempoSec: 3.7,
    rootHz: 69.3, // C#2
    chords: [
      [0, 7, 12, 15, 19],
      [-2, 5, 10, 15, 19],
      [3, 10, 15, 19, 24],
      [-5, 2, 7, 14, 19],
    ],
    melody: [24, 27, 26, 24, 22, 19, null, 24],
    padStyle: 'strings',
    leadStyle: 'harp',
    filterCutoff: 740,
    padLevel: 0.19,
    leadLevel: 0.13,
    bassLevel: 0.17,
  },
  {
    id: 'warning_before',
    title: 'A Warning Before the Dream',
    contexts: ['dungeon', 'cosmic', 'boss'],
    tempoSec: 4.1,
    rootHz: 58.27, // Bb1
    chords: [
      [0, 7, 12, 13, 19], // Phrygian dread
      [-1, 6, 12, 15, 18],
      [-4, 3, 10, 13, 19],
      [0, 7, 11, 15, 19],
    ],
    melody: [25, 24, null, 19, 18, null, 24, 25],
    padStyle: 'organ',
    leadStyle: 'bell',
    filterCutoff: 620,
    padLevel: 0.23,
    leadLevel: 0.1,
    bassLevel: 0.23,
  },
  {
    id: 'outward_inward',
    title: 'Outward and Inward',
    contexts: ['cosmic'],
    tempoSec: 3.9,
    rootHz: 82.41, // E2
    chords: [
      [0, 7, 14, 19, 24],
      [-4, 3, 10, 17, 22],
      [-2, 5, 12, 19, 26],
      [-5, 2, 9, 16, 21],
    ],
    melody: [24, 26, 29, 26, 24, 21, 19, 24],
    padStyle: 'cs_analog',
    leadStyle: 'harp',
    filterCutoff: 820,
    padLevel: 0.22,
    leadLevel: 0.12,
    bassLevel: 0.18,
  },
  {
    id: 'tortoise_stone',
    title: 'Slow Turning of Stone',
    contexts: ['cosmic', 'dungeon'],
    tempoSec: 5.2,
    rootHz: 49.0, // G1
    chords: [
      [0, 7, 12, 19, 22],
      [-2, 5, 12, 17, 22],
      [-5, 2, 7, 14, 19],
      [0, 7, 12, 15, 19],
    ],
    melody: [24, null, null, 22, null, 19, null, 24],
    padStyle: 'cs_analog',
    leadStyle: 'bell',
    filterCutoff: 520,
    padLevel: 0.24,
    leadLevel: 0.08,
    bassLevel: 0.23,
  },
  {
    id: 'devils_night',
    title: 'Night of Ash and Ember',
    contexts: ['boss', 'dungeon'],
    tempoSec: 2.5,
    rootHz: 55.0, // A1
    chords: [
      [0, 7, 12, 15, 19],
      [1, 8, 13, 16, 20],
      [-2, 5, 12, 15, 19],
      [-1, 6, 11, 15, 18],
    ],
    melody: [24, 25, 24, 19, 22, 24, 18, 19],
    padStyle: 'organ',
    leadStyle: 'harp',
    filterCutoff: 920,
    padLevel: 0.24,
    leadLevel: 0.14,
    bassLevel: 0.26,
  },
  {
    id: 'the_beyond',
    title: 'The Eye Beyond',
    contexts: ['boss', 'cosmic'],
    tempoSec: 3.1,
    rootHz: 46.25, // F#1
    chords: [
      [0, 7, 12, 15, 22],
      [-2, 5, 11, 15, 20],
      [3, 10, 15, 18, 24],
      [-1, 6, 12, 15, 19],
    ],
    melody: [27, null, 24, 22, 25, null, 19, 24],
    padStyle: 'choir',
    leadStyle: 'bell',
    filterCutoff: 780,
    padLevel: 0.26,
    leadLevel: 0.12,
    bassLevel: 0.27,
  },
];

export const NORMAL_MUSIC_VOLUME = 0.8; // Strict 80% continuous music volume
export const DUCKED_MUSIC_VOLUME = 0.22; // Smoothly lowered during cutscenes/dialogue/voice lines

export class DarkFantasySoundtrack {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private wetSend: GainNode | null = null;
  private schedulerId: number | null = null;
  private running = false;
  private ducked = false;
  private muted = false;

  private context: MusicContext = 'woods';
  private activeMovement: MusicMovement = MOVEMENTS[0];
  private stepIndex = 0;
  private nextStepTime = 0;
  private movementElapsedSteps = 0;
  private movementStepBudget = 12;

  public start(ctx: AudioContext, destination: AudioNode, reverbNode: AudioNode | null): void {
    if (this.running) return;
    this.ctx = ctx;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.setValueAtTime(
      this.muted ? 0 : this.ducked ? DUCKED_MUSIC_VOLUME : NORMAL_MUSIC_VOLUME,
      ctx.currentTime,
    );
    this.musicBus.connect(destination);

    if (reverbNode) {
      this.wetSend = ctx.createGain();
      this.wetSend.gain.value = 0.58;
      this.musicBus.connect(this.wetSend);
      this.wetSend.connect(reverbNode);
    }

    this.activeMovement = this.pickMovementForContext(this.context, null);
    this.stepIndex = 0;
    this.movementElapsedSteps = 0;
    this.movementStepBudget = 12 + Math.floor(Math.random() * 5);
    this.nextStepTime = ctx.currentTime + 0.12;
    this.running = true;

    this.schedulerId = window.setInterval(() => this.scheduleAhead(), 320);
    this.scheduleAhead();
  }

  public setContext(next: MusicContext): void {
    if (this.context === next) return;
    this.context = next;
    // Rotate smoothly to a fitting movement on the next phrase boundary (or quickly for boss)
    if (!this.activeMovement.contexts.includes(next)) {
      this.activeMovement = this.pickMovementForContext(next, this.activeMovement.id);
      this.stepIndex = 0;
      this.movementElapsedSteps = 0;
      this.movementStepBudget = next === 'boss' ? 16 : 12 + Math.floor(Math.random() * 5);
      if (this.ctx && next === 'boss') {
        this.nextStepTime = Math.min(this.nextStepTime, this.ctx.currentTime + 0.35);
      }
    }
  }

  /**
   * Smoothly lowers music gain when dialogue, cutscene, or spoken voice acting is active,
   * and restores cleanly to 80% (0.80) once finished.
   */
  public setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    this.applyGainTarget(ducked ? 0.24 : 0.48);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGainTarget(0.06);
  }

  public getCurrentTrackTitle(): string {
    return this.activeMovement.title;
  }

  private applyGainTarget(timeConstant: number): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0.0001 : this.ducked ? DUCKED_MUSIC_VOLUME : NORMAL_MUSIC_VOLUME;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(target, now, timeConstant);
  }

  private pickMovementForContext(ctxKind: MusicContext, avoidId: string | null): MusicMovement {
    const candidates = MOVEMENTS.filter((m) => m.contexts.includes(ctxKind) && m.id !== avoidId);
    const pool = candidates.length > 0 ? candidates : MOVEMENTS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private scheduleAhead(): void {
    if (!this.running || !this.ctx || !this.musicBus) return;
    if (this.ctx.state !== 'running') return;
    const lookahead = 1.25;

    // Catch up cleanly if browser tab was backgrounded
    if (this.nextStepTime < this.ctx.currentTime - 0.5) {
      this.nextStepTime = this.ctx.currentTime + 0.1;
    }

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.triggerStep(this.nextStepTime);
      const stepDur = this.activeMovement.tempoSec;
      this.nextStepTime += stepDur;
      this.stepIndex += 1;
      this.movementElapsedSteps += 1;

      if (this.movementElapsedSteps >= this.movementStepBudget) {
        this.activeMovement = this.pickMovementForContext(this.context, this.activeMovement.id);
        this.stepIndex = 0;
        this.movementElapsedSteps = 0;
        this.movementStepBudget = 12 + Math.floor(Math.random() * 6);
      }
    }
  }

  private triggerStep(startTime: number): void {
    if (!this.ctx || !this.musicBus) return;
    const m = this.activeMovement;
    const dur = m.tempoSec;
    const chord = m.chords[this.stepIndex % m.chords.length];

    // 1. Deep Grounded Pedal / Sub-Cello Bass
    this.scheduleBassNote(startTime, noteFreq(m.rootHz, chord[0]), dur * 1.18, m.bassLevel);

    // 2. Lush Slow Pad / Cathedral Choir / Bowed Strings / Organ Swell
    const padDur = dur * 1.32;
    for (let i = 1; i < chord.length; i++) {
      const f = noteFreq(m.rootHz, chord[i]);
      this.schedulePadVoice(startTime + i * 0.04, f, padDur, m.padLevel / (chord.length - 1), m);
    }

    // 3. Sparse Medieval Harp / Lute / Flute / Bell Motif
    const melIdx = this.stepIndex % m.melody.length;
    const melSemi = m.melody[melIdx];
    if (melSemi !== null) {
      this.scheduleLeadNote(startTime + 0.14, noteFreq(m.rootHz, melSemi), dur * 0.82, m.leadLevel, m.leadStyle);
    }
    // Delicate half-bar arpeggio note for harp/lute tracks (Elmshore / Rich House / Broceliande feel)
    if ((m.leadStyle === 'harp' || m.leadStyle === 'lute') && chord.length >= 4) {
      const arpNote = chord[(this.stepIndex + 2) % chord.length] + 12;
      this.scheduleLeadNote(
        startTime + dur * 0.5,
        noteFreq(m.rootHz, arpNote),
        dur * 0.6,
        m.leadLevel * 0.72,
        m.leadStyle,
      );
    }
    // Subtle dark rhythmic pulse during Boss / Devil's Night tracks
    if (this.context === 'boss') {
      this.scheduleWarDrumPulse(startTime, dur);
    }
  }

  private scheduleBassNote(t: number, freq: number, dur: number, level: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const oscSub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(freq * 0.5, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(190, t);
    filter.frequency.linearRampToValueAtTime(280, t + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(150, t + dur);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(level * 0.52, t + Math.min(0.65, dur * 0.25));
    gain.gain.setValueAtTime(level * 0.46, t + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);

    osc.connect(filter);
    oscSub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);

    osc.start(t);
    oscSub.start(t);
    osc.stop(t + dur + 0.3);
    oscSub.stop(t + dur + 0.3);
  }

  private schedulePadVoice(
    t: number,
    freq: number,
    dur: number,
    level: number,
    m: MusicMovement,
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (m.padStyle === 'cs_analog') {
      oscA.type = 'sawtooth';
      oscB.type = 'sawtooth';
      oscA.detune.value = -9;
      oscB.detune.value = 10;
      filter.type = 'lowpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(m.filterCutoff * 0.55, t);
      filter.frequency.linearRampToValueAtTime(m.filterCutoff * 1.18, t + dur * 0.48);
      filter.frequency.linearRampToValueAtTime(m.filterCutoff * 0.48, t + dur);
    } else if (m.padStyle === 'choir') {
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.detune.value = -6;
      oscB.detune.value = 7;
      filter.type = 'bandpass';
      filter.Q.value = 2.4;
      filter.frequency.setValueAtTime(520, t);
      filter.frequency.linearRampToValueAtTime(740, t + dur * 0.55);
      filter.frequency.linearRampToValueAtTime(480, t + dur);
    } else if (m.padStyle === 'organ') {
      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      oscB.frequency.setValueAtTime(freq * 2, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(m.filterCutoff, t);
    } else {
      // Warm bowed strings
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.detune.value = -5;
      oscB.detune.value = 6;
      filter.type = 'lowpass';
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(m.filterCutoff * 0.65, t);
      filter.frequency.linearRampToValueAtTime(m.filterCutoff, t + dur * 0.5);
    }

    oscA.frequency.setValueAtTime(freq, t);
    if (m.padStyle !== 'organ') {
      oscB.frequency.setValueAtTime(freq, t);
    }

    const attack = Math.min(1.15, dur * 0.32);
    const release = Math.min(1.2, dur * 0.35);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(level, t + attack);
    gain.gain.setValueAtTime(level * 0.88, t + dur - release);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);

    oscA.start(t);
    oscB.start(t);
    oscA.stop(t + dur + 0.35);
    oscB.stop(t + dur + 0.35);
  }

  private scheduleLeadNote(
    t: number,
    freq: number,
    dur: number,
    level: number,
    style: MusicMovement['leadStyle'],
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (style === 'harp' || style === 'lute') {
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      overtone.frequency.setValueAtTime(freq * (style === 'lute' ? 2 : 3), t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'lute' ? 1900 : 2500, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + dur);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(level, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    } else if (style === 'bell') {
      osc.type = 'sine';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      overtone.frequency.setValueAtTime(freq * 2.756, t); // authentic tubular bell inharmonic partial
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(level * 0.9, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.45);
    } else {
      // Breathy medieval woodland flute
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.992, t);
      osc.frequency.linearRampToValueAtTime(freq, t + 0.14);
      overtone.frequency.setValueAtTime(freq * 2, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(level * 0.78, t + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.1);
    }

    const overGain = this.ctx.createGain();
    overGain.gain.value = style === 'bell' ? 0.34 : 0.18;

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);

    const stopAt = t + dur * 1.5;
    osc.start(t);
    overtone.start(t);
    osc.stop(stopAt);
    overtone.stop(stopAt);
  }

  private scheduleWarDrumPulse(t: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    // Two solemn low ceremonial timpani/taiko beats per bar during boss battles
    [0, dur * 0.5].forEach((offset, idx) => {
      if (!this.ctx || !this.musicBus) return;
      const bt = t + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 78 : 66, bt);
      osc.frequency.exponentialRampToValueAtTime(34, bt + 0.34);
      gain.gain.setValueAtTime(0.0001, bt);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.15, bt + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, bt + 0.42);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(bt);
      osc.stop(bt + 0.45);
    });
  }

  public dispose(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.running = false;
    this.ctx = null;
    this.musicBus = null;
    this.wetSend = null;
  }
}
