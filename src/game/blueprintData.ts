// Structured Blueprint Data for Acts I, II & III of Fantasy Of Gridd: The Last Dream

export interface RegionBreakdown {
  id: string;
  name: string;
  tagline: string;
  palette: string[];
  lightingAndSky: string;
  landmarks: string[];
  encounters: string[];
  bossOrKeyReward: string;
}

export interface SystemSpec {
  id: string;
  title: string;
  summary: string;
  mechanics: string[];
  tuning: string;
}

export const ACT_I_PREMISE = {
  title: 'Act I: The Sleeping Woods',
  protagonist: 'The Forgotten Wanderer',
  awakeningHook:
    'Wakes beside a cracked stone monument in Whispering Woods carrying a Damaged Sword, a two-symbol Celestial Pendant (Moon for dreams/memory, Sun for time/life), and no memory.',
  voiceWarning: '“Do not let them see you remember.”',
  mythicBackstory:
    'After The Great Blinking, an entity known as The Hollow Gaze fractured the cycle of Moon and Sun—turning the forest into a half-awake nightmare where trees watch when you look away and ash falls on villages after dusk.',
};

export const ACT_II_PREMISE = {
  title: 'Act II: The Kingdom Beneath the Mist',
  themeShift: 'Isolated Territories, Settlement Mistrust & Waterborne Corruption',
  openingHook:
    'Beyond the Sleeping Woods, the kingdom lies fractured into fog-choked riverways and freezing highland crags. Settlements lock their gates against outsiders, whispering that the black tide carries fragments of the Moon’s lost memories.',
  voiceWarning: '“Something answered when the Kings called up to the Moon.”',
  mythicArc:
    'Crossing the Mistveil Rivers to earn Frost Veil from the River Seer, reforging steel at Brannick Ironveil’s mountain hearth, and ascending into the suspended Castle of Hollow Kings uncovers the truth of The Great Blinking—something foreign attached itself to both Moon and Sun.',
};

export const ACT_III_PREMISE = {
  title: 'Act III: The Shattered Heavens',
  themeShift: 'Reality Breakdown, Dual Sun-Moon Sky & Protagonist Identity Twist',
  openingHook:
    'Physical laws fracture as both the corrupted Moon and eclipsed Sun hang simultaneously in the dark indigo heavens. Stars drift when unwatched, rivers climb into the clouds, and echoes of a forgotten village loop endlessly.',
  voiceWarning: '“You were never a victim of The Great Blinking. You were the apprentice who opened the seam.”',
  mythicTwist:
    'The Forgotten Wanderer was an apprentice of the ancient celestial order whose failed experiment to separate dreams from reality birthed the first fragment of The Hollow Gaze and triggered The Great Blinking. The Hollow Gaze now uses the protagonist’s scattered memories to control the Moon and Sun.',
};

export const ACT_IV_PREMISE = {
  title: 'Act IV: The Last Dream',
  themeShift: 'Destiny, Sacrifice, Memory & Creation — Fractured Endgame Sky',
  openingHook:
    'The sky fractures into overlapping realities as the corrupted Sun and Moon gaze down together upon the Wanderer. Villages stand nearly empty, mountains drift in broken shards, and only the survivors you saved gather beneath the Ashen Horizon.',
  voiceWarning: '“To end the nightmare you opened, claim both celestial hearts and face The Eye Beyond.”',
  mythicFinale:
    'Inside The Moon’s Kingdom and The Sunken Heaven, you learn the Moon tried to shield Gridd from The Hollow Gaze before its memories were devoured, while the Sun tried to incinerate the parasite by burning the world. Uniting the Lunar Heart and Solar Heart opens The Eye Beyond—a 3-phase confrontation with The Hollow Gaze across memory, unmaking, and the collapsing celestial core.',
};

