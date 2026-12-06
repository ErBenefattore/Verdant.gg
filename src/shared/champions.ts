import type { Role, SummonerSpellInfo } from './types';

export type DamageProfile = 'AD' | 'AP' | 'HYBRID' | 'TANK';

export interface ChampionMeta {
  id: number;
  key: string; // Data Dragon key e.g. "Chogath", "MonkeyKing"
  name: string; // Display name e.g. "Cho'Gath"
  roles: Role[];
  damage: DamageProfile;
  isFrontline: boolean;
  hardCc: number; // 0-3
  engage: number; // 0-3
  tankiness: number; // 0-3
  healing: number; // 0-3
  shielding: number; // 0-3
  kiteThreat: number; // 0-3 (ranged/mobile kiting threat)
  antiTank: number; // 0-3
  splitPush: number; // 0-3
  goodAgainst: string[];
  strugglesAgainst: string[];
  synergizesWith: string[];
}

export const SUMMONER_SPELLS: Record<number, SummonerSpellInfo> = {
  4: { id: 4, key: 'SummonerFlash', name: 'Flash' },
  12: { id: 12, key: 'SummonerTeleport', name: 'Teleport' },
  6: { id: 6, key: 'SummonerHaste', name: 'Ghost' },
  14: { id: 14, key: 'SummonerDot', name: 'Ignite' },
  11: { id: 11, key: 'SummonerSmite', name: 'Smite' },
  3: { id: 3, key: 'SummonerExhaust', name: 'Exhaust' },
  21: { id: 21, key: 'SummonerBarrier', name: 'Barrier' },
  1: { id: 1, key: 'SummonerBoost', name: 'Cleanse' },
  7: { id: 7, key: 'SummonerHeal', name: 'Heal' },
};

export const SUMMONER_SPELL_LIST: SummonerSpellInfo[] = [
  SUMMONER_SPELLS[4],
  SUMMONER_SPELLS[12],
  SUMMONER_SPELLS[6],
  SUMMONER_SPELLS[14],
  SUMMONER_SPELLS[11],
  SUMMONER_SPELLS[3],
  SUMMONER_SPELLS[21],
  SUMMONER_SPELLS[1],
  SUMMONER_SPELLS[7],
];

