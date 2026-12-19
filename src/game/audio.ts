// Grounded Dark-Fantasy Procedural Audio Engine for "Fantasy Of Gridd: The Last Dream"
// Inspired by Skyrim, Elden Ring, The Witcher 3, Bloodborne, and Dark Souls III:
// - Heavy steel blade whooshes, inharmonic steel-on-steel clangs, deep bone/armor thuds
// - Resonant arcane chimes & dark-fantasy spell rumblings
// - Surface-aware footsteps (dirt, stone, wood, water), cloth rustle, eerie ambient wind
// - Formant-synthesized human/creature combat vocalizations (grunts, cries, breaths, roars)
// - Integrated continuous dark-fantasy soundtrack at 80% with smooth dialogue/cutscene ducking

import { DarkFantasySoundtrack, type MusicContext } from './soundtrack';
import type { WeaponCategory } from './types';

export type FootstepSurface = 'dirt' | 'stone' | 'wood' | 'water';

export type CombatVocalKind =
  | 'light_effort'
  | 'heavy_cry'
  | 'dodge_breath'
  | 'parry_kiai'
  | 'hurt'
  | 'victory'
  | 'enemy_growl'
  | 'enemy_death'
  | 'boss_roar';

export class GriddAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbReturn: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Eerie continuous ambient wind & cavern echo bed
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windLfo: OscillatorNode | null = null;

  // Deep subtle region tonal anchor
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  // Continuous 14-movement dark-fantasy score (80% normal, ducked on dialogue/cutscenes)
  private soundtrack = new DarkFantasySoundtrack();
  private muted = false;
  private unlocked = false;
  private currentRegion = 'whispering_woods';
  private bossActive = false;
  private dialogueDucked = false;
  private voiceDucked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Warm dark-fantasy master dynamics stage so heavy impacts & lush music never clip
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4.2;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.18;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.62;
      this.masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      // Shared Cathedral / Ancient Stone Reverb Impulse (procedural stereo tail)
      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this.buildCathedralImpulse(ctx, 2.35, 2.8);
      this.reverbReturn = ctx.createGain();
      this.reverbReturn.gain.value = 0.34;
      this.reverbNode.connect(this.reverbReturn);
      this.reverbReturn.connect(this.masterGain);

      // SFX Bus feeds dry master + subtle atmospheric reverb
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.92;
      this.sfxBus.connect(this.masterGain);
      const sfxWet = ctx.createGain();
      sfxWet.gain.value = 0.28;
      this.sfxBus.connect(sfxWet);
      sfxWet.connect(this.reverbNode);

      // Pre-generate 2.5s reusable pink-weighted noise buffer for zero-GC foley
      this.noiseBuffer = this.buildNoiseBuffer(ctx, 2.5);

      // Eerie Atmospheric Wind & Cave Draft Bed
      this.windSource = ctx.createBufferSource();
      this.windSource.buffer = this.noiseBuffer;
      this.windSource.loop = true;

      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 260;
      this.windFilter.Q.value = 1.85;

      this.windLfo = ctx.createOscillator();
      this.windLfo.type = 'sine';
      this.windLfo.frequency.value = 0.13;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 115;
      this.windLfo.connect(windLfoGain);
      windLfoGain.connect(this.windFilter.frequency);

      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.055;

      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windGain.connect(this.reverbNode);
      this.windSource.start();
      this.windLfo.start();

      // Subtle sub-harmonic room resonance (sits quietly underneath the soundtrack)
      this.droneGain = ctx.createGain();
      this.droneGain.gain.value = 0.032;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 180;

      this.droneOscA = ctx.createOscillator();
      this.droneOscA.type = 'sine';
      this.droneOscA.frequency.value = 65.41;

      this.droneOscB = ctx.createOscillator();
      this.droneOscB.type = 'triangle';
      this.droneOscB.frequency.value = 98.0;

      this.droneOscA.connect(droneFilter);
      this.droneOscB.connect(droneFilter);
      droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);
      this.droneOscA.start();
      this.droneOscB.start();

      // Start continuous Dark-Fantasy Music Score at 80% volume
      this.soundtrack.setMuted(this.muted);
      this.soundtrack.setContext(this.resolveMusicContext(this.currentRegion, this.bossActive));
      this.soundtrack.start(ctx, this.masterGain, this.reverbNode);
      this.applyDuckingState();

      this.unlocked = true;
    } catch {
      // Ignore if browser blocks audio before gesture
    }
  }

  private buildNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Warm pink-tinted noise (Paul Kellet filter) — avoids harsh digital hiss
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
      b6 = white * 0.115926;
    }
    return buf;
  }

  private buildCathedralImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const raw = (Math.random() * 2 - 1) * env;
        // Dark stone absorption (high frequencies decay faster than warm lows)
        lp = lp * 0.72 + raw * 0.28;
        data[i] = lp;
      }
    }
    return impulse;
  }

  private resolveMusicContext(region: string, boss: boolean): MusicContext {
    if (boss) return 'boss';
    if (region === 'hollowbrook_village' || region === 'dim_forgotten_village') return 'village';
    if (
      region === 'rootbound_catacombs' ||
      region === 'castle_hollow_kings' ||
      region === 'dim_endless_cathedral'
    ) {
      return 'dungeon';
    }
    if (
      region === 'astral_grasslands' ||
      region === 'forgotten_observatory' ||
      region === 'dim_upside_down' ||
      region === 'moons_kingdom' ||
      region === 'sunken_heaven' ||
      region === 'the_eye_beyond' ||
      region === 'ashen_horizon'
    ) {
      return 'cosmic';
    }
    return 'woods';
  }

  public setRegionTone(region: string, tense = false): void {
    this.currentRegion = region;
    this.bossActive = tense;
    const mCtx = this.resolveMusicContext(region, tense);
    this.soundtrack.setContext(mCtx);

    if (!this.ctx || !this.droneOscA || !this.droneOscB || !this.droneGain) return;
    const now = this.ctx.currentTime;
    const freqs: Record<string, [number, number]> = {
      whispering_woods: [65.41, 98.0],
      hermit_watchtower: [73.42, 110.0],
      hollowbrook_village: tense ? [58.27, 82.41] : [82.41, 123.47],
      rootbound_catacombs: [55.0, 77.78],
      mistveil_rivers: [61.74, 92.5],
      thornwatch_highlands: [73.42, 103.83],
      castle_hollow_kings: [49.0, 73.42],
      astral_grasslands: [87.31, 130.81],
      forgotten_observatory: [69.3, 103.83],
      dim_upside_down: [61.74, 87.31],
      dim_forgotten_village: [77.78, 116.54],
      dim_endless_cathedral: [46.25, 69.3],
      ashen_horizon: [55.0, 82.41],
      moons_kingdom: [98.0, 146.83],
      sunken_heaven: [65.41, 103.83],
      the_eye_beyond: [41.2, 61.74],
    };
    const [fA, fB] = freqs[region] ?? [65.41, 98.0];
    this.droneOscA.frequency.setTargetAtTime(fA, now, 0.5);
    this.droneOscB.frequency.setTargetAtTime(fB, now, 0.5);
    this.droneGain.gain.setTargetAtTime(tense ? 0.05 : 0.028, now, 0.4);

    // Shape ambient wind for caves vs open woodland vs village hearth
    if (this.windFilter && this.windGain) {
      const windFreq = mCtx === 'dungeon' ? 165 : mCtx === 'village' ? 210 : mCtx === 'cosmic' ? 420 : 280;
      const windVol = mCtx === 'village' ? 0.03 : mCtx === 'dungeon' ? 0.075 : 0.055;
      this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.6);
      this.windGain.gain.setTargetAtTime(windVol, now, 0.6);
    }
  }

  public setBossMusic(active: boolean): void {
    if (this.bossActive === active) return;
    this.bossActive = active;
    this.soundtrack.setContext(this.resolveMusicContext(this.currentRegion, active));
  }

  public setDialogueDucked(ducked: boolean): void {
    if (this.dialogueDucked === ducked) return;
    this.dialogueDucked = ducked;
    this.applyDuckingState();
  }

  public setVoiceDucked(ducked: boolean): void {
    if (this.voiceDucked === ducked) return;
    this.voiceDucked = ducked;
    this.applyDuckingState();
  }

  private applyDuckingState(): void {
    this.soundtrack.setDucked(this.dialogueDucked || this.voiceDucked);
  }

  public getCurrentTrackTitle(): string {
    return this.soundtrack.getCurrentTrackTitle();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.soundtrack.setMuted(mute);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.62, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Helper: play a shaped filtered noise burst (steel whoosh, cloth rustle, bone crunch, splash)
  private spawnNoiseBurst(
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    attack = 0.014,
  ): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * Math.max(0.1, this.noiseBuffer.duration - duration - 0.1);

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(attack, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);

    src.start(startTime, offset, duration + 0.04);
    src.stop(startTime + duration + 0.05);
  }

  // Helper: steel/iron inharmonic partial ring (authentic dark-fantasy metal resonance)
  private spawnMetalPartials(
    startTime: number,
    partials: [number, number, number][], // [freqHz, gain, decaySec]
    pitchSlide = 1.0,
  ): void {
    if (!this.ctx || !this.sfxBus) return;
    for (const [freq, amp, decay] of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      if (pitchSlide !== 1.0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * pitchSlide), startTime + decay);
      }
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(amp, startTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(startTime);
      osc.stop(startTime + decay + 0.03);
    }
  }

  // =========================================================================
  // GROUNDED DARK-FANTASY COMBAT FOLEY (NO ARCADE / BOXING SOUNDS)
  // =========================================================================

  public playWeaponSwing(
    category: WeaponCategory,
    comboStep: 1 | 2 | 3 = 1,
    isHeavy = false,
    isRiposte = false,
  ): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const stepPitch = comboStep === 2 ? 1.12 : comboStep === 3 ? 0.88 : 1.0;

    if (category === 'dagger') {
      // Razor-swift steel air hiss + subtle high edge whisper
      this.spawnNoiseBurst(now, isHeavy ? 0.19 : 0.12, 'bandpass', 2400 * stepPitch, 780, 2.2, isHeavy ? 0.38 : 0.28, 0.01);
      this.spawnMetalPartials(now, [[2650 * stepPitch, 0.045, 0.11], [4120, 0.025, 0.08]], 0.9);
    } else if (category === 'greatsword' || category === 'hammer') {
      // Massive heavy steel/iron air-rend + cavernous low air displacement
      const dur = isHeavy ? 0.42 : 0.3;
      this.spawnNoiseBurst(now, dur, 'bandpass', 580 * stepPitch, 140, 1.35, isHeavy ? 0.56 : 0.42, 0.055);
      this.spawnNoiseBurst(now + 0.03, dur * 0.78, 'lowpass', 320, 85, 0.8, isHeavy ? 0.44 : 0.3, 0.04);
      // Low heavy weapon momentum hum
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isHeavy ? 118 : 142, now + 0.03);
      osc.frequency.exponentialRampToValueAtTime(42, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(isHeavy ? 0.24 : 0.15, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + dur + 0.03);
      if (category === 'greatsword') {
        this.spawnMetalPartials(now + 0.02, [[920, 0.045, 0.22], [1640, 0.028, 0.18]], 0.86);
      }
    } else if (category === 'spear') {
      // Sharp focused piercing thrust whistle + leather grip snap
      this.spawnNoiseBurst(now, isHeavy ? 0.24 : 0.16, 'bandpass', 1750 * stepPitch, 480, 2.8, isHeavy ? 0.44 : 0.32, 0.015);
      this.spawnMetalPartials(now, [[1920 * stepPitch, 0.04, 0.14], [3180, 0.022, 0.1]], 0.88);
    } else if (category === 'staff' || category === 'ancient_relic') {
      // Sweeping wooden/arcane staff whoosh + ethereal harmonic ring
      this.spawnNoiseBurst(now, 0.26, 'bandpass', 980 * stepPitch, 320, 1.8, 0.32, 0.03);
      this.spawnMetalPartials(
        now,
        [
          [523.25 * stepPitch, 0.07, 0.36],
          [783.99 * stepPitch, 0.045, 0.32],
          [1174.66, 0.025, 0.26],
        ],
        1.03,
      );
    } else {
      // Balanced medieval longsword / moonlit blade steel arc
      const dur = isHeavy ? 0.31 : 0.21;
      this.spawnNoiseBurst(now, dur, 'bandpass', 1280 * stepPitch, 290, 1.75, isHeavy ? 0.48 : 0.34, 0.022);
      this.spawnMetalPartials(
        now + 0.01,
        [
          [1340 * stepPitch, isHeavy ? 0.06 : 0.04, 0.19],
          [2280 * stepPitch, 0.03, 0.15],
        ],
        0.84,
      );
    }

    if (isRiposte) {
      // Resonant golden blade ring on Parry Riposte!
      this.spawnMetalPartials(now, [[1174.66, 0.11, 0.45], [1760, 0.07, 0.38], [2637, 0.04, 0.3]], 1.02);
    }
  }

  public playSlash(moonlit: boolean): void {
    this.playWeaponSwing(moonlit ? 'staff' : 'sword', 1, false);
  }

  public playHeavyCleave(): void {
    this.playWeaponSwing('greatsword', 3, true);
  }

  /**
   * Deep grounded bone/armor impact & flesh thud (zero arcade square-wave snaps!)
   */
  public playHit(heavy = false, isCrit = false): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass chest/armor weight thud (Elden Ring / Dark Souls grounded impact)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(heavy || isCrit ? 98 : 122, now);
    subOsc.frequency.exponentialRampToValueAtTime(heavy ? 31 : 40, now + (heavy ? 0.22 : 0.14));
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(heavy || isCrit ? 0.44 : 0.3, now + 0.006);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.25 : 0.16));
    subOsc.connect(subGain);
    subGain.connect(this.sfxBus);
    subOsc.start(now);
    subOsc.stop(now + 0.28);

    // 2. Bone / leather / mail impact crunch (bandpassed dark noise)
    this.spawnNoiseBurst(
      now,
      heavy ? 0.18 : 0.11,
      'bandpass',
      heavy ? 480 : 680,
      140,
      1.2,
      heavy ? 0.42 : 0.28,
      0.004,
    );

    // 3. Subtle steel bite against armor plate
    this.spawnMetalPartials(
      now,
      [
        [heavy ? 760 : 1080, heavy ? 0.065 : 0.04, 0.13],
        [heavy ? 1490 : 2120, 0.032, 0.09],
      ],
      0.88,
    );

    // 4. Visceral critical resonance toll
    if (isCrit) {
      this.spawnMetalPartials(
        now + 0.015,
        [
          [587.33, 0.11, 0.48],
          [880.0, 0.075, 0.42],
          [1760.0, 0.04, 0.3],
        ],
        0.99,
      );
    }
  }

  public playParryClang(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Iconic ringing steel-on-steel deflection (inharmonic sword blade partials)
    this.spawnNoiseBurst(now, 0.09, 'highpass', 1800, 900, 1.5, 0.32, 0.003);
    this.spawnMetalPartials(
      now,
      [
        [890, 0.16, 0.52],
        [1425, 0.14, 0.48],
        [2310, 0.1, 0.38],
        [3690, 0.06, 0.26],
      ],
      1.015,
    );
    // Deep shockwave thump beneath the clang
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playShieldClang(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Heavy dull iron shield block thud + short iron resonance
    this.spawnNoiseBurst(now, 0.1, 'bandpass', 620, 220, 1.4, 0.34, 0.004);
    this.spawnMetalPartials(
      now,
      [
        [365, 0.14, 0.24],
        [692, 0.09, 0.19],
        [1140, 0.055, 0.14],
      ],
      0.92,
    );
  }

  public playGuardBreak(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Heavy armor stagger crack + resonant low iron shatter
    this.spawnNoiseBurst(now, 0.26, 'bandpass', 880, 160, 1.1, 0.46, 0.006);
    this.spawnMetalPartials(
      now,
      [
        [295, 0.16, 0.44],
        [524, 0.12, 0.36],
        [1245, 0.08, 0.28],
      ],
      0.78,
    );
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.36);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBruteSlam(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Ground-shaking seismic stone/earth slam
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.46);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.5, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.5);

    this.spawnNoiseBurst(now, 0.38, 'lowpass', 360, 75, 0.9, 0.48, 0.008);
  }

  public playClothRustle(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.24, 'bandpass', 720, 310, 1.1, 0.24, 0.04);
    this.spawnNoiseBurst(now + 0.06, 0.18, 'bandpass', 1100, 480, 1.5, 0.14, 0.03);
  }

  public playDoorKnock(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Three grounded hollow oak-door knocks
    [0, 0.14, 0.29].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = idx === 1 ? 168 : 152;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(68, t + 0.065);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.09);
      this.spawnNoiseBurst(t, 0.045, 'bandpass', 520, 260, 2.2, 0.14, 0.003);
    });
  }

  public playPlayerDeath(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Solemn Soulsborne bronze death toll + fading sub-swell
    this.spawnMetalPartials(
      now,
      [
        [110, 0.2, 2.6],
        [164.81, 0.12, 2.2],
        [233.08, 0.08, 1.8],
        [329.63, 0.05, 1.4],
      ],
      0.985,
    );
    this.spawnNoiseBurst(now, 1.4, 'lowpass', 240, 65, 1.0, 0.22, 0.15);
  }

  public playEnemyDeath(isBoss = false): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    if (isBoss) {
      this.spawnMetalPartials(
        now,
        [
          [130.81, 0.22, 2.8],
          [196.0, 0.15, 2.4],
          [311.13, 0.1, 2.0],
          [523.25, 0.06, 1.6],
        ],
        0.99,
      );
      this.spawnNoiseBurst(now, 1.5, 'bandpass', 420, 95, 1.3, 0.34, 0.08);
    } else {
      // Hollow ash-dissolve breath + soft armor collapse thud
      this.spawnNoiseBurst(now, 0.42, 'bandpass', 540, 140, 1.2, 0.24, 0.03);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(96, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.32);
      g.gain.setValueAtTime(0.18, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now + 0.08);
      osc.stop(now + 0.36);
    }
  }

  // =========================================================================
  // COMBAT VOCALIZATIONS (FORMANT-SYNTHESIZED GRUNTS, BREATHS, BATTLE CRIES)
  // =========================================================================

  public playCombatVocal(kind: CombatVocalKind): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;

    const configs: Record<
      CombatVocalKind,
      {
        f0Start: number;
        f0End: number;
        dur: number;
        f1: number;
        f2: number;
        breath: number;
        level: number;
      }
    > = {
      light_effort: { f0Start: 138, f0End: 108, dur: 0.13, f1: 580, f2: 1220, breath: 0.18, level: 0.14 },
      heavy_cry: { f0Start: 172, f0End: 118, dur: 0.3, f1: 720, f2: 1320, breath: 0.24, level: 0.22 },
      dodge_breath: { f0Start: 145, f0End: 115, dur: 0.16, f1: 480, f2: 1480, breath: 0.26, level: 0.08 },
      parry_kiai: { f0Start: 186, f0End: 144, dur: 0.18, f1: 680, f2: 1620, breath: 0.2, level: 0.2 },
      hurt: { f0Start: 158, f0End: 92, dur: 0.24, f1: 640, f2: 1120, breath: 0.2, level: 0.22 },
      victory: { f0Start: 126, f0End: 104, dur: 0.28, f1: 520, f2: 1180, breath: 0.22, level: 0.13 },
      enemy_growl: { f0Start: 88, f0End: 62, dur: 0.34, f1: 420, f2: 920, breath: 0.28, level: 0.18 },
      enemy_death: { f0Start: 102, f0End: 48, dur: 0.48, f1: 480, f2: 880, breath: 0.3, level: 0.2 },
      boss_roar: { f0Start: 76, f0End: 42, dur: 0.85, f1: 360, f2: 780, breath: 0.38, level: 0.28 },
    };

    const c = configs[kind];
    const jitter = 0.94 + Math.random() * 0.12;

    // Glottal vocal cord source (sawtooth routed through two parallel vowel formant filters)
    const glottis = this.ctx.createOscillator();
    glottis.type = 'sawtooth';
    glottis.frequency.setValueAtTime(c.f0Start * jitter, now);
    glottis.frequency.exponentialRampToValueAtTime(Math.max(32, c.f0End * jitter), now + c.dur);

    const formant1 = this.ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(c.f1, now);
    formant1.Q.value = 4.2;

    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(c.f2, now);
    formant2.Q.value = 5.0;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(c.level, now + Math.min(0.035, c.dur * 0.22));
    env.gain.exponentialRampToValueAtTime(0.0001, now + c.dur);

    glottis.connect(formant1);
    glottis.connect(formant2);
    formant1.connect(env);
    formant2.connect(env);
    env.connect(this.sfxBus);

    glottis.start(now);
    glottis.stop(now + c.dur + 0.04);

    // Breathy vocal aspiration layer so it sounds human/organic rather than synthetic
    this.spawnNoiseBurst(
      now,
      c.dur * 1.05,
      'bandpass',
      c.f2 * 0.95,
      c.f1 * 0.9,
      2.4,
      c.breath * (kind === 'boss_roar' ? 0.9 : 0.65),
      0.025,
    );
  }

  // =========================================================================
  // RESONANT DARK-FANTASY SPELL FOLEY & AMBIENCE
  // =========================================================================

  public playEmberSpark(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Igniting ember crackle + deep furnace whoosh
    this.spawnNoiseBurst(now, 0.34, 'bandpass', 1450, 260, 1.4, 0.36, 0.015);
    this.spawnNoiseBurst(now + 0.03, 0.24, 'highpass', 2400, 1100, 1.8, 0.18, 0.01);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playFrostVeil(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.55, 'bandpass', 2600, 1100, 3.2, 0.2, 0.08);
    this.spawnMetalPartials(
      now,
      [
        [587.33, 0.09, 0.68],
        [880.0, 0.08, 0.62],
        [1318.5, 0.06, 0.52],
        [2093.0, 0.04, 0.42],
      ],
      1.04,
    );
  }

  public playStarfall(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.62, 'bandpass', 1800, 180, 1.9, 0.34, 0.04);
    this.spawnMetalPartials(
      now,
      [
        [1046.5, 0.11, 0.72],
        [783.99, 0.1, 0.68],
        [523.25, 0.11, 0.65],
        [130.81, 0.18, 0.78],
      ],
      0.64,
    );
  }

  public playGravityThread(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(86, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.48);
    this.spawnNoiseBurst(now, 0.42, 'bandpass', 320, 960, 2.6, 0.22, 0.06);
  }

  public playRiftStep(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.24, 'bandpass', 1650, 220, 2.0, 0.32, 0.012);
    this.spawnMetalPartials(now, [[740, 0.07, 0.28], [1110, 0.045, 0.22]], 0.72);
  }

  public playRealityStitch(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.65, 'bandpass', 620, 1420, 3.0, 0.16, 0.1);
    [329.63, 493.88, 659.25, 987.77].forEach((freq, idx) => {
      this.spawnMetalPartials(now + idx * 0.065, [[freq, 0.1, 0.85]], 1.0);
    });
  }

  public playAnvilStrike(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Resonant medieval ironmonger anvil strike
    this.spawnNoiseBurst(now, 0.07, 'bandpass', 1100, 420, 1.5, 0.26, 0.003);
    this.spawnMetalPartials(
      now,
      [
        [436, 0.16, 0.78],
        [892, 0.13, 0.68],
        [1418, 0.09, 0.56],
        [2240, 0.05, 0.38],
      ],
      1.0,
    );
  }

  public playChime(notes: number[] = [392, 493.88, 587.33]): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.095;
      this.spawnMetalPartials(t, [[freq, 0.11, 0.72], [freq * 2.0, 0.035, 0.42]], 1.0);
    });
  }

  public playTreeCreak(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.linearRampToValueAtTime(64, now + 0.36);
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 4.5;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playAshBell(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnMetalPartials(
      now,
      [
        [130.81, 0.16, 1.8],
        [155.56, 0.12, 1.5],
        [207.65, 0.09, 1.3],
        [360.0, 0.05, 0.9],
      ],
      0.99,
    );
  }

  public playLunarHeart(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [440, 659.25, 880, 1318.5].forEach((freq, idx) => {
      this.spawnMetalPartials(now + idx * 0.065, [[freq, 0.11, 1.05]], 1.0);
    });
  }

  public playSolarHeart(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.65, 'bandpass', 920, 180, 1.2, 0.34, 0.03);
    this.spawnMetalPartials(
      now,
      [
        [220, 0.14, 0.85],
        [329.63, 0.11, 0.72],
        [659.25, 0.07, 0.58],
      ],
      0.84,
    );
  }

  public playGazePhaseShift(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 1.1, 'lowpass', 420, 75, 1.1, 0.34, 0.12);
    this.spawnMetalPartials(
      now,
      [
        [92.5, 0.18, 1.4],
        [130.81, 0.14, 1.25],
        [185.0, 0.1, 1.05],
      ],
      0.72,
    );
  }

  public playShadowVeil(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.55, 'bandpass', 620, 180, 2.2, 0.24, 0.08);
    this.spawnMetalPartials(now, [[196, 0.09, 0.65], [146.83, 0.08, 0.62]], 0.82);
  }

  public playShrineChime(): void {
    this.playChime([329.63, 440, 659.25, 880]);
  }

  /**
   * Terrain-aware grounded footsteps: dirt/grass, stone/cobblestone, timber wood, or shallow river water
   */
  public playFootstep(surface: boolean | FootstepSurface = 'dirt'): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const surf: FootstepSurface =
      typeof surface === 'boolean' ? (surface ? 'stone' : 'dirt') : surface;
    const now = this.ctx.currentTime;
    const pitchVar = 0.9 + Math.random() * 0.2;

    if (surf === 'water') {
      // Shallow water wade splash + damp low step
      this.spawnNoiseBurst(now, 0.17, 'bandpass', 1450 * pitchVar, 520, 1.35, 0.2, 0.015);
      this.spawnNoiseBurst(now + 0.02, 0.12, 'highpass', 2200, 1200, 1.1, 0.09, 0.01);
      return;
    }

    if (surf === 'wood') {
      // Resonant hollow wooden bridge / porch thump
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(76, now + 0.065);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.085);
      this.spawnNoiseBurst(now, 0.06, 'bandpass', 640 * pitchVar, 280, 2.0, 0.08, 0.005);
      return;
    }

    if (surf === 'stone') {
      // Crisp worn cobblestone / cathedral flagstone tap
      this.spawnNoiseBurst(now, 0.055, 'bandpass', 1180 * pitchVar, 460, 2.2, 0.11, 0.004);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.05);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    // Grounded mossy dirt & grass footfall
    this.spawnNoiseBurst(now, 0.09, 'bandpass', 480 * pitchVar, 180, 1.3, 0.1, 0.012);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(84 * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.055);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playDistantBell(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnMetalPartials(
      now,
      [
        [220, 0.075, 2.6],
        [329.63, 0.04, 2.2],
        [466.16, 0.025, 1.8],
      ],
      1.0,
    );
  }

  public playWhisperedName(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.95, 'bandpass', 620, 1180, 6.2, 0.09, 0.25);
  }

  public playBarrierShift(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.72, 'bandpass', 240, 920, 1.8, 0.22, 0.16);
    this.spawnMetalPartials(now, [[110, 0.14, 0.85], [220, 0.08, 0.72]], 1.08);
  }

  public playWallBreak(illusion = false): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    if (illusion) {
      this.spawnNoiseBurst(now, 0.55, 'bandpass', 1800, 720, 2.4, 0.2, 0.05);
      [523.25, 659.25, 987.77, 1318.5].forEach((freq, idx) => {
        this.spawnMetalPartials(now + idx * 0.045, [[freq, 0.1, 0.65]], 1.0);
      });
      return;
    }
    // Crumbling heavy masonry collapse
    this.spawnNoiseBurst(now, 0.52, 'lowpass', 620, 110, 0.9, 0.48, 0.01);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.4);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playCutsceneSting(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Solemn low dark-fantasy cello/bell chord sting
    [146.83, 220, 293.66, 349.23].forEach((freq, idx) => {
      this.spawnMetalPartials(now + idx * 0.055, [[freq, 0.11, 1.55]], 1.0);
    });
  }

  public playSupportBuff(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [293.66, 369.99, 554.37].forEach((freq, idx) => {
      this.spawnMetalPartials(now + idx * 0.055, [[freq, 0.09, 0.65]], 1.0);
    });
  }

  public playFrostShatter(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.42, 'highpass', 1400, 3200, 2.2, 0.24, 0.02);
    [783.99, 1046.5, 1396.91, 1760].forEach((freq, i) => {
      this.spawnMetalPartials(now + i * 0.032, [[freq, 0.11, 0.85]], 1.0);
    });
  }

  public playAlchemyBrew(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.9, 'bandpass', 320, 980, 2.6, 0.18, 0.25);
    [261.63, 329.63, 392, 523.25, 659.25].forEach((freq, idx) => {
      this.spawnMetalPartials(now + idx * 0.11, [[freq, 0.12, 1.35]], 1.0);
    });
  }

  public playStealthAlarm(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnMetalPartials(
      now,
      [
        [146.83, 0.24, 1.4],
        [207.65, 0.18, 1.3],
        [311.13, 0.12, 1.1],
      ],
      0.98,
    );
    this.spawnNoiseBurst(now, 0.65, 'lowpass', 420, 120, 1.4, 0.28, 0.04);
  }

  public playFerryHorn(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(98, now + 0.85);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.98);
    this.spawnNoiseBurst(now + 0.1, 0.7, 'bandpass', 420, 260, 1.6, 0.08, 0.15);
  }

  public playWhisperingWoodlandCue(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 1.2, 'bandpass', 580, 1020, 5.2, 0.075, 0.35);
    this.spawnMetalPartials(now + 0.2, [[440, 0.05, 1.4], [587.33, 0.04, 1.6]], 1.0);
  }

  public playAcidSplash(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Sizzling toxic hiss + viscous acid bubble glug
    this.spawnNoiseBurst(now, 0.48, 'highpass', 1900, 720, 1.8, 0.36, 0.015);
    this.spawnNoiseBurst(now + 0.03, 0.36, 'bandpass', 920, 310, 2.4, 0.28, 0.02);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.28);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playJumpWhoosh(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.spawnNoiseBurst(now, 0.16, 'bandpass', 420, 960, 1.5, 0.18, 0.018);
  }

  public dispose(): void {
    this.soundtrack.dispose();
    try {
      this.windSource?.stop();
      this.windLfo?.stop();
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