export const ACT_I_WORLD_BREAKDOWN: RegionBreakdown[] = [
  {
    id: 'whispering_woods',
    name: 'Region 1 — Whispering Woods',
    tagline: 'Dense enchanted midnight forest where hollow-faced trees turn when unwatched.',
    palette: ['Midnight Indigo #0B0C1E', 'Deep Violet #24193D', 'Bioluminescent Cyan #22E6FF', 'Corrupted Ember #E84A27'],
    lightingAndSky:
      'Overcast starless indigo dome with a cracked pale Moon halo, exponential twilight fog (density 0.026) swallowing distant trunks, cool moonlight key light offset by localized cyan mushroom pools.',
    landmarks: [
      'Awakening Stone Monument — carved twin Sun/Moon monolith where the Wanderer wakes',
      'Hollow-Faced Grove — ancient weeping trunks that silently rotate toward the camera when outside view',
      'Shrine of the Pale Spore — glowing mushroom clearing concealing a treasure chest',
      'Antler Glade — sunken stone ring where The Hollow Stag stalks through mist',
    ],
    encounters: [
      'Forest Skeletons, Corrupted Wolves, Shadow Spirits, Giant Cave Bats',
    ],
    bossOrKeyReward: 'Boss: The Hollow Stag → Drops the Moonlit Blade (+65% damage, cyan crescent slash arc)',
  },
  {
    id: 'hermit_watchtower',
    name: 'First Mage — Blue Hermit’s Watchtower',
    tagline: 'A leaning, broken stone spire overlooking the canopy where the first fire is taught.',
    palette: ['Astral Cobalt #172754', 'Bioluminescent Azure #38D9FF', 'Weathered Slate #363C57', 'Ember Orange #F57C2B'],
    lightingAndSky:
      'Clearer high-ridge mist (density 0.020) bathed in azure rune luminescence from the Hermit’s staff and a crackling training brazier beside broken masonry.',
    landmarks: [
      'Ruined Watchtower Spire & Star-Chart Pedestal',
      'Trial Brazier — ancient iron bowl used to test Spell 01: Ember Spark',
    ],
    encounters: ['Blue Hermit Dialogue: grants Spell 01: Ember Spark & warns the Moon forgot its name.'],
    bossOrKeyReward: 'Unlocks Spell 01: Ember Spark (ranged fire projectile + ancient mechanism igniter)',
  },
  {
    id: 'hollowbrook_village',
    name: 'Region 2 — Hollowbrook Village',
    tagline: 'Stone-walled amber sanctuary plagued by nocturnal Night of Ash incursions.',
    palette: ['Muted Amber #E69A45', 'Dusk Plum #1B152B', 'Timber Umber #3A2722', 'Ash Crimson #D93829'],
    lightingAndSky:
      'Safe warm amber lantern pools contrast against cold indigo walls; shifts to ember crimson during Night of Ash.',
    landmarks: ['North Stone Gate, Village Well, Elder’s Square, Abandoned Cottages & Cemetery'],
    encounters: [
      'Randomized Night of Ash: Cemetery Skeletons, Rogue Dark Mage, Approaching Ash Troll, or Abandoned House Creatures',
    ],
    bossOrKeyReward: 'Raises Villager Trust (0–100%), carrying directly into Brannick Ironveil’s Forge in Act II.',
  },
  {
    id: 'rootbound_catacombs',
    name: 'Region 3 — The Rootbound Catacombs',
    tagline: 'Subterranean burial vaults choked by glowing roots, locked mechanisms, and an abandoned mage lab.',
    palette: ['Crypt Obsidian #070610', 'Burial Violet #2A1D42', 'Brazier Ember #FF7A2E', 'Vial Cyan #22E6FF'],
    lightingAndSky: 'Claustrophobic underground fog lit by flickering ember braziers and cyan alembic flasks.',
    landmarks: ['Twin Brazier Iron Gate, Burial Chambers, Abandoned Mage Lab, The Ossuary Pit'],
    encounters: ['Possessed Skeleton Warriors, Giant Cave Bats, Shadow Spirits'],
    bossOrKeyReward: 'Act I Boss: The Gravekeeper → Breaks the Rootbound seal and opens the road to Act II.',
  },
];

export const ACT_II_WORLD_BREAKDOWN: RegionBreakdown[] = [
  {
    id: 'mistveil_rivers',
    name: 'Region 4 — The Mistveil Rivers',
    tagline: 'Dense fog-choked waterways where black current carries fragments of the Moon’s lost memories.',
    palette: ['Abyssal River Teal #091322', 'Mist Slate #162E47', 'Lunar Cyan #4CEBFF', 'Drowned Amber #C48A3B'],
    lightingAndSky: 'Thick cold river-mist fog hugging dark reflective water and dim amber pier lanterns.',
    landmarks: ['Ancient Cracked Bridge, Abandoned Boats, Mist Tide Bell, River Seer’s Island, Submerged Cave'],
    encounters: ['Drowned Skeletons, Mist Wraiths, Corrupted Fishermen, River Troll'],
    bossOrKeyReward: 'The River Seer → Teaches Spell 02: Frost Veil & reveals waterborne lunar corruption.',
  },
  {
    id: 'thornwatch_highlands',
    name: 'Region 5 — Thornwatch Highlands',
    tagline: 'Jagged windswept crags, abandoned mining camps, and Brannick Ironveil’s mountain forge.',
    palette: ['Crag Indigo #100F24', 'Frosted Slate #3B4266', 'Forge Amber #F09336', 'Ember Vent Crimson #E6482E'],
    lightingAndSky: 'Crisp high-altitude frost haze cut by warm amber hearthlight from Brannick’s forge.',
    landmarks: ['Abandoned Mining Settlement, Brannick’s Forge, Watchtower Ruin, Corrupted Ember Vent Ridge, Ore Veins'],
    encounters: ['Hulking Mountain Trolls, Armored Skeletons, Corrupted Mountain Beasts, Dark Mage Apprentices'],
    bossOrKeyReward: 'Blacksmith Brannick Ironveil → Crafts/repairs gear with Moonstone, Ember Ore, Ancient Iron & Void Crystal.',
  },
  {
    id: 'castle_hollow_kings',
    name: 'Region 6 — The Castle of Hollow Kings',
    tagline: 'A surreal suspended citadel floating above the peaks where the royals summoned something from the Moon.',
    palette: ['Royal Void Indigo #0D091C', 'Gilded Tarnish #C9A255', 'Celestial Cyan #44E5FF', 'Hollow Crimson #D92B4B'],
    lightingAndSky: 'High-altitude violet haze over cloud-wrapped spires beneath a crimson-ringed Moon.',
    landmarks: ['Royal Library, Underground Prison Cells, Royal Celestial Lab, Frost-Sealed Secret Passage, Forgotten Throne'],
    encounters: ['Armored Skeletons, Dark Mage Apprentices, Mist Wraiths, Boss: The King Without a Face'],
    bossOrKeyReward: 'Drops the Royal Memory Fragment — revealing something attached itself to both Moon and Sun.',
  },
];