export const CHAMPION_META_DB: ChampionMeta[] = [
  // === USER CORE POOL ===
  {
    id: 157,
    key: 'Yasuo',
    name: 'Yasuo',
    roles: ['MIDDLE', 'TOP', 'BOTTOM'],
    damage: 'AD',
    isFrontline: false,
    hardCc: 2,
    engage: 1,
    tankiness: 1,
    healing: 1,
    shielding: 2,
    kiteThreat: 1,
    antiTank: 2,
    splitPush: 2,
    goodAgainst: ['Lux', 'Ahri', 'Syndra', 'Orianna', 'Twisted Fate', 'Caitlyn', 'Ezreal', 'Jinx', 'Miss Fortune'],
    strugglesAgainst: ['Renekton', 'Pantheon', 'Malzahar', 'Annie', 'Lissandra', 'Vex', 'Darius', 'Rammus'],
    synergizesWith: ['Malphite', 'Diana', 'Gragas', 'Alister', 'Alistar', 'Lee Sin', 'Jarvan IV', 'Wukong', 'Nautilus', "Cho'Gath", 'Sion'],
  },
  {
    id: 122,
    key: 'Darius',
    name: 'Darius',
    roles: ['TOP'],
    damage: 'AD',
    isFrontline: true,
    hardCc: 1,
    engage: 1,
    tankiness: 2,
    healing: 2,
    shielding: 0,
    kiteThreat: 0,
    antiTank: 3,
    splitPush: 2,
    goodAgainst: ['Sion', 'Ornn', 'Malphite', 'Nasus', 'Garen', 'Camille', 'Irelia', 'Yasuo', 'Mordekaiser', 'Shen'],
    strugglesAgainst: ['Vayne', 'Quinn', 'Kayle', 'Teemo', 'Kennen', 'Ashe', 'Gnar', 'Yorick'],
    synergizesWith: ['Orianna', 'Lulu', 'Karma', 'Zilean', 'Sejuani', 'Amumu'],
  },
  {
    id: 164,
    key: 'Camille',
    name: 'Camille',
    roles: ['TOP', 'UTILITY'],
    damage: 'AD',
    isFrontline: false,
    hardCc: 2,
    engage: 3,
    tankiness: 1,
    healing: 1,
    shielding: 2,
    kiteThreat: 1,
    antiTank: 3,
    splitPush: 3,
    goodAgainst: ['Garen', 'Aatrox', "Cho'Gath", 'Sion', 'Gnar', 'Kayle', 'Jinx', 'KogMaw', 'Lux'],
    strugglesAgainst: ['Jax', 'Renekton', 'Darius', 'Poppy', 'Fiora', 'Mordekaiser', 'Teemo'],
    synergizesWith: ['Galio', 'Twisted Fate', 'Orianna', 'Shen', 'Sejuani', 'Diana'],
  },
  {
    id: 131,
    key: 'Diana',
    name: 'Diana',
    roles: ['JUNGLE', 'MIDDLE'],
    damage: 'AP',
    isFrontline: false,
    hardCc: 2,
    engage: 3,
    tankiness: 1,
    healing: 0,
    shielding: 2,
    kiteThreat: 1,
    antiTank: 1,
    splitPush: 2,
    goodAgainst: ['Lux', 'Syndra', 'Jinx', 'Caitlyn', 'Katarina', 'Viego', 'Karthus', 'Kindred'],
    strugglesAgainst: ['Mordekaiser', 'Galio', 'Kassadin', 'Trundle', 'Warwick', 'Lissandra', 'Volibear'],
    synergizesWith: ['Yasuo', 'Orianna', 'Miss Fortune', 'Samira', 'Rell', 'Leona'],
  },
  {
    id: 90,
    key: 'Malzahar',
    name: 'Malzahar',
    roles: ['MIDDLE'],
    damage: 'AP',
    isFrontline: false,
    hardCc: 3,
    engage: 2,
    tankiness: 0,
    healing: 0,
    shielding: 1,
    kiteThreat: 2,
    antiTank: 2,
    splitPush: 2,
    goodAgainst: ['Yasuo', 'Zed', 'Akali', 'Katarina', 'LeBlanc', 'Fizz', 'Master Yi', 'Viego', 'Irelia', 'Yone'],
    strugglesAgainst: ['Orianna', 'Syndra', 'Xerath', 'Viktor', 'Lux', 'Gangplank', 'Olaf'],
    synergizesWith: ['Jarvan IV', 'Nocturne', 'Vi', 'Lee Sin', 'Viego', 'Caitlyn'],
  },
  {
    id: 48,
    key: 'Trundle',
    name: 'Trundle',
    roles: ['TOP', 'JUNGLE'],
    damage: 'AD',
    isFrontline: true,
    hardCc: 1,
    engage: 1,
    tankiness: 2,
    healing: 2,
    shielding: 0,
    kiteThreat: 0,
    antiTank: 3,
    splitPush: 3,
    goodAgainst: ['Sejuani', 'Ornn', 'Sion', 'Malphite', 'Rammus', 'Mordekaiser', 'Alistar', 'Leona', "K'Sante", 'Amumu'],
    strugglesAgainst: ['Teemo', 'Jax', 'Vayne', 'Quinn', 'Kennen', 'Ashe', 'Anivia', 'Cassiopiea', 'Cassiopeia'],
    synergizesWith: ['Orianna', 'Lulu', 'Zilean', 'Karma', 'Anivia'],
  },
  {
    id: 75,
    key: 'Nasus',
    name: 'Nasus',
    roles: ['TOP'],
    damage: 'AD',
    isFrontline: true,
    hardCc: 1,
    engage: 0,
    tankiness: 3,
    healing: 3,
    shielding: 0,
    kiteThreat: 0,
    antiTank: 2,
    splitPush: 3,
    goodAgainst: ['Kayle', 'Tryndamere', 'Irelia', 'Yasuo', 'Yone', 'Vayne', 'Jinx', 'Draven', 'Master Yi'],
    strugglesAgainst: ['Darius', 'Illaoi', 'Olaf', 'Aatrox', 'Trundle', 'Camille', 'Cassiopeia', 'Vayne'],
    synergizesWith: ['Zilean', 'Karma', 'Lulu', 'Orianna', 'Sivir'],
  },
  {
    id: 14,
    key: 'Sion',
    name: 'Sion',
    roles: ['TOP'],
    damage: 'TANK',
    isFrontline: true,
    hardCc: 3,
    engage: 3,
    tankiness: 3,
    healing: 0,
    shielding: 2,
    kiteThreat: 0,
    antiTank: 1,
    splitPush: 3,
    goodAgainst: ['Teemo', 'Malphite', 'Kennen', 'Jayce', 'Quinn', 'Gnar', 'Jhin', 'Lux'],
    strugglesAgainst: ['Darius', 'Trundle', 'Aatrox', 'Fiora', 'Vayne', 'Gwen', 'Mordekaiser', 'Camille'],
    synergizesWith: ['Yasuo', 'Miss Fortune', 'Orianna', 'Jinx', 'Seraphine'],
  },
  {
    id: 31,
    key: 'Chogath',
    name: "Cho'Gath",
    roles: ['TOP', 'MIDDLE'],
    damage: 'AP',
    isFrontline: true,
    hardCc: 3,
    engage: 1,
    tankiness: 3,
    healing: 2,
    shielding: 0,
    kiteThreat: 0,
    antiTank: 2,
    splitPush: 1,
    goodAgainst: ['Malphite', 'Ornn', 'Akali', 'Katarina', 'Fizz', 'Zed', 'Diana', 'LeBlanc', 'Riven'],
    strugglesAgainst: ['Vayne', 'Fiora', 'Gwen', 'Trundle', 'Darius', 'Camille', 'KogMaw', 'Brand'],
    synergizesWith: ['Yasuo', 'Orianna', 'Lux', 'Jhin', 'Senna'],
  },

  // === COMMON OPPONENTS & ALLIES FOR RICH MATCHUP SCORING ===
  { id: 266, key: 'Aatrox', name: 'Aatrox', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 2, engage: 1, tankiness: 2, healing: 3, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 103, key: 'Ahri', name: 'Ahri', roles: ['MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 1, tankiness: 0, healing: 1, shielding: 0, kiteThreat: 3, antiTank: 0, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 84, key: 'Akali', name: 'Akali', roles: ['MIDDLE', 'TOP'], damage: 'AP', isFrontline: false, hardCc: 0, engage: 1, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 2, antiTank: 0, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 12, key: 'Alistar', name: 'Alistar', roles: ['UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 1, shielding: 0, kiteThreat: 0, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 32, key: 'Amumu', name: 'Amumu', roles: ['JUNGLE', 'UTILITY'], damage: 'AP', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 0, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 22, key: 'Ashe', name: 'Ashe', roles: ['BOTTOM', 'UTILITY'], damage: 'AD', isFrontline: false, hardCc: 2, engage: 2, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 1, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 51, key: 'Caitlyn', name: 'Caitlyn', roles: ['BOTTOM'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 0, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 69, key: 'Cassiopeia', name: 'Cassiopeia', roles: ['MIDDLE', 'TOP'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 1, tankiness: 1, healing: 2, shielding: 0, kiteThreat: 3, antiTank: 3, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 36, key: 'DrMundo', name: 'Dr. Mundo', roles: ['TOP', 'JUNGLE'], damage: 'TANK', isFrontline: true, hardCc: 0, engage: 0, tankiness: 3, healing: 3, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 81, key: 'Ezreal', name: 'Ezreal', roles: ['BOTTOM'], damage: 'AD', isFrontline: false, hardCc: 0, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 0, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 114, key: 'Fiora', name: 'Fiora', roles: ['TOP'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 0, tankiness: 1, healing: 3, shielding: 0, kiteThreat: 1, antiTank: 3, splitPush: 3, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 86, key: 'Garen', name: 'Garen', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 1, engage: 1, tankiness: 3, healing: 2, shielding: 2, kiteThreat: 0, antiTank: 1, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 150, key: 'Gnar', name: 'Gnar', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 3, engage: 3, tankiness: 2, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 2, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 887, key: 'Gwen', name: 'Gwen', roles: ['TOP', 'JUNGLE'], damage: 'AP', isFrontline: false, hardCc: 0, engage: 0, tankiness: 1, healing: 2, shielding: 0, kiteThreat: 1, antiTank: 3, splitPush: 3, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 420, key: 'Illaoi', name: 'Illaoi', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 0, engage: 0, tankiness: 2, healing: 3, shielding: 0, kiteThreat: 0, antiTank: 2, splitPush: 3, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 39, key: 'Irelia', name: 'Irelia', roles: ['TOP', 'MIDDLE'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 2, tankiness: 1, healing: 2, shielding: 0, kiteThreat: 1, antiTank: 1, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 40, key: 'Janna', name: 'Janna', roles: ['UTILITY'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 0, tankiness: 0, healing: 2, shielding: 3, kiteThreat: 3, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 59, key: 'JarvanIV', name: 'Jarvan IV', roles: ['JUNGLE'], damage: 'AD', isFrontline: true, hardCc: 2, engage: 3, tankiness: 2, healing: 0, shielding: 1, kiteThreat: 0, antiTank: 1, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 24, key: 'Jax', name: 'Jax', roles: ['TOP', 'JUNGLE'], damage: 'HYBRID', isFrontline: true, hardCc: 2, engage: 2, tankiness: 2, healing: 1, shielding: 0, kiteThreat: 0, antiTank: 2, splitPush: 3, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 202, key: 'Jhin', name: 'Jhin', roles: ['BOTTOM'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 1, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 222, key: 'Jinx', name: 'Jinx', roles: ['BOTTOM'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 2, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 145, key: 'Kaisa', name: "Kai'Sa", roles: ['BOTTOM'], damage: 'HYBRID', isFrontline: false, hardCc: 0, engage: 0, tankiness: 0, healing: 0, shielding: 1, kiteThreat: 2, antiTank: 2, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 43, key: 'Karma', name: 'Karma', roles: ['UTILITY', 'MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 1, engage: 0, tankiness: 0, healing: 1, shielding: 3, kiteThreat: 3, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 55, key: 'Katarina', name: 'Katarina', roles: ['MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 0, engage: 1, tankiness: 0, healing: 1, shielding: 0, kiteThreat: 1, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 141, key: 'Kayn', name: 'Kayn', roles: ['JUNGLE'], damage: 'AD', isFrontline: true, hardCc: 1, engage: 2, tankiness: 2, healing: 3, shielding: 0, kiteThreat: 1, antiTank: 2, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 897, key: 'KSante', name: "K'Sante", roles: ['TOP'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 2, tankiness: 3, healing: 1, shielding: 2, kiteThreat: 0, antiTank: 2, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 64, key: 'LeeSin', name: 'Lee Sin', roles: ['JUNGLE'], damage: 'AD', isFrontline: false, hardCc: 2, engage: 2, tankiness: 1, healing: 1, shielding: 2, kiteThreat: 1, antiTank: 0, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 89, key: 'Leona', name: 'Leona', roles: ['UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 0, shielding: 0, kiteThreat: 0, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 117, key: 'Lulu', name: 'Lulu', roles: ['UTILITY'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 0, tankiness: 0, healing: 0, shielding: 3, kiteThreat: 3, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 99, key: 'Lux', name: 'Lux', roles: ['MIDDLE', 'UTILITY'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 0, tankiness: 0, healing: 0, shielding: 2, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 54, key: 'Malphite', name: 'Malphite', roles: ['TOP', 'UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 0, shielding: 2, kiteThreat: 0, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 21, key: 'MissFortune', name: 'Miss Fortune', roles: ['BOTTOM'], damage: 'AD', isFrontline: false, hardCc: 0, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 82, key: 'Mordekaiser', name: 'Mordekaiser', roles: ['TOP', 'JUNGLE'], damage: 'AP', isFrontline: true, hardCc: 1, engage: 1, tankiness: 3, healing: 2, shielding: 3, kiteThreat: 0, antiTank: 2, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 111, key: 'Nautilus', name: 'Nautilus', roles: ['UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 0, shielding: 2, kiteThreat: 0, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 61, key: 'Orianna', name: 'Orianna', roles: ['MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 1, tankiness: 0, healing: 0, shielding: 2, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 516, key: 'Ornn', name: 'Ornn', roles: ['TOP'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 0, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 58, key: 'Renekton', name: 'Renekton', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 2, engage: 2, tankiness: 2, healing: 2, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 113, key: 'Sejuani', name: 'Sejuani', roles: ['JUNGLE'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 3, tankiness: 3, healing: 0, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 16, key: 'Soraka', name: 'Soraka', roles: ['UTILITY'], damage: 'AP', isFrontline: false, hardCc: 1, engage: 0, tankiness: 0, healing: 3, shielding: 0, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 134, key: 'Syndra', name: 'Syndra', roles: ['MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 17, key: 'Teemo', name: 'Teemo', roles: ['TOP'], damage: 'AP', isFrontline: false, hardCc: 0, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 1, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 412, key: 'Thresh', name: 'Thresh', roles: ['UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 2, tankiness: 2, healing: 0, shielding: 2, kiteThreat: 1, antiTank: 0, splitPush: 0, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 67, key: 'Vayne', name: 'Vayne', roles: ['BOTTOM', 'TOP'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 0, tankiness: 0, healing: 1, shielding: 0, kiteThreat: 3, antiTank: 3, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 234, key: 'Viego', name: 'Viego', roles: ['JUNGLE'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 1, tankiness: 1, healing: 2, shielding: 0, kiteThreat: 1, antiTank: 2, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 106, key: 'Volibear', name: 'Volibear', roles: ['TOP', 'JUNGLE'], damage: 'HYBRID', isFrontline: true, hardCc: 2, engage: 2, tankiness: 3, healing: 3, shielding: 2, kiteThreat: 0, antiTank: 1, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 19, key: 'Warwick', name: 'Warwick', roles: ['JUNGLE', 'TOP'], damage: 'HYBRID', isFrontline: true, hardCc: 2, engage: 2, tankiness: 2, healing: 3, shielding: 0, kiteThreat: 0, antiTank: 1, splitPush: 1, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 777, key: 'Yone', name: 'Yone', roles: ['MIDDLE', 'TOP'], damage: 'AD', isFrontline: false, hardCc: 2, engage: 2, tankiness: 1, healing: 1, shielding: 2, kiteThreat: 1, antiTank: 2, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  { id: 238, key: 'Zed', name: 'Zed', roles: ['MIDDLE'], damage: 'AD', isFrontline: false, hardCc: 0, engage: 0, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 2, antiTank: 0, splitPush: 2, goodAgainst: [], strugglesAgainst: [], synergizesWith: [] },
  // === EXPANDED AP / AD META ROSTER (TOP, JUNGLE, MID, BOT, SUP) ===
  { id: 85, key: 'Kennen', name: 'Kennen', roles: ['TOP', 'MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 3, engage: 3, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 0, splitPush: 1, goodAgainst: ['Darius', 'Trundle', 'Renekton', 'Jax'], strugglesAgainst: ['Sion', 'Malphite', 'Ornn', 'Sylas', 'Irelia'], synergizesWith: ['Jarvan IV', 'Amumu', 'Orianna'] },
  { id: 68, key: 'Rumble', name: 'Rumble', roles: ['TOP', 'MIDDLE', 'JUNGLE'], damage: 'AP', isFrontline: false, hardCc: 1, engage: 2, tankiness: 1, healing: 0, shielding: 2, kiteThreat: 2, antiTank: 2, splitPush: 1, goodAgainst: ['Malphite', 'Ornn', 'Sion', 'Jax'], strugglesAgainst: ['Irelia', 'Camille', 'Darius', 'Yone'], synergizesWith: ['Jarvan IV', 'Amumu', 'Leona'] },
  { id: 8, key: 'Vladimir', name: 'Vladimir', roles: ['TOP', 'MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 0, engage: 1, tankiness: 1, healing: 3, shielding: 0, kiteThreat: 2, antiTank: 1, splitPush: 1, goodAgainst: ['Malphite', 'Shen', 'Teemo'], strugglesAgainst: ['Yorick', 'Nasus', 'Kassadin', 'Orianna'], synergizesWith: ['Orianna', 'Amumu'] },
  { id: 893, key: 'Aurora', name: 'Aurora', roles: ['TOP', 'MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 1, engage: 2, tankiness: 0, healing: 1, shielding: 0, kiteThreat: 3, antiTank: 1, splitPush: 1, goodAgainst: ['Darius', 'Garen', 'Mordekaiser', 'Sion'], strugglesAgainst: ['Irelia', 'Syndra', 'Orianna', 'Camille'], synergizesWith: ['Jarvan IV', 'Miss Fortune'] },
  { id: 799, key: 'Ambessa', name: 'Ambessa', roles: ['TOP', 'JUNGLE'], damage: 'AD', isFrontline: true, hardCc: 2, engage: 3, tankiness: 2, healing: 2, shielding: 2, kiteThreat: 1, antiTank: 2, splitPush: 2, goodAgainst: ['Sion', 'Ornn', 'Kennen', 'Gnar'], strugglesAgainst: ['Renekton', 'Warwick', 'Jax', 'Poppy'], synergizesWith: ['Orianna', 'Diana'] },
  { id: 27, key: 'Singed', name: 'Singed', roles: ['TOP'], damage: 'AP', isFrontline: true, hardCc: 2, engage: 2, tankiness: 2, healing: 1, shielding: 0, kiteThreat: 2, antiTank: 1, splitPush: 3, goodAgainst: ['Jax', 'Irelia', 'Tryndamere'], strugglesAgainst: ['Darius', 'Vayne', 'Kayle', 'Gnar'], synergizesWith: ['Cassiopeia', 'Orianna'] },
  { id: 79, key: 'Gragas', name: 'Gragas', roles: ['TOP', 'JUNGLE', 'MIDDLE'], damage: 'AP', isFrontline: true, hardCc: 3, engage: 3, tankiness: 2, healing: 2, shielding: 0, kiteThreat: 1, antiTank: 0, splitPush: 1, goodAgainst: ['Jax', 'Riven', 'Renekton', 'Tryndamere'], strugglesAgainst: ['Mordekaiser', 'Sion', 'Darius'], synergizesWith: ['Yasuo', 'Orianna'] },
  { id: 517, key: 'Sylas', name: 'Sylas', roles: ['MIDDLE', 'TOP', 'JUNGLE'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 2, tankiness: 1, healing: 3, shielding: 0, kiteThreat: 1, antiTank: 1, splitPush: 1, goodAgainst: ['Malphite', 'Kennen', 'Ahri'], strugglesAgainst: ['Cassiopeia', 'Vex', 'Darius', 'Renekton'], synergizesWith: ['Lee Sin', 'Sejuani'] },
  { id: 10, key: 'Kayle', name: 'Kayle', roles: ['TOP', 'MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 0, engage: 0, tankiness: 0, healing: 2, shielding: 0, kiteThreat: 3, antiTank: 2, splitPush: 2, goodAgainst: ['Darius', 'Garen', 'Mordekaiser', 'Sion'], strugglesAgainst: ['Jax', 'Irelia', 'Nasus', 'Camille', 'Tryndamere'], synergizesWith: ['Amumu', 'Sejuani', 'Lulu'] },
  { id: 98, key: 'Shen', name: 'Shen', roles: ['TOP', 'UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 2, engage: 2, tankiness: 3, healing: 0, shielding: 3, kiteThreat: 0, antiTank: 1, splitPush: 2, goodAgainst: ['Jax', 'Tryndamere', 'Camille', 'Renekton'], strugglesAgainst: ['Mordekaiser', 'Darius', 'Gwen', 'Gangplank', 'Aatrox'], synergizesWith: ['Nocturne', 'Diana', 'Camille', 'Kai\'Sa'] },
  { id: 78, key: 'Poppy', name: 'Poppy', roles: ['TOP', 'JUNGLE', 'UTILITY'], damage: 'TANK', isFrontline: true, hardCc: 3, engage: 2, tankiness: 3, healing: 0, shielding: 2, kiteThreat: 0, antiTank: 1, splitPush: 0, goodAgainst: ['Camille', 'Irelia', 'Jax', 'Riven', 'Ambessa', 'Lee Sin'], strugglesAgainst: ['Darius', 'Mordekaiser', 'Trundle', 'Olaf'], synergizesWith: ['Anivia', 'Taliyah'] },
  { id: 875, key: 'Sett', name: 'Sett', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 2, engage: 2, tankiness: 3, healing: 2, shielding: 3, kiteThreat: 0, antiTank: 2, splitPush: 2, goodAgainst: ['Irelia', 'Sion', 'Cho\'Gath', 'Yasuo', 'Yone'], strugglesAgainst: ['Volibear', 'Jax', 'Vayne', 'Kennen', 'Renekton'], synergizesWith: ['Orianna', 'Miss Fortune'] },
  { id: 83, key: 'Yorick', name: 'Yorick', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 1, engage: 0, tankiness: 2, healing: 2, shielding: 0, kiteThreat: 0, antiTank: 2, splitPush: 3, goodAgainst: ['Darius', 'Illaoi', 'Teemo', 'Kennen', 'Vladimir'], strugglesAgainst: ['Irelia', 'Jax', 'Tryndamere', 'Mordekaiser'], synergizesWith: ['Zilean', 'Karma'] },
  { id: 6, key: 'Urgot', name: 'Urgot', roles: ['TOP'], damage: 'AD', isFrontline: true, hardCc: 2, engage: 1, tankiness: 3, healing: 0, shielding: 2, kiteThreat: 1, antiTank: 2, splitPush: 2, goodAgainst: ['Garen', 'Sion', 'Irelia', 'Riven'], strugglesAgainst: ['Mordekaiser', 'Olaf', 'Aatrox', 'Rumble'], synergizesWith: ['Sejuani', 'Amumu'] },
  { id: 2, key: 'Olaf', name: 'Olaf', roles: ['TOP', 'JUNGLE'], damage: 'AD', isFrontline: true, hardCc: 0, engage: 2, tankiness: 2, healing: 3, shielding: 2, kiteThreat: 0, antiTank: 2, splitPush: 2, goodAgainst: ['Mordekaiser', 'Sion', 'Malzahar', 'Nasus', 'Poppy'], strugglesAgainst: ['Trundle', 'Kled', 'Jax', 'Illaoi'], synergizesWith: ['Karma', 'Lulu', 'Zilean'] },
  { id: 92, key: 'Riven', name: 'Riven', roles: ['TOP'], damage: 'AD', isFrontline: false, hardCc: 2, engage: 2, tankiness: 1, healing: 1, shielding: 3, kiteThreat: 1, antiTank: 1, splitPush: 2, goodAgainst: ['Gwen', 'Kayle', 'Yone', 'Yasuo'], strugglesAgainst: ['Renekton', 'Poppy', 'Volibear', 'Urgot', 'Malphite'], synergizesWith: ['Orianna', 'Diana'] },
  { id: 126, key: 'Jayce', name: 'Jayce', roles: ['TOP', 'MIDDLE'], damage: 'AD', isFrontline: false, hardCc: 1, engage: 1, tankiness: 0, healing: 0, shielding: 0, kiteThreat: 3, antiTank: 1, splitPush: 2, goodAgainst: ['Gnar', 'Darius', 'Teemo'], strugglesAgainst: ['Malphite', 'Irelia', 'Sion', 'Ornn'], synergizesWith: ['Nidalee', 'Maokai'] },
  { id: 876, key: 'Lillia', name: 'Lillia', roles: ['JUNGLE', 'TOP'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 2, tankiness: 1, healing: 2, shielding: 0, kiteThreat: 3, antiTank: 3, splitPush: 1, goodAgainst: ['Sion', 'Ornn', 'Sejuani', 'Amumu'], strugglesAgainst: ['Lee Sin', 'Kindred', 'Jarvan IV'], synergizesWith: ['Yasuo', 'Orianna'] },
  { id: 112, key: 'Viktor', name: 'Viktor', roles: ['MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 0, tankiness: 0, healing: 0, shielding: 2, kiteThreat: 3, antiTank: 1, splitPush: 1, goodAgainst: ['Malzahar', 'Orianna', 'Ahri'], strugglesAgainst: ['Fizz', 'Zed', 'Diana', 'Akali'], synergizesWith: ['Jarvan IV', 'Amumu'] },
  { id: 711, key: 'Vex', name: 'Vex', roles: ['MIDDLE'], damage: 'AP', isFrontline: false, hardCc: 2, engage: 2, tankiness: 0, healing: 0, shielding: 2, kiteThreat: 2, antiTank: 0, splitPush: 0, goodAgainst: ['Yasuo', 'Yone', 'Akali', 'Irelia', 'Sylas', 'Katarina'], strugglesAgainst: ['Syndra', 'Orianna', 'Viktor', 'Lux'], synergizesWith: ['Jarvan IV', 'Vi'] },
];

const BY_ID = new Map<number, ChampionMeta>();
const BY_NAME_LOWER = new Map<string, ChampionMeta>();

for (const c of CHAMPION_META_DB) {
  BY_ID.set(c.id, c);
  BY_NAME_LOWER.set(c.name.toLowerCase(), c);
  BY_NAME_LOWER.set(c.key.toLowerCase(), c);
  BY_NAME_LOWER.set(c.name.toLowerCase().replace(/[^a-z0-9]/g, ''), c);
}

export function findChampionMetaById(id: number): ChampionMeta | undefined {
  return BY_ID.get(id);
}

export function findChampionMetaByName(nameOrKey: string): ChampionMeta | undefined {
  if (!nameOrKey) return undefined;
  const lower = nameOrKey.toLowerCase().trim();
  return (
    BY_NAME_LOWER.get(lower) ??
    BY_NAME_LOWER.get(lower.replace(/[^a-z0-9]/g, ''))
  );
}

export function getDDragonChampionIcon(patch: string, championKey: string): string {
  const safeKey = championKey || 'Yasuo';
  return `https://ddragon.leagueoflegends.com/cdn/${patch}/img/champion/${safeKey}.png`;
}

export function getDDragonItemIcon(patch: string, itemId: number): string {
  return `https://ddragon.leagueoflegends.com/cdn/${patch}/img/item/${itemId}.png`;
}

export function getDDragonSpellIcon(patch: string, spellKey: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${patch}/img/spell/${spellKey}.png`;
}
