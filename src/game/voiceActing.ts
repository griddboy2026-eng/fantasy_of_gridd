// Spoken Voice Acting & Non-Blocking Mid-Combat Dialogue Director
// Combines mobile-safe Web Speech API character profiles with automatic music ducking
// and crisp non-blocking mid-combat subtitle banners for bosses, companion Lyra, and foes.

export type VoiceProfile =
  | 'elder'
  | 'chief'
  | 'blacksmith'
  | 'villager'
  | 'mage'
  | 'lyra'
  | 'boss_deep'
  | 'boss_ethereal'
  | 'enemy'
  | 'narrator';

export interface BattleSubtitle {
  speaker: string;
  text: string;
  accent: 'cyan' | 'amber' | 'crimson' | 'violet';
  timer: number;
}

interface BossDialogueBank {
  intro: string;
  phase70: string;
  phase35: string;
  defeat: string;
  profile: VoiceProfile;
  accent: 'cyan' | 'amber' | 'crimson' | 'violet';
}

export const BOSS_COMBAT_LINES: Record<string, BossDialogueBank> = {
  hollow_stag: {
    intro: 'The forest remembers every step you forgot, Wanderer... kneel beneath my antlers!',
    phase70: 'Roots of the ancient wood — rise and bind the trespasser!',
    phase35: 'Even broken, my antlers pierce the mist! You cannot wake what sleeps here!',
    defeat: 'The moonlight... takes my crown. Carry the silver blade into the dark...',
    profile: 'boss_deep',
    accent: 'cyan',
  },
  gravekeeper: {
    intro: 'None leave the Rootbound Catacombs uncounted. Your lantern flickers already!',
    phase70: 'Hear the iron bell! The forgotten dead answer my vigil!',
    phase35: 'Why do you cling to a name even the stones erased?!',
    defeat: 'The bell falls silent... pass eastward, if you dare face the highlands...',
    profile: 'boss_deep',
    accent: 'crimson',
  },
  faceless_king: {
    intro: 'A nameless blade dares cross my suspended throne? Let the crown judge your poise!',
    phase70: 'Steel and ash! My hollow court marches through eternity!',
    phase35: 'I gave up my face to keep this kingdom dreaming — I will not yield it!',
    defeat: 'At last... the throne grows cold. Take the royal memory beyond the stars...',
    profile: 'boss_deep',
    accent: 'violet',
  },
  mirror_wanderer: {
    intro: 'Look closely... every spell you cast, I remember before you breathe it.',
    phase70: 'Your own magic turns against you! We are two halves of one broken dream!',
    phase35: 'If you shatter me, what remains of the Wanderer you were?!',
    defeat: 'You chose to endure... take the Celestial Key, and open the last sky...',
    profile: 'boss_ethereal',
    accent: 'cyan',
  },
  hollow_moon: {
    intro: 'Silver silence claims all travelers. Sleep beneath my pale tide!',
    phase70: 'The lunar tide slows your heartbeat... surrender to the silver dream!',
    phase35: 'My kingdom cracks... yet still the night watches over Gridd!',
    defeat: 'The silver tide ebbs... bear my Lunar Heart against the burning sky...',
    profile: 'boss_ethereal',
    accent: 'cyan',
  },
  hollow_sun: {
    intro: 'Burn away the shadow! No cold wanderer endures the Sunken Heaven!',
    phase70: 'Behold the solar furnace — let blinding dawn consume your doubt!',
    phase35: 'My fire will not die! Ash and radiance shall swallow the horizon!',
    defeat: 'The furnace cools... take the Solar Heart, and confront the Eye Beyond...',
    profile: 'boss_deep',
    accent: 'amber',
  },
  hollow_gaze: {
    intro: 'I am the dream that refused to end. Every village, every star — all are my gaze!',
    phase70: 'Reality unravels! Look upward and witness what watches the world!',
    phase35: 'No mortal blade can sever the Last Dream! Wake, or be unmade!',
    defeat: 'The Eye closes... Gridd is yours to mend, or dream anew...',
    profile: 'boss_ethereal',
    accent: 'violet',
  },
  eclipse_conjoined: {
    intro: 'Two skies grafted into one weeping flesh! Burn in our noon — drown in our midnight!',
    phase70: 'The Sun demands ash! The Moon pulls you close! You cannot escape the Twin Eclipse!',
    phase35: 'Our twin faces crack... yet solar flare and lunar tide still devour the earth!',
    defeat: 'At last... day and night part from our chest. Bear the Heart of the Twin Eclipse...',
    profile: 'boss_deep',
    accent: 'amber',
  },
  crescent_herald: {
    intro: 'Hush, little spark... the Dark Crescent crowns these hills, and my stars are hungry.',
    phase70: 'Step into the midnight shroud! Every fallen star remembers where you stand!',
    phase35: 'My star-crown splinters! Come closer — let the eclipse swallow your shadow!',
    defeat: 'The dark crescent dims... take my burning starlight before the fog forgets you...',
    profile: 'boss_ethereal',
    accent: 'violet',
  },
};