export const ACT_III_WORLD_BREAKDOWN: RegionBreakdown[] = [
  {
    id: 'astral_grasslands',
    name: 'Region 7 — The Astral Grasslands & The Starless One',
    tagline: 'Endless bioluminescent grass under a dark indigo sky where stars shift whenever you look away.',
    palette: ['Astral Indigo #07071A', 'Starlight Cyan #3CF0FF', 'Eclipsed Sun Ember #FF6A2B', 'Void Violet #6E33D9'],
    lightingAndSky:
      'Simultaneous Corrupted Moon (pale cyan ringed in crimson) and Corrupted Sun (eclipsed ember ringed in void) hang side-by-side. Overhead constellation stars silently reposition whenever outside the camera frustum.',
    landmarks: [
      'Giant Celestial Lotus Flowers & Bioluminescent Star-Filled Rivers',
      'Drifting Moving Islands & Floating Ruin Slabs',
      'Sanctum of The Starless One — ancient pre-time mage who reveals celestial guardians are controlled via their dreams',
      'Suspended Gravity Anchor — pulled into alignment with Spell 04: Gravity Thread to unlock the Astral Relic Vault',
    ],
    encounters: [
      'Astral Wolves (swift star-rimmed predators)',
      'Void Knights (heavy obsidian-and-violet greatsword sentinels)',
      'Floating Shadow Creatures (hovering void wisps)',
      'Corrupted Celestial Guardians (towering dream-controlled automatons)',
    ],
    bossOrKeyReward:
      'The Starless One → Teaches Spell 03: Starfall (celestial AoE beams) & Spell 04: Gravity Thread (manipulates floating structures).',
  },
  {
    id: 'forgotten_observatory',
    name: 'Region 8 — The Forgotten Observatory',
    tagline: 'Colossal celestial research dome hiding records of an erased Third Companion.',
    palette: ['Observatory Indigo #090820', 'Astrolabe Brass #C9A45A', 'Prism Cyan #4EEBFF', 'Erasure Violet #7B3BE6'],
    lightingAndSky:
      'Rotating celestial brass orrery rings cast shifting cyan highlights across star-inlaid floors while both corrupted celestial bodies glare through the shattered roof dome.',
    landmarks: [
      'Grand Celestial Orrery — three orbital tracks where the third sphere has been violently torn out',
      'Archive of the Erased Third Companion — records proving the Moon and Sun once shared the heavens with a forgotten third presence',
      'Twin Gravity Prism Anchors — pull both floating prisms with Gravity Thread (2) to unseal the Major Observatory Treasure Vault',
    ],
    encounters: ['Void Knights & Corrupted Celestial Guardians defending the inner orrery ring'],
    bossOrKeyReward: 'Major Observatory Vault → Grants 120 Moon Shards, Void Crystal, Moonstone, and Third Companion Lore.',
  },
  {
    id: 'dim_upside_down',
    name: 'Region 9A — Dimension A: The Upside-Down Kingdom',
    tagline: 'Inverted castles hanging beneath floating islands, upward-flowing rivers, and sky-spawning threats.',
    palette: ['Inverted Plum #0C0824', 'Upward River Cyan #38E4FF', 'Rift Magenta #B842FF', 'Sun-Ash Orange #F06D32'],
    lightingAndSky:
      'Vertiginous violet-indigo void with inverted stone keeps suspended overhead, luminescent cyan water streams rising upward into the clouds, and inverted weeping trees.',
    landmarks: [
      'Hanging Inverted Keep — upside-down castle spires dangling from drifting sky slabs',
      'Upward-Flowing Celestial Rivers — translucent water pillars streaming from floor to sky',
      'Fractured Sky Chasm — void rift traversed cleanly using Spell 05: Rift Step (3)',
    ],
    encounters: ['Sky-spawning Astral Wolves, Floating Shadow Creatures, and Void Knights descending from overhead islands'],
    bossOrKeyReward: 'Rift-Isolated Void Reliquary & Dimension B Portal.',
  },
  {
    id: 'dim_forgotten_village',
    name: 'Region 9B — Dimension B: The Forgotten Village & The Broken Twin',
    tagline: 'A nostalgic amber settlement trapped in a repeating 14-second loop hiding the Wanderer’s true past.',
    palette: ['Looping Dusk #140D1E', 'Faded Amber #DE9847', 'Memory Cyan #52EEFF', 'Fracture Violet #9B5CFF'],
    lightingAndSky:
      'Warm haunted amber lanterns flicker sharply every 14 seconds as the village resets its time loop—causing cottages to shift position subtly while frozen villagers repeat the same half-remembered warnings.',
    landmarks: [
      'Shifting Looping Cottages & Repeating Villager Echoes',
      'The Broken Twin — hooded mirror of the Wanderer standing beside the cracked square',
      '3 Hidden Memory Echo Prisms — reveal the Wanderer was an apprentice of the ancient celestial order whose failed experiment birthed The Hollow Gaze',
    ],
    encounters: ['Surreal non-combat memory investigation punctuated by repeating time-loop pulses'],
    bossOrKeyReward:
      'The Broken Twin → Teaches Spell 05: Rift Step (dimensional blink) & Spell 06: Reality Stitch (repairs broken geometry & bridges).',
  },
  {
    id: 'dim_endless_cathedral',
    name: 'Region 9C — Dimension C: The Endless Cathedral & The Mirror Wanderer',
    tagline: 'Ceilingless nave open to the dual Sun-Moon heavens, watched by statues with moving eyes.',
    palette: ['Cathedral Obsidian #0A0618', 'Stained Violet #3C2466', 'Stitch Cyan #3CEEFF', 'Mirror Crimson #E62E4D'],
    lightingAndSky:
      'No ceiling—towering gothic pillars open directly onto the simultaneous Corrupted Moon and Eclipsed Sun while floating staircases drift through violet mist.',
    landmarks: [
      'Floating Impossible Staircases suspended along the outer nave',
      'Celestial Statues with Moving Eyes — stone colossi whose glowing pupils continuously track the Wanderer',
      'Shattered Nave Chasm — broken bridge repaired temporarily using Spell 06: Reality Stitch (4) to reach the High Altar',
    ],
    encounters: [
      'Act III Boss: The Mirror Wanderer — corrupted reflection casting modified crimson/void versions of the player’s own spells (Ember Volley, Frost Shatter, Void Starfall, Shadow Rift Step)',
    ],
    bossOrKeyReward: 'Drops the Celestial Key — unlocking the final threshold beyond Act III.',
  },
];

