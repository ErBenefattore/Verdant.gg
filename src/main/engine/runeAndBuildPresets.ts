import { findChampionMetaById, findChampionMetaByName, SUMMONER_SPELLS } from '../../shared/champions';
import type {
  BuildItemEntry,
  GenericBuildPlan,
  Role,
  RuneBuildPreset,
  SummonerSpellInfo,
  TeamCompSummary,
} from '../../shared/types';
import type { DataDragonService } from '../services/ddragon';

// Official Riot Runes Reforged Tree & Perk IDs
const STYLE = {
  PRECISION: 8000,
  DOMINATION: 8100,
  SORCERY: 8200,
  INSPIRATION: 8300,
  RESOLVE: 8400,
} as const;

const SHARD = {
  ADAPTIVE: 5008,
  ATTACK_SPEED: 5005,
  ABILITY_HASTE: 5007,
  MOVE_SPEED: 5010,
  HEALTH_FLAT: 5011,
  HEALTH_SCALING: 5001,
  TENACITY: 5013,
} as const;

const FALLBACK_RUNE_NAMES: Record<number, string> = {
  8000: 'Precision',
  8100: 'Domination',
  8200: 'Sorcery',
  8300: 'Inspiration',
  8400: 'Resolve',
  // Keystones
  8005: 'Press the Attack',
  8008: 'Lethal Tempo',
  8010: 'Conqueror',
  8021: 'Fleet Footwork',
  8112: 'Electrocute',
  8128: 'Dark Harvest',
  9923: 'Hail of Blades',
  8214: 'Summon Aery',
  8229: 'Arcane Comet',
  8230: 'Phase Rush',
  8437: 'Grasp of the Undying',
  8439: 'Aftershock',
  8369: 'First Strike',
  // Precision minor
  9101: 'Absorb Life',
  9111: 'Triumph',
  8009: 'Presence of Mind',
  9104: 'Legend: Alacrity',
  9105: 'Legend: Haste',
  9103: 'Legend: Bloodline',
  8014: 'Coup de Grace',
  8017: 'Cut Down',
  8299: 'Last Stand',
  // Domination minor
  8126: 'Cheap Shot',
  8139: 'Taste of Blood',
  8143: 'Sudden Impact',
  8138: 'Eyeball Collection',
  8140: 'Grisly Mementos',
  8135: 'Treasure Hunter',
  8105: 'Relentless Hunter',
  8106: 'Ultimate Hunter',
  // Sorcery minor
  8224: 'Axiom Arcanist',
  8226: 'Manaflow Band',
  8275: 'Nimbus Cloak',
  8210: 'Transcendence',
  8234: 'Celerity',
  8233: 'Absolute Focus',
  8237: 'Scorch',
  8232: 'Waterwalking',
  8236: 'Gathering Storm',
  // Resolve minor
  8446: 'Demolish',
  8463: 'Font of Life',
  8401: 'Shield Bash',
  8429: 'Conditioning',
  8444: 'Second Wind',
  8473: 'Bone Plating',
  8451: 'Overgrowth',
  8453: 'Revitalize',
  8242: 'Unflinching',
  // Inspiration minor
  8304: 'Magical Footwear',
  8321: 'Cash Back',
  8345: 'Biscuit Delivery',
  8313: 'Triple Tonic',
  8347: 'Cosmic Insight',
  8410: 'Approach Velocity',
  // Shards
  5008: 'Adaptive Force',
  5005: 'Attack Speed',
  5007: 'Ability Haste',
  5010: 'Move Speed',
  5011: 'Health',
  5001: 'Scaling HP',
  5013: 'Tenacity',
};

interface RawPresetTemplate {
  title: string;
  playstyleTag: string;
  matchupNote: string;
  primaryStyleId: number;
  subStyleId: number;
  perks: [number, number, number, number, number, number, number, number, number];
  defaultSecondarySpellId: number; // Paired with Flash (or Smite if Jungle)
  summonerReason: string;
  starter: Array<{ id: number; name: string; gold: number }>;
  boots: { id: number; name: string; gold: number };
  core: Array<{ id: number; name: string; gold: number; reason: string }>;
  situational: Array<{ id: number; name: string; gold: number; tag: string; trigger: string }>;
}