export const LYRA_BANTER = {
  aggro: [
    'Stay sharp! Something stirs in the mist ahead!',
    'My lantern burns cold — enemies are closing in!',
    'Hold your stance! I will cover you with starlight!',
  ],
  lowHp: [
    'Your wounds are deep — step back and drink a Moon Dew!',
    'Careful, Wanderer! Guard or roll away before they strike again!',
    'Hold on! Keep your guard up — do not fall to the Gaze!',
  ],
  parryPraise: [
    'Clean deflection! Strike while their guard is shattered!',
    'Brilliant parry! Now press the advantage!',
    'That steel rang true — finish them while they stagger!',
  ],
  bossWarn: [
    'Watch its posture! A heavy blow is coming — dodge or parry!',
    'Stay nimble! Do not let that strike catch you flat-footed!',
    'Keep moving! Wait for the opening after its slam!',
  ],
  victory: [
    'The mist settles... well fought, Wanderer.',
    'Another shadow quieted. Let us keep moving along the lantern road.',
    'Good steelwork. Catch your breath before the dark gathers again.',
  ],
};

export const ENEMY_TAUNTS: Record<string, string[]> = {
  shield_guard: [
    'Hold the line! Break their blade!',
    'None pass the watch!',
    'Iron holds against the dreamless!',
  ],
  caster: [
    'The Gaze claims your marrow!',
    'Drink the hollow starlight!',
    'Unravel into ash!',
  ],
  brute: [
    'Crush the wanderer to dust!',
    'Your bones will feed the roots!',
    'Stand still and shatter!',
  ],
  swarmer: [
    'Hssst... the lantern-bearer bleeds...',
    'Forgotten... forgotten...',
    'Join the mist...',
  ],
};

export function inferVoiceProfile(speaker: string): VoiceProfile {
  const s = speaker.toLowerCase();
  if (s.includes('lyra') || s.includes('lantern-keeper')) return 'lyra';
  if (s.includes('chief') || s.includes('elder') || s.includes('steward') || s.includes('reeve')) return 'chief';
  if (s.includes('brannick') || s.includes('torven') || s.includes('blacksmith') || s.includes('smith')) {
    return 'blacksmith';
  }
  if (
    s.includes('hermit') ||
    s.includes('mage') ||
    s.includes('keeper') ||
    s.includes('unwritten') ||
    s.includes('oracle') ||
    s.includes('sage') ||
    s.includes('astronomer')
  ) {
    return 'mage';
  }
  if (
    s.includes('moon') ||
    s.includes('mirror') ||
    s.includes('gaze') ||
    s.includes('celestial') ||
    s.includes('crescent') ||
    s.includes('herald')
  ) {
    return 'boss_ethereal';
  }
  if (
    s.includes('king') ||
    s.includes('stag') ||
    s.includes('gravekeeper') ||
    s.includes('sun') ||
    s.includes('troll') ||
    s.includes('eclipse') ||
    s.includes('conjoined')
  ) {
    return 'boss_deep';
  }
  if (s.includes('door') || s.includes('memory') || s.includes('shrine') || s.includes('monument')) {
    return 'narrator';
  }
  return 'villager';
}

export class GriddVoiceDirector {
  private muted = false;
  private voices: SpeechSynthesisVoice[] = [];
  private activeSubtitle: BattleSubtitle | null = null;
  private cooldowns = new Map<string, number>();
  private speakingDialogue = false;
  private onSpeakingChange: ((speaking: boolean) => void) | null = null;