export const ACT_I_SYSTEMS_SPEC: SystemSpec[] = [
  {
    id: 'movement_combat',
    title: 'Movement, Camera & Melee Combat Feel',
    summary: 'Deliberate, chunky PS1 third-person movement with readable windups and tactile hit feedback.',
    mechanics: [
      'Camera-relative WASD/Arrow movement with smooth exponential damping (Q/C or mouse drag to orbit).',
      'Dream Step (Shift): low-stamina dodge burst with 0.36s invulnerability.',
      'Sword Slash (Space): 110° forward cleave arc with blade progression from Damaged Sword to Moonlit Blade.',
    ],
    tuning: 'Move 7.5 u/s · Dodge 14.5 u/s · Slash Cooldown 0.40s',
  },
  {
    id: 'ember_spark',
    title: 'Spell 01: Ember Spark (Combat + Mechanisms)',
    summary: 'Taught by the Blue Hermit; bridges ranged offense and Catacomb brazier puzzles.',
    mechanics: [
      'Fires a dynamic light-casting fireball (F / Right Click) that damages enemies and ignites Ancient Braziers.',
    ],
    tuning: 'Mana Cost 22 · Speed 19 u/s · Cooldown 0.55s',
  },
  {
    id: 'hollow_trees',
    title: 'Unwatched Hollow-Faced Trees & Hollowbrook Night of Ash',
    summary: 'Signature Act I surreal dread and randomized village defense trust loop.',
    mechanics: [
      'Hollow-faced trees rotate silently toward the Wanderer whenever outside the forward camera cone.',
      'Hollowbrook Village rolls 1 of 4 Night of Ash threats, awarding +35% Villager Trust carried into Act II.',
    ],
    tuning: 'Unwatched Dot < 0.28 · 4 Randomized Night of Ash Threats',
  },
];

export const ACT_II_SYSTEMS_SPEC: SystemSpec[] = [
  {
    id: 'frost_veil',
    title: 'Spell 02: Frost Veil (Barrier + Hazard Freeze)',
    summary: 'Taught by The River Seer; weaves protective ice magic with highland and castle traversal.',
    mechanics: [
      'Wraps the Wanderer in a 6.5s crystalline hex shield (-60% incoming damage) and chills nearby foes.',
      'Freezes Thornwatch Ember Vents for 10s and permanently shatters the Castle Secret Passage Seal.',
    ],
    tuning: 'Mana Cost 26 · Barrier 6.5s (-60% Dmg) · Freeze Radius 5.5 u',
  },
  {
    id: 'blacksmith_loop',
    title: 'Brannick Ironveil Forge, Ore Loop & Act I Trust Carry-Forward',
    summary: '4-ore crafting loop (Moonstone, Ember Ore, Ancient Iron, Void Crystal) shaped by Hollowbrook Trust.',
    mechanics: [
      'Mine glowing ore veins, slay trolls, or open vaults to forge Weapon Tiers I–III and Armor Tiers I–II.',
      'Act I Trust >= 35% gifts starter ores & halves repair costs; >= 70% grants free durability repairs forever.',
    ],
    tuning: '4 Ores · 3 Weapon Tiers · 2 Armor Tiers · Trust Thresholds 35% / 70%',
  },
];