const CORE_POOL_PRESETS: Record<string, [RawPresetTemplate, RawPresetTemplate, RawPresetTemplate]> = {
  yasuo: [
    {
      title: 'Lethal Tempo Skirmisher',
      playstyleTag: 'DPS Carry',
      matchupNote: 'Standard melee/extended skirmish setup with rapid Q cooldown cap.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8008, 9101, 9104, 8299, 8473, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 14, // Ignite
      summonerReason: 'Kill pressure in 1v1 all-ins and anti-heal during early duels',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3006, name: "Berserker's Greaves", gold: 1100 },
      core: [
        { id: 3153, name: 'Blade of the Ruined King', gold: 3200, reason: '1-item duel spike + sustain + slow' },
        { id: 6673, name: 'Immortal Shieldbow', gold: 3000, reason: '50% crit + Lifeline shield into burst' },
        { id: 3031, name: 'Infinity Edge', gold: 3600, reason: '100% crit damage spike' },
      ],
      situational: [
        { id: 3033, name: 'Mortal Reminder', gold: 3200, tag: 'Anti-Heal + Pen', trigger: 'Enemy healing + armor stacking' },
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Anti-AD Burst', trigger: 'Heavy AD assassins/bruisers' },
        { id: 3091, name: "Wit's End", gold: 2800, tag: 'Anti-AP + Tenacity', trigger: 'Heavy magic damage + CC' },
      ],
    },
    {
      title: 'Fleet Poke Sustain',
      playstyleTag: 'Anti-Poke',
      matchupNote: 'Survive oppressive ranged/mage lanes and scale cleanly to 2-item crit.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8021, 9101, 9104, 8299, 8444, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Free lane resets against poke mages and side-lane map tempo',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3006, name: "Berserker's Greaves", gold: 1100 },
      core: [
        { id: 6672, name: 'Kraken Slayer', gold: 3100, reason: 'Fast waveclear + three-hit trade bursts' },
        { id: 6673, name: 'Immortal Shieldbow', gold: 3000, reason: 'Survive mage burst rotations' },
        { id: 3031, name: 'Infinity Edge', gold: 3600, reason: 'Late-game crit scaling' },
      ],
      situational: [
        { id: 3026, name: 'Guardian Angel', gold: 3200, tag: 'Revive', trigger: 'Protect bounty in teamfights' },
        { id: 3156, name: 'Maw of Malmortius', gold: 3100, tag: 'Magic Shield', trigger: 'Fed enemy AP burst' },
        { id: 3033, name: 'Mortal Reminder', gold: 3200, tag: 'Anti-Heal', trigger: 'High enemy sustain' },
      ],
    },
    {
      title: 'Grasp Bruiser Yasuo',
      playstyleTag: 'Short-Trade Tanky',
      matchupNote: 'Best into melee bruisers & assassins where short Grasp Q-pokes win lane.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.PRECISION,
      perks: [8437, 8446, 8473, 8451, 9111, 9104, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 3, // Exhaust
      summonerReason: 'Shutdown all-in assassins and melee duelists in mid-game skirmishes',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3153, name: 'Blade of the Ruined King', gold: 3200, reason: 'Shreds bruiser HP pools' },
        { id: 6631, name: 'Stridebreaker', gold: 3300, reason: 'Extra HP + stickiness + waveclear' },
        { id: 6673, name: 'Immortal Shieldbow', gold: 3000, reason: 'Shield + crit conversion' },
      ],
      situational: [
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Bruiser Sustain', trigger: 'Extended melee brawls' },
        { id: 3031, name: 'Infinity Edge', gold: 3600, tag: 'Crit Cap', trigger: 'Need carry damage output' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-AD Heal', trigger: 'Full AD auto-attacking enemy team' },
      ],
    },
  ],

  darius: [
    {
      title: 'Conqueror Ghost Juggernaut',
      playstyleTag: 'All-In Bruiser',
      matchupNote: 'Classic Noxian Might snowball setup with Nimbus Cloak + Celerity chase.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.SORCERY,
      perks: [8010, 9111, 9104, 8299, 8275, 8234, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 6, // Ghost
      summonerReason: 'Essential for sticking on targets to reach 5 Hemorrhage stacks',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 6631, name: 'Stridebreaker', gold: 3300, reason: 'AoE slow guarantees outer-Q and chase' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Anti-burst shield + Tenacity to get resets' },
        { id: 3742, name: "Dead Man's Plate", gold: 2900, reason: 'Roam speed + slow resist + armor' },
      ],
      situational: [
        { id: 4401, name: 'Force of Nature', gold: 2800, tag: 'Anti-AP Speed', trigger: 'Multiple AP threats or Liandry burn' },
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Reset Sustain', trigger: 'Snowballing against heavy AD' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal Armor', trigger: 'Enemy healing bruisers/ADCs' },
      ],
    },
    {
      title: 'Conqueror Resolve Frontline',
      playstyleTag: 'Durable Lane',
      matchupNote: 'Use into tough melee burst trades (Renekton/Riven/Jax) with Bone Plating.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8010, 9111, 9104, 8299, 8473, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 6, // Ghost
      summonerReason: 'Ghost remains mandatory for teamfight target access',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3111, name: "Mercury's Treads", gold: 1300 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'Massive Spellblade W burst + tower shred' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Massive shield for frontline survivability' },
        { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, reason: 'Hybrid resists for long 5v5 brawls' },
      ],
      situational: [
        { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-Crit', trigger: 'Enemy crit ADC + Yasuo/Yone' },
        { id: 2504, name: 'Kaenic Rookern', gold: 2900, tag: 'Anti-Magic Burst', trigger: 'Heavy AP burst mages' },
        { id: 6609, name: 'Chempunk Chainsword', gold: 3100, tag: 'Grievous Wounds', trigger: 'High enemy healing comp' },
      ],
    },
    {
      title: 'Phase Rush Anti-Kite',
      playstyleTag: 'Mobility Tech',
      matchupNote: 'Best into ranged top laners or heavy slow comps (Ashe, Kayle, Nasus, Vayne).',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.RESOLVE,
      perks: [8230, 8275, 8234, 8236, 8444, 8242, SHARD.ATTACK_SPEED, SHARD.MOVE_SPEED, SHARD.TENACITY],
      defaultSecondarySpellId: 6, // Ghost
      summonerReason: 'Double speed amp with Nimbus Cloak + Ghost breaks kite comps',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3009, name: 'Boots of Swiftness', gold: 1000 },
      core: [
        { id: 6631, name: 'Stridebreaker', gold: 3300, reason: 'Fast 3-hit Phase Rush proc + slow' },
        { id: 3742, name: "Dead Man's Plate", gold: 2900, reason: 'Gap-close velocity + slow resist' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Survive ranged focus fire' },
      ],
      situational: [
        { id: 4401, name: 'Force of Nature', gold: 2800, tag: 'AP + MS', trigger: 'AP kite mages' },
        { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-ADC', trigger: 'Fed enemy marksman' },
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Bleed Mitigation', trigger: 'Burst dive comps' },
      ],
    },
  ],

  camille: [
    {
      title: 'Grasp Sheen Duelist',
      playstyleTag: 'Short-Trade',
      matchupNote: 'Dominant laning setup — proc Grasp + Shield Bash on Q2 true damage trades.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.INSPIRATION,
      perks: [8437, 8401, 8473, 8451, 8304, 8345, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Side-lane pressure and cross-map flank Teleports',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'Mandatory Q2 true-damage Spellblade spike' },
        { id: 3074, name: 'Ravenous Hydra', gold: 3300, reason: 'Waveclear + lifesteal split-push pressure' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Survive diving the enemy carry' },
      ],
      situational: [
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Anti-AD Dive', trigger: 'Heavy physical damage' },
        { id: 3156, name: 'Maw of Malmortius', gold: 3100, tag: 'Anti-AP', trigger: 'High AP burst' },
        { id: 6609, name: 'Chempunk Chainsword', gold: 3100, tag: 'Anti-Heal', trigger: 'Enemy healing duelists' },
      ],
    },
    {
      title: 'Conqueror All-In Split',
      playstyleTag: 'Extended Duel',
      matchupNote: 'Best into tanks & bruisers (Sion, Cho, Ornn) where extended fights favor Q2.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8010, 9111, 9104, 8299, 8401, 8473, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 14, // Ignite
      summonerReason: 'Solo-kill pressure in lane + Grievous Wounds for 1v1 duels',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3111, name: "Mercury's Treads", gold: 1300 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'Core DPS + Sheen true damage' },
        { id: 3074, name: 'Ravenous Hydra', gold: 3300, reason: 'Sustain + rapid turret push' },
        { id: 3161, name: 'Spear of Shojin', gold: 3100, reason: 'Hyper-low Q/E cooldowns in extended duels' },
      ],
      situational: [
        { id: 3181, name: 'Hullbreaker', gold: 3000, tag: 'Split Siege', trigger: 'Uncontested side-lane win condition' },
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Survivability', trigger: 'Dive teamfights' },
        { id: 3026, name: 'Guardian Angel', gold: 3200, tag: 'Late Insurance', trigger: 'Decisive Baron/Elder dives' },
      ],
    },
    {
      title: 'Fleet Anti-Range Mobility',
      playstyleTag: 'Ranged Counter',
      matchupNote: 'Sustain through ranged top poke (Teemo, Gnar, Quinn) until Trinity spike.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8021, 9101, 9104, 8014, 8444, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Matches lane tempo and guarantees CS scaling against bullies',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'One-combo burst once you land E' },
        { id: 3748, name: 'Titanic Hydra', gold: 3300, reason: 'Auto-reset burst + high HP pool' },
        { id: 6610, name: 'Sundered Sky', gold: 3100, reason: 'Sustain + burst on E engage' },
      ],
      situational: [
        { id: 3156, name: 'Maw of Malmortius', gold: 3100, tag: 'AP Shield', trigger: 'AP top/mid poke' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Anti-Burst', trigger: 'Heavy enemy focus' },
        { id: 3026, name: 'Guardian Angel', gold: 3200, tag: 'Revive', trigger: 'Late-game pick plays' },
      ],
    },
  ],

  diana: [
    {
      title: 'Conqueror AP Bruiser',
      playstyleTag: 'Skirmish Bruiser',
      matchupNote: 'High clear speed + sustained teamfight DPS with Nashor + Liandry/Riftmaker.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.INSPIRATION,
      perks: [8010, 9111, 9104, 8014, 8304, 8347, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport (overridden to Smite in Jungle)
      summonerReason: 'Map pressure in lane or Smite objective control in Jungle',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3020, name: "Sorcerer's Shoes", gold: 1100 },
      core: [
        { id: 3115, name: "Nashor's Tooth", gold: 3000, reason: 'Fastest clear + massive passive DPS' },
        { id: 6653, name: "Liandry's Torment", gold: 3000, reason: 'HP + % max health burn in multi-man R' },
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, reason: 'Stasis after multi-man Moonfall engage' },
      ],
      situational: [
        { id: 4633, name: 'Riftmaker', gold: 3100, tag: 'Omnivamp Bruiser', trigger: 'Long fights vs melee comps' },
        { id: 3137, name: 'Cryptbloom', gold: 2850, tag: 'Magic Pen + Heal', trigger: 'Enemy stacking MR' },
        { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'Anti-Heal', trigger: 'High enemy healing' },
      ],
    },
    {
      title: 'Electrocute One-Shot',
      playstyleTag: 'AP Assassin',
      matchupNote: 'Explode squishy backlines (Lux, Jinx, Syndra) with Q-E-W-R burst.',
      primaryStyleId: STYLE.DOMINATION,
      subStyleId: STYLE.SORCERY,
      perks: [8112, 8143, 8140, 8135, 8233, 8237, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 14, // Ignite
      summonerReason: 'Level 3 & 6 lethal burst breakpoint against squishy mid laners',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3020, name: "Sorcerer's Shoes", gold: 1100 },
      core: [
        { id: 3100, name: 'Lich Bane', gold: 3200, reason: 'Instant Q-E-AA burst + roam move speed' },
        { id: 4645, name: 'Shadowflame', gold: 3200, reason: 'Flat pen + crit execute on low-HP targets' },
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, reason: 'Buy time after diving backline' },
      ],
      situational: [
        { id: 3089, name: "Rabadon's Deathcap", gold: 3600, tag: 'Snowball Cap', trigger: 'Ahead and carrying damage' },
        { id: 3135, name: 'Void Staff', gold: 3000, tag: '40% Magic Pen', trigger: 'Enemy rushing Kaenic/Maw' },
        { id: 3102, name: "Banshee's Veil", gold: 3000, tag: 'Spellshield', trigger: 'Pick CC like Blitz/Morgana/Syndra' },
      ],
    },
    {
      title: 'Phase Rush Dive Tank',
      playstyleTag: 'Engage Utility',
      matchupNote: 'Frontline AP engage when your team lacks tankiness — dive, R, and disengage.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.RESOLVE,
      perks: [8230, 8226, 8210, 8232, 8401, 8429, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Flank teleports for objective Moonfall engages',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3111, name: "Mercury's Treads", gold: 1300 },
      core: [
        { id: 3152, name: 'Hextech Rocketbelt', gold: 2600, reason: 'Cheap HP + dash angle for 5-man R' },
        { id: 6653, name: "Liandry's Torment", gold: 3000, reason: 'HP + sustained AoE damage' },
        { id: 2502, name: 'Unending Despair', gold: 2800, reason: 'Tankiness + AoE healing in the middle of fights' },
      ],
      situational: [
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, tag: 'Stasis', trigger: 'Primary engage survivability' },
        { id: 8020, name: 'Abyssal Mask', gold: 2650, tag: 'MR + AP Amp', trigger: 'Multiple ally AP carries' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal Tank', trigger: 'Enemy AD heal threats' },
      ],
    },
  ],

  malzahar: [
    {
      title: 'Summon Aery Burn Control',
      playstyleTag: 'Consistent DPS',
      matchupNote: 'Best all-round setup — Aery procs twice per Malefic Visions (E) cast.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.INSPIRATION,
      perks: [8214, 8226, 8210, 8237, 8304, 8347, SHARD.ABILITY_HASTE, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Zero-risk Lost Chapter spike reset and side-lane wave control',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3158, name: 'Ionian Boots of Lucidity', gold: 900 },
      core: [
        { id: 2503, name: 'Blackfire Torch', gold: 2800, reason: 'Mana + AH + AoE burn on E & voidlings' },
        { id: 6653, name: "Liandry's Torment", gold: 3000, reason: 'Double-burn % max HP shred' },
        { id: 3116, name: "Rylai's Crystal Scepter", gold: 2600, reason: 'Perma-slow kiting on E + Voidlings' },
      ],
      situational: [
        { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'AoE Anti-Heal', trigger: 'Enemy healing comps (best applier)' },
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, tag: 'Anti-Dive', trigger: 'Assassins diving past passive shield' },
        { id: 3137, name: 'Cryptbloom', gold: 2850, tag: 'Magic Pen', trigger: 'Enemy building MR / QSS' },
      ],
    },
    {
      title: 'Arcane Comet Anti-Tank',
      playstyleTag: 'Tank Shred',
      matchupNote: 'Maximum scaling burn against immobile mages and 2+ frontline tanks.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.DOMINATION,
      perks: [8229, 8226, 8210, 8236, 8126, 8106, SHARD.ABILITY_HASTE, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Ultimate Hunter + Teleport maximizes Nether Grasp pick tempo',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3020, name: "Sorcerer's Shoes", gold: 1100 },
      core: [
        { id: 3118, name: 'Malignance', gold: 2700, reason: 'Lowest R cooldown + MR shred zone under suppression' },
        { id: 6653, name: "Liandry's Torment", gold: 3000, reason: 'Melts high-HP tanks' },
        { id: 3135, name: 'Void Staff', gold: 3000, reason: '40% Magic Pen against MR stackers' },
      ],
      situational: [
        { id: 3116, name: "Rylai's Crystal Scepter", gold: 2600, tag: 'Kite Slow', trigger: 'Immobile enemy bruisers' },
        { id: 3102, name: "Banshee's Veil", gold: 3000, tag: 'Double Shield', trigger: 'Long-range poke/hooks' },
        { id: 3089, name: "Rabadon's Deathcap", gold: 3600, tag: 'Max AP', trigger: 'Late-game damage scaling' },
      ],
    },
    {
      title: 'Spellbook / Anti-Assassin Safe',
      playstyleTag: 'Anti-Dive Lockdown',
      matchupNote: 'Survive Zed/Fizz/Akali/Katarina lanes and lock them down with Bone Plating.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.RESOLVE,
      perks: [8214, 8226, 8210, 8237, 8473, 8451, SHARD.ABILITY_HASTE, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 3, // Exhaust
      summonerReason: 'Exhaust neutralizes assassin all-ins pre-6 and in skirmishes',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3158, name: 'Ionian Boots of Lucidity', gold: 900 },
      core: [
        { id: 2503, name: 'Blackfire Torch', gold: 2800, reason: 'Instant wave shove to deny assassin roams' },
        { id: 3116, name: "Rylai's Crystal Scepter", gold: 2600, reason: 'HP + perma-slow to peel divers' },
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, reason: 'Hard counter to AD/AP burst dive' },
      ],
      situational: [
        { id: 6653, name: "Liandry's Torment", gold: 3000, tag: 'Burn DPS', trigger: 'Sustained teamfight damage' },
        { id: 3102, name: "Banshee's Veil", gold: 3000, tag: 'Anti-AP', trigger: 'AP assassin threat' },
        { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'Anti-Heal', trigger: 'Sustain bruisers/assassins' },
      ],
    },
  ],

  trundle: [
    {
      title: 'Lethal Tempo Split Monster',
      playstyleTag: 'Turret Shredder',
      matchupNote: 'Unmatched 1v1 stat-check and Demolish side-lane turret destruction.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8008, 9111, 9104, 8299, 8446, 8473, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 12, // Teleport (Smite in Jungle)
      summonerReason: 'Relentless side-lane split pressure and Teleport backdoors',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3074, name: 'Ravenous Hydra', gold: 3300, reason: 'Instant waveclear + huge W-boosted lifesteal' },
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'Q-Spellblade melts towers in seconds' },
        { id: 3181, name: 'Hullbreaker', gold: 3000, reason: '5-hit turret nuke + side-lane dueling stats' },
      ],
      situational: [
        { id: 3153, name: 'Blade of the Ruined King', gold: 3200, tag: 'Tank Shred', trigger: 'Enemy HP stackers (Sion/Cho/Mundo)' },
        { id: 3065, name: 'Spirit Visage', gold: 2700, tag: 'Heal Amp + MR', trigger: 'Enemy AP + amplifies R & Hydra heal' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Anti-Burst', trigger: 'Forced 5v5 teamfights' },
      ],
    },
    {
      title: 'Press the Attack Duelist',
      playstyleTag: 'Early Skirmish',
      matchupNote: 'Fast 3-hit Q-reset burst for early Jungle invades or squishy top lanes.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.INSPIRATION,
      perks: [8005, 9111, 9104, 8299, 8304, 8410, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 6, // Ghost (Smite in Jungle)
      summonerReason: 'Ghost + Approach Velocity on Pillar makes kiting impossible',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3111, name: "Mercury's Treads", gold: 1300 },
      core: [
        { id: 3153, name: 'Blade of the Ruined King', gold: 3200, reason: 'Fast PTA burst + move-speed steal' },
        { id: 3748, name: 'Titanic Hydra', gold: 3300, reason: 'Extra auto-reset + durable bruiser HP' },
        { id: 6662, name: 'Iceborn Gauntlet', gold: 2900, reason: 'Perma-slow + armor to lock targets down' },
      ],
      situational: [
        { id: 3091, name: "Wit's End", gold: 2800, tag: 'MR + Tenacity', trigger: 'Heavy AP + CC' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy healing duelists' },
        { id: 3065, name: 'Spirit Visage', gold: 2700, tag: 'Sustain Tank', trigger: 'AP threats' },
      ],
    },
    {
      title: 'Grasp Frontline Anti-Tank',
      playstyleTag: 'Tank Drain',
      matchupNote: 'Short trades + tanky teamfight utility when you must frontline and R enemy tanks.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.PRECISION,
      perks: [8437, 8446, 8444, 8453, 9111, 9104, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Macro split-push while staying durable enough to TP to objectives',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3748, name: 'Titanic Hydra', gold: 3300, reason: 'HP scaling + waveclear' },
        { id: 6662, name: 'Iceborn Gauntlet', gold: 2900, reason: 'AoE slow + armor' },
        { id: 3065, name: 'Spirit Visage', gold: 2700, reason: '+25% healing on Passive, W, and R' },
      ],
      situational: [
        { id: 3110, name: 'Frozen Heart', gold: 2500, tag: 'Anti-AS Armor', trigger: 'Auto-attack heavy enemy team' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Grievous Wounds', trigger: 'Enemy healing carries' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Shield', trigger: 'Burst survival' },
      ],
    },
  ],

  nasus: [
    {
      title: 'Fleet Footwork Safe Stacker',
      playstyleTag: 'Scale & Sustain',
      matchupNote: 'Safest lane sustain to stack Q freely into mid-game Raid Boss spike.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8021, 9111, 9105, 8299, 8444, 8451, SHARD.ABILITY_HASTE, SHARD.MOVE_SPEED, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 6, // Ghost
      summonerReason: 'Ghost + Wither guarantees melee uptime during Fury of the Sands',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3158, name: 'Ionian Boots of Lucidity', gold: 900 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'Huge Sheen Q spike + Ability Haste + MS' },
        { id: 3110, name: 'Frozen Heart', gold: 2500, reason: 'Cheap Armor + Mana + AH vs AD' },
        { id: 3065, name: 'Spirit Visage', gold: 2700, reason: 'Supercharges passive lifesteal + MR' },
      ],
      situational: [
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Tenacity Shield', trigger: 'Heavy CC/burst teamfights' },
        { id: 3742, name: "Dead Man's Plate", gold: 2900, tag: 'Anti-Kite MS', trigger: 'Ranged kite comps' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy healing carries' },
      ],
    },
    {
      title: 'Grasp Raid Boss',
      playstyleTag: 'Melee Bruiser',
      matchupNote: 'Best into melee tanks/bruisers where you can trade Grasp-Q stacks early.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.INSPIRATION,
      perks: [8437, 8446, 8429, 8451, 8304, 8410, SHARD.ABILITY_HASTE, SHARD.HEALTH_SCALING, SHARD.TENACITY],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Never miss cannon waves early and split-push opposite Baron/Dragon',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 6662, name: 'Iceborn Gauntlet', gold: 2900, reason: 'Sheen + Armor + AoE slow zone' },
        { id: 3065, name: 'Spirit Visage', gold: 2700, reason: 'Massive lifesteal amplifier' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Unkillable frontline juggernaut' },
      ],
      situational: [
        { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, tag: 'Hybrid Resists', trigger: 'Mixed enemy damage' },
        { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-Crit', trigger: 'Fed enemy crit ADC' },
        { id: 4401, name: 'Force of Nature', gold: 2800, tag: 'Anti-AP Speed', trigger: 'Heavy magic damage' },
      ],
    },
    {
      title: 'Phase Rush E-Max Anti-Bully',
      playstyleTag: 'Lane Neutralizer',
      matchupNote: 'Counter lane bullies (Darius, Teemo, Vayne) with E poke and Phase Rush escape.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.RESOLVE,
      perks: [8230, 8226, 8210, 8237, 8444, 8451, SHARD.ABILITY_HASTE, SHARD.MOVE_SPEED, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 6, // Ghost
      summonerReason: 'Run down ranged top laners at level 6 with Wither + Ghost',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3009, name: 'Boots of Swiftness', gold: 1000 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'Transition E-max poke into Q carry damage' },
        { id: 3742, name: "Dead Man's Plate", gold: 2900, reason: 'Slow resist + chase speed' },
        { id: 4401, name: 'Force of Nature', gold: 2800, reason: 'Magic resist + speed into AP bullies' },
      ],
      situational: [
        { id: 3110, name: 'Frozen Heart', gold: 2500, tag: 'Anti-AS', trigger: 'Vayne/Tryndamere/ADC' },
        { id: 3065, name: 'Spirit Visage', gold: 2700, tag: 'Heal Amp', trigger: 'Sustained fights' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Anti-Burst', trigger: 'Teamfight survival' },
      ],
    },
  ],

  sion: [
    {
      title: 'Grasp Colossal Tank',
      playstyleTag: 'Frontline Anchor',
      matchupNote: 'Infinite HP stacking with W passive + Overgrowth + Demolish tower pressure.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.INSPIRATION,
      perks: [8437, 8446, 8429, 8451, 8304, 8410, SHARD.ATTACK_SPEED, SHARD.HEALTH_SCALING, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Macro wave control, passive tempo resets, and cross-map flanks',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3068, name: 'Sunfire Aegis', gold: 2700, reason: 'Waveclear + AoE burn scaling with W HP' },
        { id: 2502, name: 'Unending Despair', gold: 2800, reason: 'Massive AoE drain healing in 5v5s' },
        { id: 2504, name: 'Kaenic Rookern', gold: 2900, reason: 'Giant magic shield scaling off bonus HP' },
      ],
      situational: [
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy healing carries/bruisers' },
        { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, tag: 'Late Resists', trigger: 'Multiply huge HP pool' },
        { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-Crit', trigger: 'Fed crit marksman' },
      ],
    },
    {
      title: 'Heartsteel Titanic Siege',
      playstyleTag: 'Split Juggernaut',
      matchupNote: 'Massive HP-to-AD conversion with Titanic Hydra + Demolish side-lane terror.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.PRECISION,
      perks: [8437, 8446, 8444, 8451, 9111, 9104, SHARD.ATTACK_SPEED, SHARD.HEALTH_SCALING, SHARD.TENACITY],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Relentless split-pushing and Teleport flank ults',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3009, name: 'Boots of Swiftness', gold: 1000 },
      core: [
        { id: 3084, name: 'Heartsteel', gold: 3000, reason: 'Infinite HP + massive proc damage' },
        { id: 3748, name: 'Titanic Hydra', gold: 3300, reason: 'Converts giant HP pool into AD + turret shred' },
        { id: 3181, name: 'Hullbreaker', gold: 3000, reason: 'Obliterates towers with Demolish' },
      ],
      situational: [
        { id: 6664, name: 'Hollow Radiance', gold: 2800, tag: 'MR Waveclear', trigger: 'AP top/mid threats' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Huge Shield', trigger: 'Scales absurdly with W + Heartsteel HP' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy sustain duelists' },
      ],
    },
    {
      title: 'Phase Rush / Anti-Bully',
      playstyleTag: 'Proxy & Escape',
      matchupNote: 'Escape deadly melee counters (Darius, Aatrox, Gwen) with E-Q-AA Phase Rush.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.RESOLVE,
      perks: [8230, 8226, 8234, 8236, 8446, 8444, SHARD.ABILITY_HASTE, SHARD.MOVE_SPEED, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Guarantees farm and tempo even in counter matchups',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3009, name: 'Boots of Swiftness', gold: 1000 },
      core: [
        { id: 6664, name: 'Hollow Radiance', gold: 2800, reason: 'Instant proxy waveclear + MR' },
        { id: 3068, name: 'Sunfire Aegis', gold: 2700, reason: 'Armor + skirmish burn' },
        { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, reason: 'Reliable late-game tankiness' },
      ],
      situational: [
        { id: 3110, name: 'Frozen Heart', gold: 2500, tag: 'Anti-AS', trigger: 'Attack-speed top/ADC threats' },
        { id: 2504, name: 'Kaenic Rookern', gold: 2900, tag: 'Anti-AP', trigger: 'Heavy AP damage' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Healing top/jungler' },
      ],
    },
  ],

  chogath: [
    {
      title: 'Grasp Feast Colossus',
      playstyleTag: 'Tank Frontline',
      matchupNote: 'Unkillable melee frontline — scale Feast stacks into Heartsteel & Unending Despair.',
      primaryStyleId: STYLE.RESOLVE,
      subStyleId: STYLE.INSPIRATION,
      perks: [8437, 8446, 8429, 8451, 8304, 8410, SHARD.ATTACK_SPEED, SHARD.HEALTH_SCALING, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Control top lane waves and Teleport to secure Dragon/Baron with R',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3084, name: 'Heartsteel', gold: 3000, reason: 'Synergizes directly with Feast HP & E % damage' },
        { id: 6664, name: 'Hollow Radiance', gold: 2800, reason: 'Fast waveclear + MR against AP' },
        { id: 2502, name: 'Unending Despair', gold: 2800, reason: 'Huge AoE tank sustain in extended fights' },
      ],
      situational: [
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal Armor', trigger: 'Enemy healing carries' },
        { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, tag: 'Resist Multiplier', trigger: 'Mixed damage late game' },
        { id: 3110, name: 'Frozen Heart', gold: 2500, tag: 'Anti-AS', trigger: 'Vayne/Jinx/heavy auto-attackers' },
      ],
    },
    {
      title: 'Arcane Comet AP Rupture',
      playstyleTag: 'AP Poke / Mid',
      matchupNote: 'Punish ranged/squishy lanes with guaranteed Comet procs on Q knockup.',
      primaryStyleId: STYLE.SORCERY,
      subStyleId: STYLE.RESOLVE,
      perks: [8229, 8226, 8210, 8237, 8444, 8451, SHARD.ABILITY_HASTE, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12, // Teleport
      summonerReason: 'Safe mana resets + objective Feast control',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3020, name: "Sorcerer's Shoes", gold: 1100 },
      core: [
        { id: 6657, name: 'Rod of Ages', gold: 2600, reason: 'AP + HP + Mana sustain in lane' },
        { id: 4633, name: 'Riftmaker', gold: 3100, reason: 'Converts Feast HP into bonus AP + omnivamp' },
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, reason: 'Armor + stasis for AP teamfights' },
      ],
      situational: [
        { id: 6653, name: "Liandry's Torment", gold: 3000, tag: 'Tank Burn', trigger: 'Enemy HP stackers' },
        { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'Anti-Heal', trigger: 'Enemy sustain comps' },
        { id: 3137, name: 'Cryptbloom', gold: 2850, tag: 'Magic Pen', trigger: 'Enemy stacking MR' },
      ],
    },
    {
      title: 'Hail of Blades E-Burst',
      playstyleTag: 'Surprise All-In',
      matchupNote: 'Rapid 3-hit Vorpal Spikes burst into Feast execute — crushes squishy top/mid picks.',
      primaryStyleId: STYLE.DOMINATION,
      subStyleId: STYLE.RESOLVE,
      perks: [9923, 8126, 8140, 8106, 8446, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 14, // Ignite
      summonerReason: 'Cheesy level 3-6 solo kill pressure into Feast threshold',
      starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
      boots: { id: 3009, name: 'Boots of Swiftness', gold: 1000 },
      core: [
        { id: 3152, name: 'Hextech Rocketbelt', gold: 2600, reason: 'Gap-close dash into instant W + E + R burst' },
        { id: 4633, name: 'Riftmaker', gold: 3100, reason: 'HP-to-AP conversion + extended fight vamp' },
        { id: 3742, name: "Dead Man's Plate", gold: 2900, reason: 'Chase speed to walk into Feast range' },
      ],
      situational: [
        { id: 2504, name: 'Kaenic Rookern', gold: 2900, tag: 'Anti-AP', trigger: 'Heavy AP enemy threats' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy healing bruisers' },
        { id: 3083, name: "Warmog's Armor", gold: 3100, tag: 'Siege Sustain', trigger: 'Poke comps' },
      ],
    },
  ],
};

function buildGenericFallbackTemplates(damage: 'AD' | 'AP' | 'HYBRID' | 'TANK'): [RawPresetTemplate, RawPresetTemplate, RawPresetTemplate] {
  if (damage === 'AP') {
    return [
      {
        title: 'Arcane Comet Standard AP',
        playstyleTag: 'Control Mage',
        matchupNote: 'Reliable poke and wave control with mana sustain.',
        primaryStyleId: STYLE.SORCERY,
        subStyleId: STYLE.INSPIRATION,
        perks: [8229, 8226, 8210, 8237, 8304, 8347, SHARD.ABILITY_HASTE, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
        defaultSecondarySpellId: 12,
        summonerReason: 'Map tempo and safe mana reset',
        starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
        boots: { id: 3020, name: "Sorcerer's Shoes", gold: 1100 },
        core: [
          { id: 2503, name: 'Blackfire Torch', gold: 2800, reason: 'Mana + AH + consistent burn' },
          { id: 6653, name: "Liandry's Torment", gold: 3000, reason: '% HP shred in teamfights' },
          { id: 3157, name: "Zhonya's Hourglass", gold: 3250, reason: 'Stasis survivability' },
        ],
        situational: [
          { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'Anti-Heal', trigger: 'High enemy healing' },
          { id: 3135, name: 'Void Staff', gold: 3000, tag: 'Magic Pen', trigger: 'Enemy MR stacking' },
          { id: 3102, name: "Banshee's Veil", gold: 3000, tag: 'Spellshield', trigger: 'Enemy pick CC' },
        ],
      },
      {
        title: 'Electrocute Burst Carry',
        playstyleTag: 'Burst AP',
        matchupNote: 'High kill pressure against squishy targets.',
        primaryStyleId: STYLE.DOMINATION,
        subStyleId: STYLE.SORCERY,
        perks: [8112, 8139, 8140, 8106, 8226, 8237, SHARD.ADAPTIVE, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
        defaultSecondarySpellId: 14,
        summonerReason: 'Early solo kill threat',
        starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
        boots: { id: 3020, name: "Sorcerer's Shoes", gold: 1100 },
        core: [
          { id: 3118, name: 'Malignance', gold: 2700, reason: 'Ultimate haste + MR shred' },
          { id: 4645, name: 'Shadowflame', gold: 3200, reason: 'Flat pen burst spike' },
          { id: 3089, name: "Rabadon's Deathcap", gold: 3600, reason: 'Peak AP damage scaling' },
        ],
        situational: [
          { id: 3157, name: "Zhonya's Hourglass", gold: 3250, tag: 'Defensive', trigger: 'Enemy AD dive' },
          { id: 3137, name: 'Cryptbloom', gold: 2850, tag: 'Pen + Utility', trigger: 'Enemy MR' },
          { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'Anti-Heal', trigger: 'Enemy healers' },
        ],
      },
      {
        title: 'Phase Rush Safe Scaling',
        playstyleTag: 'Anti-Dive',
        matchupNote: 'Stay safe against ganks and melee divers.',
        primaryStyleId: STYLE.SORCERY,
        subStyleId: STYLE.RESOLVE,
        perks: [8230, 8226, 8210, 8236, 8473, 8451, SHARD.ABILITY_HASTE, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
        defaultSecondarySpellId: 21,
        summonerReason: 'Defensive survival against burst lanes',
        starter: [{ id: 1056, name: "Doran's Ring", gold: 400 }],
        boots: { id: 3158, name: 'Ionian Boots of Lucidity', gold: 900 },
        core: [
          { id: 6657, name: 'Rod of Ages', gold: 2600, reason: 'Durable AP scaling' },
          { id: 3116, name: "Rylai's Crystal Scepter", gold: 2600, reason: 'HP + kiting slow' },
          { id: 3157, name: "Zhonya's Hourglass", gold: 3250, reason: 'Anti-burst stasis' },
        ],
        situational: [
          { id: 3102, name: "Banshee's Veil", gold: 3000, tag: 'Anti-AP', trigger: 'Heavy AP threats' },
          { id: 6653, name: "Liandry's Torment", gold: 3000, tag: 'Tank Burn', trigger: 'Enemy tanks' },
          { id: 3135, name: 'Void Staff', gold: 3000, tag: 'Penetration', trigger: 'High enemy MR' },
        ],
      },
    ];
  }

  if (damage === 'TANK') {
    return [
      {
        title: 'Grasp Frontline Anchor',
        playstyleTag: 'Core Tank',
        matchupNote: 'Durable frontline engagement and scaling HP.',
        primaryStyleId: STYLE.RESOLVE,
        subStyleId: STYLE.INSPIRATION,
        perks: [8437, 8446, 8429, 8451, 8304, 8410, SHARD.ATTACK_SPEED, SHARD.HEALTH_SCALING, SHARD.HEALTH_SCALING],
        defaultSecondarySpellId: 12,
        summonerReason: 'Objective flank Teleports',
        starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
        boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
        core: [
          { id: 3068, name: 'Sunfire Aegis', gold: 2700, reason: 'Waveclear + armor burn' },
          { id: 2502, name: 'Unending Despair', gold: 2800, reason: 'Sustained teamfight healing' },
          { id: 2504, name: 'Kaenic Rookern', gold: 2900, reason: 'Anti-AP magic shield' },
        ],
        situational: [
          { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy healing carries' },
          { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, tag: 'Mixed Resists', trigger: 'Balanced enemy damage' },
          { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-Crit', trigger: 'Crit marksman threat' },
        ],
      },
      {
        title: 'Aftershock Hard Engage',
        playstyleTag: 'CC Initiator',
        matchupNote: 'Burst resistances immediately upon landing hard CC engage.',
        primaryStyleId: STYLE.RESOLVE,
        subStyleId: STYLE.PRECISION,
        perks: [8439, 8446, 8473, 8451, 9111, 9105, SHARD.ABILITY_HASTE, SHARD.HEALTH_SCALING, SHARD.TENACITY],
        defaultSecondarySpellId: 12,
        summonerReason: 'Engage presence at Dragon and Baron',
        starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
        boots: { id: 3111, name: "Mercury's Treads", gold: 1300 },
        core: [
          { id: 6664, name: 'Hollow Radiance', gold: 2800, reason: 'MR + waveclear' },
          { id: 6662, name: 'Iceborn Gauntlet', gold: 2900, reason: 'Peel/stick slow + armor' },
          { id: 6665, name: "Jak'Sho, The Protean", gold: 3200, reason: 'Teamfight durability' },
        ],
        situational: [
          { id: 3110, name: 'Frozen Heart', gold: 2500, tag: 'Anti-AS', trigger: 'Auto-attack heavy enemies' },
          { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Healing threats' },
          { id: 3083, name: "Warmog's Armor", gold: 3100, tag: 'Reset Regen', trigger: 'Siege/poke comps' },
        ],
      },
      {
        title: 'Heartsteel Scaling Juggernaut',
        playstyleTag: 'HP Scaling',
        matchupNote: 'Maximize infinite HP stacking in melee-heavy lobbies.',
        primaryStyleId: STYLE.RESOLVE,
        subStyleId: STYLE.SORCERY,
        perks: [8437, 8446, 8429, 8451, 8226, 8210, SHARD.ATTACK_SPEED, SHARD.HEALTH_SCALING, SHARD.HEALTH_SCALING],
        defaultSecondarySpellId: 6,
        summonerReason: 'Stick onto targets to collect Heartsteel stacks',
        starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
        boots: { id: 3009, name: 'Boots of Swiftness', gold: 1000 },
        core: [
          { id: 3084, name: 'Heartsteel', gold: 3000, reason: 'Infinite HP stacking' },
          { id: 3748, name: 'Titanic Hydra', gold: 3300, reason: 'HP-to-damage conversion' },
          { id: 2502, name: 'Unending Despair', gold: 2800, reason: 'Drain tank sustain' },
        ],
        situational: [
          { id: 2504, name: 'Kaenic Rookern', gold: 2900, tag: 'Anti-AP', trigger: 'AP threats' },
          { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy sustain' },
          { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-Crit', trigger: 'Crit carries' },
        ],
      },
    ];
  }

  // AD / Hybrid fallback
  return [
    {
      title: 'Conqueror Bruiser Carry',
      playstyleTag: 'Skirmisher',
      matchupNote: 'Balanced AD duel and teamfight setup.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8010, 9111, 9104, 8299, 8473, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 12,
      summonerReason: 'Side-lane control and flank presence',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 3078, name: 'Trinity Force', gold: 3333, reason: 'All-round AD/AS/Haste spike' },
        { id: 6610, name: 'Sundered Sky', gold: 3100, reason: 'Crit sustain in skirmishes' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Anti-burst shield' },
      ],
      situational: [
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Anti-AD', trigger: 'Heavy AD enemies' },
        { id: 3156, name: 'Maw of Malmortius', gold: 3100, tag: 'Anti-AP', trigger: 'Heavy AP burst' },
        { id: 6609, name: 'Chempunk Chainsword', gold: 3100, tag: 'Anti-Heal', trigger: 'Enemy sustain' },
      ],
    },
    {
      title: 'Press the Attack Burst',
      playstyleTag: 'Early Snowball',
      matchupNote: 'Aggressive short trades and snowball potential.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.DOMINATION,
      perks: [8005, 9111, 9104, 8014, 8143, 8135, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_FLAT],
      defaultSecondarySpellId: 14,
      summonerReason: 'Maximum early kill pressure',
      starter: [{ id: 1055, name: "Doran's Blade", gold: 450 }],
      boots: { id: 3111, name: "Mercury's Treads", gold: 1300 },
      core: [
        { id: 3153, name: 'Blade of the Ruined King', gold: 3200, reason: 'High single-target duel DPS' },
        { id: 6631, name: 'Stridebreaker', gold: 3300, reason: 'Stickiness + waveclear' },
        { id: 6333, name: "Death's Dance", gold: 3300, reason: 'Snowball durability' },
      ],
      situational: [
        { id: 3071, name: 'Black Cleaver', gold: 3000, tag: 'Armor Shred', trigger: 'Enemy armor stackers' },
        { id: 3026, name: 'Guardian Angel', gold: 3200, tag: 'Revive', trigger: 'Protect bounty' },
        { id: 6609, name: 'Chempunk Chainsword', gold: 3100, tag: 'Anti-Heal', trigger: 'High enemy healing' },
      ],
    },
    {
      title: 'Fleet Defensive Scaling',
      playstyleTag: 'Anti-Poke',
      matchupNote: 'Sustain tough ranged/bully lanes cleanly.',
      primaryStyleId: STYLE.PRECISION,
      subStyleId: STYLE.RESOLVE,
      perks: [8021, 9101, 9104, 8299, 8444, 8451, SHARD.ATTACK_SPEED, SHARD.ADAPTIVE, SHARD.HEALTH_SCALING],
      defaultSecondarySpellId: 12,
      summonerReason: 'Safe resets and lane scaling',
      starter: [{ id: 1054, name: "Doran's Shield", gold: 450 }],
      boots: { id: 3047, name: 'Plated Steelcaps', gold: 1200 },
      core: [
        { id: 6631, name: 'Stridebreaker', gold: 3300, reason: 'Waveclear + HP + slow' },
        { id: 3053, name: "Sterak's Gage", gold: 3200, reason: 'Teamfight shield' },
        { id: 3742, name: "Dead Man's Plate", gold: 2900, reason: 'Mobility + armor' },
      ],
      situational: [
        { id: 4401, name: 'Force of Nature', gold: 2800, tag: 'Anti-AP', trigger: 'Heavy AP comps' },
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', trigger: 'Enemy healers' },
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Anti-Burst', trigger: 'Heavy AD dive' },
      ],
    },
  ];
}

function resolveSummoners(params: {
  role: Role;
  defaultSecondaryId: number;
  preferredFlashSlot: 'D' | 'F';
  compSummary?: TeamCompSummary;
  ddragon: DataDragonService;
}): { spell1: SummonerSpellInfo; spell2: SummonerSpellInfo; extraReason?: string } {
  const { role, defaultSecondaryId, preferredFlashSlot, compSummary, ddragon } = params;

  const flash = ddragon.getSummonerSpell(4);
  let secondaryId = defaultSecondaryId;
  let extraReason: string | undefined;

  if (role === 'JUNGLE') {
    secondaryId = 11; // Smite mandatory in Jungle
    extraReason = 'Jungle role detected — locked Smite + Flash';
  } else if (role === 'BOTTOM' && secondaryId === 12) {
    secondaryId = 21; // Barrier for bot carry
    extraReason = 'Bot lane skirmish survivability (Barrier)';
  } else if (role === 'UTILITY' && secondaryId === 12) {
    secondaryId = 3; // Exhaust for support
  } else if (
    compSummary &&
    compSummary.enemyHealers >= 2 &&
    secondaryId === 12 &&
    role === 'MIDDLE'
  ) {
    secondaryId = 14; // Ignite vs heavy healing mid
    extraReason = 'Swapped to Ignite vs heavy enemy healing comp';
  }

  const secondary = ddragon.getSummonerSpell(secondaryId) ?? SUMMONER_SPELLS[secondaryId] ?? SUMMONER_SPELLS[12];

  if (preferredFlashSlot === 'D') {
    return { spell1: flash, spell2: secondary, extraReason };
  }
  return { spell1: secondary, spell2: flash, extraReason };
}

function adaptStarterForJungle(starter: BuildItemEntry[], role: Role): BuildItemEntry[] {
  if (role !== 'JUNGLE') return starter;
  return [{ id: 1101, name: 'Scorchclaw Pup', gold: 450, reason: 'Jungle companion + burn slow' }];
}

function adaptBootsForLobby(
  defaultBoots: BuildItemEntry,
  compSummary?: TeamCompSummary
): BuildItemEntry {
  if (!compSummary) return defaultBoots;
  // Don't override Berserker's on Yasuo unless extreme CC, keep offensive boots for Yasuo/Diana/Malz when balanced
  if (defaultBoots.id === 3006 || defaultBoots.id === 3020 || defaultBoots.id === 3158) {
    return defaultBoots;
  }
  if (compSummary.enemyApCount >= 3 && defaultBoots.id === 3047) {
    return { id: 3111, name: "Mercury's Treads", gold: 1300, reason: 'Swapped to Mercs vs heavy AP/CC lobby' };
  }
  if (compSummary.enemyAdCount >= 3 && defaultBoots.id === 3111) {
    return { id: 3047, name: 'Plated Steelcaps', gold: 1200, reason: 'Swapped to Steelcaps vs heavy AD lobby' };
  }
  return defaultBoots;
}

export function generateThreeRuneBuildPresets(params: {
  championId: number;
  championName: string;
  championKey: string;
  role: Role;
  preferredFlashSlot: 'D' | 'F';
  compSummary?: TeamCompSummary;
  ddragon: DataDragonService;
}): RuneBuildPreset[] {
  const { championId, championName, championKey, role, preferredFlashSlot, compSummary, ddragon } = params;
  const meta = findChampionMetaById(championId) ?? findChampionMetaByName(championName);
  const lookupKey = (meta?.key ?? championKey ?? championName).toLowerCase().replace(/[^a-z0-9]/g, '');

  const templates =
    CORE_POOL_PRESETS[lookupKey] ??
    buildGenericFallbackTemplates(meta?.damage ?? 'AD');

  // Dynamic matchup ordering: if enemy has heavy kite/range, promote anti-poke/mobility preset to Option 1 when appropriate
  const ordered = [...templates];
  if (compSummary && compSummary.enemyKiteThreat >= 3 && ordered.length === 3) {
    const antiPokeIdx = ordered.findIndex(
      (t) =>
        t.playstyleTag.toLowerCase().includes('anti-poke') ||
        t.playstyleTag.toLowerCase().includes('mobility') ||
        t.playstyleTag.toLowerCase().includes('anti-kite')
    );
    if (antiPokeIdx > 0) {
      const [picked] = ordered.splice(antiPokeIdx, 1);
      ordered.unshift(picked);
    }
  }

  return ordered.slice(0, 3).map((tpl, idx) => {
    const presetIndex = idx as 0 | 1 | 2;
    const summs = resolveSummoners({
      role,
      defaultSecondaryId: tpl.defaultSecondarySpellId,
      preferredFlashSlot,
      compSummary,
      ddragon,
    });

    const perkIds = [...tpl.perks];
    const perkNames = perkIds.slice(0, 6).map((id) => ddragon.getRuneName(id, FALLBACK_RUNE_NAMES[id] ?? `Rune ${id}`));
    const shardNames = perkIds.slice(6, 9).map((id) => FALLBACK_RUNE_NAMES[id] ?? `Shard ${id}`);

    const starterItems = adaptStarterForJungle(
      tpl.starter.map((i) => ({
        id: i.id,
        name: ddragon.getItemName(i.id, i.name),
        gold: ddragon.getItemGold(i.id, i.gold),
      })),
      role
    );

    const boots = adaptBootsForLobby(
      {
        id: tpl.boots.id,
        name: ddragon.getItemName(tpl.boots.id, tpl.boots.name),
        gold: ddragon.getItemGold(tpl.boots.id, tpl.boots.gold),
      },
      compSummary
    );

    const enemyApHeavy = Boolean(
      compSummary && compSummary.enemyApCount >= Math.max(2, compSummary.enemyAdCount)
    );

    const genericBuild: GenericBuildPlan = {
      starter: starterItems,
      boots,
      core: tpl.core.map((c) => {
        if (enemyApHeavy && c.id === 3068) {
          return {
            id: 6664,
            name: ddragon.getItemName(6664, 'Hollow Radiance'),
            gold: ddragon.getItemGold(6664, 2800),
            reason: 'Hollow Radiance (MR + waveclear) vs AP threats',
            priority: 'core',
          };
        }
        return {
          id: c.id,
          name: ddragon.getItemName(c.id, c.name),
          gold: ddragon.getItemGold(c.id, c.gold),
          reason: c.reason,
          priority: 'core',
        };
      }),
      situational: tpl.situational.map((s) => ({
        id: s.id,
        name: ddragon.getItemName(s.id, s.name),
        gold: ddragon.getItemGold(s.id, s.gold),
        tag: s.tag,
        trigger: s.trigger,
        priority: 'counter',
      })),
    };

    return {
      index: presetIndex,
      id: `${lookupKey}-${role.toLowerCase()}-${presetIndex}`,
      title: tpl.title,
      playstyleTag: tpl.playstyleTag,
      matchupNote: tpl.matchupNote,
      championId: meta?.id ?? championId,
      championKey: meta?.key ?? championKey,
      championName: meta?.name ?? championName,
      role,
      runes: {
        primaryStyleId: tpl.primaryStyleId,
        primaryStyleName: ddragon.getRuneStyleName(
          tpl.primaryStyleId,
          FALLBACK_RUNE_NAMES[tpl.primaryStyleId] ?? 'Primary'
        ),
        subStyleId: tpl.subStyleId,
        subStyleName: ddragon.getRuneStyleName(
          tpl.subStyleId,
          FALLBACK_RUNE_NAMES[tpl.subStyleId] ?? 'Secondary'
        ),
        selectedPerkIds: perkIds,
        perkNames,
        shardNames,
      },
      summoners: {
        spell1: summs.spell1,
        spell2: summs.spell2,
        reason: summs.extraReason ?? tpl.summonerReason,
      },
      genericBuild,
    };
  });
}