  constructor(onSpeakingChange?: (speaking: boolean) => void) {
    this.onSpeakingChange = onSpeakingChange ?? null;
    this.loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
    }
  }

  private loadVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const list = window.speechSynthesis.getVoices();
      if (list && list.length > 0) {
        this.voices = list;
      }
    } catch {
      // Ignore if blocked
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopSpeech();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getBattleSubtitle(): BattleSubtitle | null {
    return this.activeSubtitle;
  }

  public update(dt: number): boolean {
    if (!this.activeSubtitle) return false;
    this.activeSubtitle.timer -= dt;
    if (this.activeSubtitle.timer <= 0) {
      this.activeSubtitle = null;
      return true;
    }
    return false;
  }

  public stopSpeech(): void {
    this.speakingDialogue = false;
    this.onSpeakingChange?.(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Speaks full NPC / Cutscene / Door / Scenario dialogue aloud and ducks music while active.
   */
  public speakDialogue(speaker: string, lines: string[], explicitProfile?: VoiceProfile): void {
    const cleanText = lines
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ');
    if (!cleanText) return;
    const profile = explicitProfile ?? inferVoiceProfile(speaker);
    this.speakingDialogue = true;
    this.speakUtterance(cleanText, profile, true);
  }

  /**
   * Non-blocking mid-combat spoken dialogue & HUD subtitle (never pauses gameplay!)
   */
  public speakMidCombatLine(
    speaker: string,
    text: string,
    profile: VoiceProfile,
    accent: 'cyan' | 'amber' | 'crimson' | 'violet',
    cooldownKey: string,
    cooldownMs = 7500,
    priority = false,
  ): boolean {
    const now = performance.now();
    const nextAllowed = this.cooldowns.get(cooldownKey) ?? 0;
    if (!priority && now < nextAllowed) return false;
    this.cooldowns.set(cooldownKey, now + cooldownMs);

    const displayDuration = Math.max(3.6, Math.min(6.4, 2.2 + text.length * 0.048));
    this.activeSubtitle = {
      speaker,
      text,
      accent,
      timer: displayDuration,
    };

    // Never stomp an active full-screen dialogue/cutscene voice with casual banter
    if (!this.speakingDialogue) {
      this.speakUtterance(text, profile, false);
    }
    return true;
  }

  public pickRandom(arr: string[]): string {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  private pickVoiceForProfile(profile: VoiceProfile): SpeechSynthesisVoice | null {
    if (this.voices.length === 0) this.loadVoices();
    if (this.voices.length === 0) return null;

    const english = this.voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const pool = english.length > 0 ? english : this.voices;

    const wantFemale = profile === 'lyra' || profile === 'mage' || profile === 'boss_ethereal';
    const wantDeep = profile === 'boss_deep' || profile === 'chief' || profile === 'blacksmith' || profile === 'enemy';

    if (wantFemale) {
      const f = pool.find((v) =>
        /samantha|victoria|karen|moira|tessa|serena|aria|zira|female|google uk english female/i.test(v.name),
      );
      if (f) return f;
    }
    if (wantDeep) {
      const m = pool.find((v) =>
        /daniel|alex|fred|arthur|oliver|george|david|male|google uk english male/i.test(v.name),
      );
      if (m) return m;
    }
    return pool[0] ?? null;
  }

  private speakUtterance(text: string, profile: VoiceProfile, isDialogue: boolean): void {
    if (this.muted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      const voice = this.pickVoiceForProfile(profile);
      if (voice) utter.voice = voice;

      const tuning: Record<VoiceProfile, { pitch: number; rate: number; volume: number }> = {
        elder: { pitch: 0.84, rate: 0.88, volume: 0.92 },
        chief: { pitch: 0.78, rate: 0.9, volume: 0.95 },
        blacksmith: { pitch: 0.74, rate: 0.93, volume: 0.95 },
        villager: { pitch: 1.0, rate: 0.97, volume: 0.9 },
        mage: { pitch: 1.06, rate: 0.91, volume: 0.92 },
        lyra: { pitch: 1.14, rate: 1.02, volume: 0.95 },
        boss_deep: { pitch: 0.62, rate: 0.84, volume: 1.0 },
        boss_ethereal: { pitch: 0.92, rate: 0.83, volume: 0.98 },
        enemy: { pitch: 0.68, rate: 0.96, volume: 0.88 },
        narrator: { pitch: 0.86, rate: 0.9, volume: 0.92 },
      };

      const t = tuning[profile];
      utter.pitch = t.pitch;
      utter.rate = t.rate;
      utter.volume = t.volume;

      utter.onstart = () => {
        this.onSpeakingChange?.(true);
      };
      utter.onend = () => {
        if (isDialogue) this.speakingDialogue = false;
        this.onSpeakingChange?.(false);
      };
      utter.onerror = () => {
        if (isDialogue) this.speakingDialogue = false;
        this.onSpeakingChange?.(false);
      };

      synth.speak(utter);
    } catch {
      if (isDialogue) this.speakingDialogue = false;
      this.onSpeakingChange?.(false);
    }
  }

  public dispose(): void {
    this.stopSpeech();
    this.activeSubtitle = null;
  }
}