export const ACT_III_SYSTEMS_SPEC: SystemSpec[] = [
  {
    id: 'starfall_gravity',
    title: 'Spells 03 & 04 — Starfall (1) & Gravity Thread (2)',
    summary: 'Taught by The Starless One in the Astral Grasslands to command celestial force and floating architecture.',
    mechanics: [
      'Spell 03: Starfall (Key 1 · 30 Mana) — Calls down 3 sky-piercing cyan celestial pillars onto nearby foes (or forward target), dealing 44 AoE celestial damage per strike.',
      'Spell 04: Gravity Thread (Key 2 · 18 Mana) — Fires a violet-cyan gravity tether to floating Gravity Anchors, pulling suspended obelisks & observatory prisms into alignment (unseals Astral & Observatory vaults) and pulling enemies off-balance.',
    ],
    tuning: 'Starfall: 30 Mana · 44 AoE Dmg · Gravity Thread: 18 Mana · 11 u Tether Range',
  },
  {
    id: 'rift_stitch',
    title: 'Spells 05 & 06 — Rift Step (3) & Reality Stitch (4)',
    summary: 'Taught by The Broken Twin in Dimension B to traverse fractured chasms and mend broken space.',
    mechanics: [
      'Spell 05: Rift Step (Key 3 · 16 Mana) — Instant short-range dimensional blink (7.5 u forward) with 0.45s invulnerability, phasing across broken gaps in Dimension A and dodging Mirror Wanderer strikes.',
      'Spell 06: Reality Stitch (Key 4 · 24 Mana) — Weaves luminous cyan threads across fractured geometry for 14 seconds, stabilizing dimensional rifts and materializing the Endless Cathedral’s broken nave bridge to The Mirror Wanderer.',
    ],
    tuning: 'Rift Step: 16 Mana · 7.5 u Blink · Reality Stitch: 24 Mana · 14s Stitched Geometry',
  },
  {
    id: 'dimensional_puzzles_memories',
    title: 'Dimensional Distortions & Hidden Memory Twist Triggers',
    summary: 'Each Act III space bends a different rule of perception while piecing together the protagonist’s true identity.',
    mechanics: [
      'Shifting Stars (Astral Grasslands): Overhead constellation stars silently drift along the sky dome whenever outside the camera’s forward cone.',
      'Time Loop (Dimension B): Every 14 seconds a chime ripples through the Forgotten Village, shifting houses slightly while NPCs repeat looping dialogue.',
      '3 Memory Echoes: Interacting with glowing memory prisms uncovers the twist—the Wanderer was the celestial apprentice who fractured dreams from reality and birthed The Hollow Gaze.',
      'Watching Cathedral Statues (Dimension C): Stone guardian eyes continuously track the Wanderer across the ceilingless nave.',
    ],
    tuning: '14s Village Loop · 3 Identity Memory Echoes · Continuous Statue Eye Tracking',
  },
  {
    id: 'mirror_wanderer_ai',
    title: 'Act III Boss — The Mirror Wanderer Spell-Mirroring AI',
    summary: 'Your own arsenal turned against you inside the Endless Cathedral.',
    mechanics: [
      'Inspects the player’s unlocked spellbook dynamically and retaliates with corrupted crimson/void variants: Corrupted Ember Volley, Crimson Frost Shatter, Void Starfall pillars, and Shadow Rift Step teleportation.',
      'Also mirrors recent player casts—casting Ember Spark or Starfall provokes a dark counter-cast with readable 0.9s telegraph rings.',
      'Defeating The Mirror Wanderer drops the Celestial Key and confirms that The Hollow Gaze is using your scattered memories to puppet the Moon and Sun.',
    ],
    tuning: '420 HP · Dynamic Spell-Book Mirroring · Drops Celestial Key',
  },
];

export const ACT_IV_WORLD_BREAKDOWN: RegionBreakdown[] = [
  {
    id: 'ashen_horizon',
    name: 'Region 10 — The Ashen Horizon',
    tagline: 'Shattered amalgam of earlier lands beneath watching Sun and Moon.',
    palette: ['Charred Plum #170A18', 'Smoldering Ember #E84A27', 'Survivor Amber #F2B25C', 'Void Violet #8F52FF'],
    lightingAndSky:
      'Fractured crimson-indigo twilight split by luminous sky-rifts; both the watching Moon and burning Sun loom overhead while floating mountain shards and burnt woods drift above a corrupted river.',
    landmarks: [
      'Ashen Survivors’ Refuge — campfire sanctuary populated dynamically by surviving NPCs (Hollowbrook Elder, Blue Hermit, Brannick Ironveil, River Seer) based on earlier village trust & rescue deeds',
      'Celestial Heart Altar — twin Moon-and-Sun pedestal where uniting the Lunar Heart and Solar Heart opens the portal to The Eye Beyond',
      'Shattered Highlands & Burnt Woods — floating jagged crags, charred hollow trunks, and ash-choked ruins',
    ],
    encounters: [
      'Ember Knights, Moon-Cursed Skeletons, Corrupted Trolls, Astral Dark Mages',
    ],
    bossOrKeyReward: 'Key Objective: Gather survivor blessings, conquer Moon & Sun realms, and unite both Hearts at the Altar',
  },
  {
    id: 'moons_kingdom',
    name: 'Region 11 — The Moon’s Kingdom',
    tagline: 'Dreamlike silver forests and floating temples suspended inside the Moon’s dream.',
    palette: ['Lunar Indigo #090D24', 'Dream Silver #AEE6FF', 'Bioluminescent Cyan #38E8FF', 'Pale Violet #7E62FF'],
    lightingAndSky:
      'Translucent midnight-blue dome washed in silver moonlight; mirrored lakes, floating marble staircases, pale silver pines, and shifting floating island platforms circling a celestial temple.',
    landmarks: [
      'Silver Dream Forest & Moonlit Mirrors — luminous pale trunks surrounding reflective lunar pools',
      'Floating Celestial Staircases — drifting marble paths leading toward the Moon’s sanctuary',
      'Dream-Shifting Arena Platforms — floating lunar islands that drift and shift during the boss encounter',
    ],
    encounters: [
      'Moon-Cursed Guardians & Memory Illusions summoned mid-battle',
    ],
    bossOrKeyReward: 'Boss 1: The Hollow Moon (480 HP) → Reveals it tried to protect Gridd before its memories were consumed; drops the Lunar Heart (Key 5)',
  },
  {
    id: 'sunken_heaven',
    name: 'Region 12 — The Sunken Heaven',
    tagline: 'Aggressive, unstable solar realm of melted temples and celestial machinery.',
    palette: ['Scorched Umber #26120C', 'Blinding Gold #FFE066', 'Molten Ember #FF6A1A', 'Dark Bronze #4F2A16'],
    lightingAndSky:
      'Overexposed distorted daylight flickering between amber haze and blinding solar flares; rotating brass-and-gold celestial machinery and melted colonnades surround an incandescent furnace dais.',
    landmarks: [
      'Melted Solar Colonnade — slumping golden pillars fused by runaway sunlight',
      'Giant Celestial Machinery — massive spinning astrolabe rings grinding through heat waves',
      'Incandescent Furnace Dais — unstable solar platform where time accelerates during boss surges',
    ],
    encounters: [
      'Ember Knights & Burning Celestial Fragments',
    ],
    bossOrKeyReward: 'Boss 2: The Hollow Sun (520 HP) → Reveals it tried to burn away The Hollow Gaze by consuming the world; drops the Solar Heart (Key 6)',
  },
  {
    id: 'the_eye_beyond',
    name: 'True Final Region — The Eye Beyond',
    tagline: 'Impossible realm of distorted world echoes orbiting an enormous watching Eye.',
    palette: ['Abyssal Void #070412', 'Hollow Crimson #E62E4D', 'Lunar Cyan #4EEFFF', 'Solar Gold #FFB642'],
    lightingAndSky:
      'Starless fractured abyss ringed by floating world fragments echoing Whispering Woods, Hollowbrook Village, and the Castle of Hollow Kings—all revolving around the colossal pupil of The Hollow Gaze.',
    landmarks: [
      'Echo of Whispering Woods, Echo of Hollowbrook, & Echo of Hollow Kings — suspended memory dioramas orbiting the arena',
      'Fracturable Void Chasms — arena geometry that splits apart in Phase 2, demanding Reality Stitch (4) and Rift Step (3)',
      'Collapsing Celestial Core — blazing center where all 6 spells plus Lunar & Solar Hearts clash in Phase 3',
    ],
    encounters: [
      'Phase 1: Memory Illusions of past foes · Phase 2: Reality Fractures · Phase 3: Full Core Collapse',
    ],
    bossOrKeyReward: 'Final Boss: The Hollow Gaze (750 HP · 3 Phases) → Defeating it ends The Last Dream and restores the sky of Gridd',
  },
];

export const ACT_IV_SYSTEMS_SPEC: SystemSpec[] = [
  {
    id: 'trust_survivors',
    title: 'Cross-Act Survivor Carry-Forward (The Ashen Horizon)',
    summary: 'Earlier village trust and rescue deeds physically determine who survives to aid you before the finale.',
    mechanics: [
      'Villager Trust >= 35% brings the Hollowbrook Elder to the Ashen Refuge, gifting Pale Dew Vials before each boss attempt.',
      'Villager Trust >= 70% brings Blacksmith Brannick Ironveil (free instant armor restoration & forge access) plus the Blue Hermit and River Seer, whose combined blessing boosts Mana regeneration.',
      'All surviving allies speak directly about the broken sky and your true identity as the celestial apprentice.',
    ],
    tuning: 'Up to 4 Surviving Allies · Trust Thresholds 35% / 70%',
  },
  {
    id: 'lunar_solar_hearts',
    title: 'Endgame Relics — Lunar Heart (5) & Solar Heart (6)',
    summary: 'Claimed from The Hollow Moon and The Hollow Sun to unlock The Eye Beyond and counter Phase 3 of The Hollow Gaze.',
    mechanics: [
      'Lunar Heart (Key 5 · 10s CD · 0 Mana): Unleashes a silver dream pulse that slows all nearby enemies and bosses by 55% for 5 seconds while restoring +35 HP and +30 Mana.',
      'Solar Heart (Key 6 · 10s CD · 0 Mana): Erupts in a golden solar nova dealing 75 radiant damage in a 10-unit radius, vaporizing enemy projectiles and shattering Hollow Gaze core shields.',
      'Combining both Hearts at the Celestial Heart Altar in The Ashen Horizon permanently opens the rift to The Eye Beyond.',
    ],
    tuning: 'Lunar Heart: 5s Dream-Slow + 35 HP/30 Mana · Solar Heart: 75 AoE Nova + Projectile Clear',
  },
  {
    id: 'hollow_moon_sun_bosses',
    title: 'Dual Celestial Boss Mechanics — The Hollow Moon & The Hollow Sun',
    summary: 'Two contrasting endgame spectacles testing movement, spells, and spatial awareness.',
    mechanics: [
      'The Hollow Moon (480 HP): Giant hovering expressive lunar visage casting crescent lunar volleys, gravity-pull tethers, memory illusion summons, and shifting floating arena islands.',
      'The Hollow Sun (520 HP): Colossal blazing furnace launching expanding solar explosions, brief blinding golden light flares, heat-wave rings, time-accelerated dash bursts, and falling solar beams.',
    ],
    tuning: 'Hollow Moon: 480 HP · Dream Illusions + Gravity · Hollow Sun: 520 HP · Solar Flares + Time Surge',
  },
  {
    id: 'hollow_gaze_phases',
    title: '3-Phase Final Boss State Machine — The Hollow Gaze',
    summary: 'A 750 HP multi-phase finale uniting every Act I–IV spell and both Celestial Hearts.',
    mechanics: [
      'Phase 1 — The Forgotten (100%–67% HP): Summons memory illusions of past Gridd enemies (Corrupted Wolves, Void Knights) while firing sweeping crimson gaze bolts.',
      'Phase 2 — The Unmaking (66%–34% HP): Fractures the arena floor with glowing void fissures—use Reality Stitch (4) to knit safe walkways and Rift Step (3) to blink past Void Starfall pillars.',
      'Phase 3 — The Last Dream (33%–0% HP): Collapsing celestial core accelerates attacks with dual lunar-solar volleys and rapid sky beams; combine Lunar Heart (5) dream-slow, Solar Heart (6) nova, Starfall (1), and Frost Veil (G) to shatter The Hollow Gaze forever.',
    ],
    tuning: '750 HP · Phase Transitions at 66% & 33% · Uses All 6 Spells + Both Hearts',
  },
];

export const STAGE_5_PREMISE = {
  title: 'Stage 5: Core Systems, Endings & World Polish',
  themeShift: 'Master RPG State, Ironbound Guild Tiers I–VI, Dynamic Atmosphere & 4 Branching Endings',
  openingHook:
    'Unifies Acts I–IV into a cohesive dark-fantasy RPG loop: 4 magic schools, 8 equipment slots across 6 rarities, 4 Ironbound Guild blacksmiths, 6 randomized village threats with 5 trust tiers, live day/night & weather atmosphere, and 4 branching endings.',
  voiceWarning: '“What you saved, forged, remembered, and forgave decides which dream wakes Gridd.”',
  mythicFinale:
    'Completing all 6 mage encounters (including optional mages Keeper of Ash & The Unwritten), unearthing celestial vaults, earning high village trust across territories, and recovering all 4 protagonist memory fragments unlocks Secret Ending — The First Dream, revealing The Hollow Gaze as Gridd’s forgotten imagination.',
};

export const STAGE_5_SYSTEMS_SPEC: SystemSpec[] = [
  {
    id: 'master_magic_gear',
    title: '4 Magic Schools, Optional Mages & 8-Slot Equipment System',
    summary: 'Complete build customization spanning Elemental, Cosmic, Shadow, and Reality schools plus 6 rarity tiers.',
    mechanics: [
      '4 Schools & 7 Spells: Elemental (Ember Spark, Frost Veil), Cosmic (Starfall, Gravity Thread), Shadow (Rift Step, optional Keeper of Ash Shadow Veil [Key 7]), Reality (Reality Stitch / The Unwritten Mastery).',
      '8 Equipment Slots: Main Weapon, Secondary Weapon, Head, Chest, Legs, Gloves, Magical Accessory, Spell Focus spanning all 7 weapon categories (Sword, Greatsword, Dagger, Hammer, Spear, Staff, Ancient Relic).',
      '6 Rarity Tiers (Common → Celestial) with live 3D visual evolution & unique passives: Moonfall Greatsword, Ashen King’s Armor (ember thorns), Voidwalker Boots (-35% Rift CD), Starless Crown (+40% Mana Regen), Celestial Aegis (+3s Frost Veil).',
    ],
    tuning: '4 Schools · 8 Slots · 7 Weapon Classes · 6 Rarities · Live 3D Mesh Evolution',
  },
  {
    id: 'ironbound_guild_loop',
    title: 'Ironbound Guild — 4 Smiths & Tiers I–VI Crafting Loop',
    summary: 'Four specialized smiths forge and evolve gear from Iron/Wood up to Celestial Heart resonance.',
    mechanics: [
      'Brannick Ironveil (Tiers I–IV blades & spears), Mira Ashhand (Ember hammers, Mistveil daggers, astrolabe staffs), Old Torven (armor tiers, repairs, Ashen King’s Armor, Voidwalker Boots), The Nameless Smith (Tiers V–VI Celestial relics).',
      'Tiers I–VI progression: Iron/Wood → Ancient Iron → Moonstone → Ember Ore → Void Crystal → Celestial Hearts.',
      'Village Trust Tiers unlock 50% repair discounts (Tier 1), Secret Guild Shop & Celestial recipes (Tier 2), and free repairs forever (Tier 3+).',
    ],
    tuning: '4 Blacksmiths · Tiers I–VI · Secret Trust Shop · Live Repair Mechanics',
  },
  {
    id: 'trust_threats_world',
    title: '6 Village Threats, 5 Trust Tiers & Living Atmosphere',
    summary: 'Multi-village trust (0–100) and real-time weather/time-of-day shifts give Gridd eerie presence between fights.',
    mechanics: [
      '6 Randomized Threats with Warning States: Skeleton Siege, Troll Raid, Dark Mage Incident, Nocturnal Curse, Hollow Fog, and Emberfall.',
      '5 Trust Tiers across Hollowbrook, Mistveil Riverfolk & Thornwatch: 0 Stranger, 1 Recognized, 2 Trusted, 3 Guardian, 4 Legend.',
      'Live Day/Night cycle (Dawn, Dusk, Midnight, Eclipse), 3D weather particles (Fog, Rain, Celestial Storm, Ashfall), Ancient Fast-Travel Shrines, and quiet audio cues (footsteps, distant bells, whispered forgotten name).',
    ],
    tuning: '6 Threat Types · 5 Trust Tiers · 5 Weather Modes · 16 Fast-Travel Shrines',
  },
  {
    id: 'four_endings_evaluator',
    title: 'All Four Endings & World-State Evaluator',
    summary: 'Deterministic ending evaluator inspects boss kills, Hearts, 6 mages, village trust, records, and memory fragments.',
    mechanics: [
      'Ending I — The Restored Dream: Defeat The Hollow Gaze & unite both Lunar and Solar Hearts to restore balance.',
      'Ending II — The Eternal Dawn: Elevate the Solar Heart alone—endless golden daylight and frozen time.',
      'Ending III — The Eternal Night: Elevate the Lunar Heart alone—endless silver dream where nothing alters.',
      'Secret Ending — The First Dream: All 6 mages met + 4 celestial records/vaults + high trust (75%+) in 2+ villages + all 4 memory fragments → reveals The Hollow Gaze as Gridd’s forgotten imagination and opens Dream Cycle II.',
    ],
    tuning: '4 Branching Endings · Deterministic Evaluator · Replayable Dream Cycle II Loop',
  },
];

export const STAGE_5_MASTER_SCHEMA_JSON = `{
  "playerState": {
    "dreamCycle": 1,
    "region": "ashen_horizon",
    "stats": { "attackPower": 82, "maxHp": 215, "maxMana": 155, "damageReduction": 0.42 },
    "spells": {
      "elemental": ["ember_spark", "frost_veil"],
      "cosmic": ["starfall", "gravity_thread"],
      "shadow": ["rift_step", "shadow_veil"],
      "reality": ["reality_stitch"]
    },
    "equippedGear": {
      "main_weapon": "moonfall_greatsword",
      "secondary_weapon": "celestial_aegis",
      "head": "starless_crown",
      "chest": "ashen_kings_armor",
      "legs": "voidwalker_boots",
      "gloves": "ironbound_gauntlets",
      "magical_accessory": "celestial_pendant",
      "spell_focus": "hermit_ember_staff"
    }
  },
  "worldState": {
    "timeOfDay": "midnight",
    "weather": "ashfall",
    "villageTrust": { "hollowbrook": 85, "mistveil_landing": 75, "thornwatch_outpost": 80 },
    "trustTier": "Tier 3 · Guardian (65–89)",
    "activeThreat": { "id": "emberfall", "phase": "warning", "trustReward": 25 }
  },
  "endingFlags": {
    "defeatedHollowGaze": true,
    "hasLunarHeart": true,
    "hasSolarHeart": true,
    "metMages": ["blue_hermit", "river_seer", "starless_one", "broken_twin", "keeper_of_ash", "the_unwritten"],
    "celestialRecords": ["royal_memory_fragment", "celestial_key", "observatory_vault", "castle_secret"],
    "collectedMemories": ["memory_apprentice", "memory_experiment", "memory_puppets", "memory_first_dream"]
  }
}`;

