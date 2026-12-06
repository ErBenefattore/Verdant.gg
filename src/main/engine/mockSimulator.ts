import { findChampionMetaByName } from '../../shared/champions';
import type { ChampSelectMember, MockScenarioId, Role } from '../../shared/types';
import type { RiotAllGameData } from '../services/liveClient';

export interface MockDraftSnapshot {
  phase: string;
  timeLeftInPhaseSec: number;
  localRole: Role;
  localChampionId: number;
  localChampionName: string;
  localChampionKey: string;
  localLockedIn: boolean;
  myTeam: ChampSelectMember[];
  theirTeam: ChampSelectMember[];
  myTeamBans: number[];
  theirTeamBans: number[];
}

function makeMember(
  cellId: number,
  champName: string,
  role: Role,
  isLockedIn: boolean,
  isLocalPlayer = false,
  spell1Id = 12,
  spell2Id = 4
): ChampSelectMember {
  const meta = findChampionMetaByName(champName);
  return {
    cellId,
    championId: meta?.id ?? 0,
    championName: meta?.name ?? champName,
    championKey: meta?.key ?? champName.replace(/[^a-zA-Z0-9]/g, ''),
    assignedPosition: role,
    isLockedIn,
    isLocalPlayer,
    spell1Id,
    spell2Id,
  };
}

export class MockMatchSimulator {
  private scenario: MockScenarioId = 'champ-select-top';
  private customLocalChampion: string | null = null;
  private localLocked = false;
  private goldOffset = 0;

  public getScenario(): MockScenarioId {
    return this.scenario;
  }

  public setScenario(scenario: MockScenarioId): void {
    this.scenario = scenario;
    this.customLocalChampion = null;
    this.localLocked = false;
    this.goldOffset = 0;
  }

  public isChampSelectScenario(): boolean {
    return this.scenario.startsWith('champ-select-');
  }

  public selectChampion(championName: string, lockIn = false): void {
    this.customLocalChampion = championName;
    this.localLocked = lockIn;
  }

  public adjustGold(delta: number): void {
    this.goldOffset = Math.max(-1500, Math.min(8000, this.goldOffset + delta));
  }

  public getMockDraft(): MockDraftSnapshot {
    if (this.scenario === 'champ-select-mid') {
      const localChamp = this.customLocalChampion ?? 'Malzahar';
      const localMeta = findChampionMetaByName(localChamp);
      return {
        phase: this.localLocked ? 'FINALIZATION' : 'BAN_PICK',
        timeLeftInPhaseSec: this.localLocked ? 24 : 18,
        localRole: 'MIDDLE',
        localChampionId: localMeta?.id ?? 90,
        localChampionName: localMeta?.name ?? localChamp,
        localChampionKey: localMeta?.key ?? 'Malzahar',
        localLockedIn: this.localLocked,
        myTeam: [
          makeMember(0, 'Sion', 'TOP', true),
          makeMember(1, 'Jarvan IV', 'JUNGLE', true),
          makeMember(2, localChamp, 'MIDDLE', this.localLocked, true, 12, 4),
          makeMember(3, 'Jinx', 'BOTTOM', true),
          makeMember(4, 'Thresh', 'UTILITY', false),
        ],
        theirTeam: [
          makeMember(5, 'Aatrox', 'TOP', true),
          makeMember(6, 'Viego', 'JUNGLE', true),
          makeMember(7, 'Yasuo', 'MIDDLE', true),
          makeMember(8, "Kai'Sa", 'BOTTOM', true),
          makeMember(9, 'Lulu', 'UTILITY', true),
        ],
        myTeamBans: [238, 84, 58, 114, 67], // Zed, Akali, Renekton, Fiora, Vayne
        theirTeamBans: [131, 99, 54, 48, 89], // Diana, Lux, Malphite, Trundle, Leona
      };
    }

    if (this.scenario === 'champ-select-jg') {
      const localChamp = this.customLocalChampion ?? 'Diana';
      const localMeta = findChampionMetaByName(localChamp);
      return {
        phase: this.localLocked ? 'FINALIZATION' : 'BAN_PICK',
        timeLeftInPhaseSec: this.localLocked ? 28 : 21,
        localRole: 'JUNGLE',
        localChampionId: localMeta?.id ?? 131,
        localChampionName: localMeta?.name ?? localChamp,
        localChampionKey: localMeta?.key ?? 'Diana',
        localLockedIn: this.localLocked,
        myTeam: [
          makeMember(0, 'Yasuo', 'TOP', true),
          makeMember(1, localChamp, 'JUNGLE', this.localLocked, true, 11, 4),
          makeMember(2, 'Yone', 'MIDDLE', true),
          makeMember(3, 'Miss Fortune', 'BOTTOM', true),
          makeMember(4, 'Nautilus', 'UTILITY', true),
        ],
        theirTeam: [
          makeMember(5, 'Ornn', 'TOP', true),
          makeMember(6, 'Sejuani', 'JUNGLE', true),
          makeMember(7, 'Syndra', 'MIDDLE', true),
          makeMember(8, 'Caitlyn', 'BOTTOM', true),
          makeMember(9, 'Karma', 'UTILITY', false),
        ],
        myTeamBans: [64, 141, 103, 516, 16],
        theirTeamBans: [122, 90, 234, 24, 111],
      };
    }

    // Default: champ-select-top (enemy locks Ornn + Sejuani + Soraka -> Trundle/Darius/Camille shine!)
    const localChamp = this.customLocalChampion ?? 'Darius';
    const localMeta = findChampionMetaByName(localChamp);
    return {
      phase: this.localLocked ? 'FINALIZATION' : 'BAN_PICK',
      timeLeftInPhaseSec: this.localLocked ? 30 : 22,
      localRole: 'TOP',
      localChampionId: localMeta?.id ?? 122,
      localChampionName: localMeta?.name ?? localChamp,
      localChampionKey: localMeta?.key ?? 'Darius',
      localLockedIn: this.localLocked,
      myTeam: [
        makeMember(0, localChamp, 'TOP', this.localLocked, true, 6, 4),
        makeMember(1, 'Lee Sin', 'JUNGLE', true),
        makeMember(2, 'Orianna', 'MIDDLE', true),
        makeMember(3, 'Jhin', 'BOTTOM', true),
        makeMember(4, 'Lulu', 'UTILITY', false),
      ],
      theirTeam: [
        makeMember(5, 'Ornn', 'TOP', true),
        makeMember(6, 'Sejuani', 'JUNGLE', true),
        makeMember(7, 'Ahri', 'MIDDLE', true),
        makeMember(8, 'Jinx', 'BOTTOM', true),
        makeMember(9, 'Soraka', 'UTILITY', true),
      ],
      myTeamBans: [67, 114, 420, 17, 266], // Vayne, Fiora, Illaoi, Teemo, Aatrox
      theirTeamBans: [157, 164, 58, 82, 24], // Yasuo, Camille, Renekton, Mordekaiser, Jax
    };
  }

  public getMockLiveGame(): RiotAllGameData {
    if (this.scenario === 'in-game-heavy-tanks') {
      const champ = this.customLocalChampion ?? 'Trundle';
      const gold = Math.max(100, 1650 + this.goldOffset);
      return {
        gameData: { gameMode: 'CLASSIC', gameTime: 1185, mapName: 'Map11' },
        activePlayer: {
          summonerName: 'VerdantPlayer',
          level: 13,
          currentGold: gold,
          championStats: {
            abilityPower: 0,
            armor: 108,
            attackDamage: 214,
            currentHealth: 2290,
            magicResist: 66,
            maxHealth: 2450,
            moveSpeed: 395,
          },
        },
        allPlayers: [
          {
            championName: champ,
            rawChampionName: `game_character_displayname_${champ}`,
            isBot: false,
            isDead: false,
            level: 13,
            position: 'TOP',
            summonerName: 'VerdantPlayer',
            team: 'ORDER',
            scores: { kills: 5, deaths: 2, assists: 4, creepScore: 172, wardScore: 18 },
            items: [
              { itemID: 3074, displayName: 'Ravenous Hydra', count: 1, price: 3300, slot: 0 },
              { itemID: 3047, displayName: 'Plated Steelcaps', count: 1, price: 1200, slot: 1 },
              { itemID: 3057, displayName: 'Sheen', count: 1, price: 900, slot: 2 },
            ],
          },
          {
            championName: 'Ornn',
            isBot: false,
            isDead: false,
            level: 12,
            position: 'TOP',
            summonerName: 'EnemyTop',
            team: 'CHAOS',
            scores: { kills: 2, deaths: 4, assists: 5, creepScore: 141, wardScore: 15 },
            items: [
              { itemID: 3068, displayName: 'Sunfire Aegis', count: 1, price: 2700, slot: 0 },
              { itemID: 3075, displayName: 'Thornmail', count: 1, price: 2450, slot: 1 },
              { itemID: 3047, displayName: 'Plated Steelcaps', count: 1, price: 1200, slot: 2 },
            ],
          },
          {
            championName: 'Sejuani',
            isBot: false,
            isDead: false,
            level: 12,
            position: 'JUNGLE',
            summonerName: 'EnemyJg',
            team: 'CHAOS',
            scores: { kills: 3, deaths: 2, assists: 8, creepScore: 128, wardScore: 22 },
            items: [
              { itemID: 3084, displayName: 'Heartsteel', count: 1, price: 3000, slot: 0 },
              { itemID: 3110, displayName: 'Frozen Heart', count: 1, price: 2500, slot: 1 },
            ],
          },
          {
            championName: 'Orianna',
            isBot: false,
            isDead: false,
            level: 13,
            position: 'MIDDLE',
            summonerName: 'EnemyMid',
            team: 'CHAOS',
            scores: { kills: 4, deaths: 3, assists: 6, creepScore: 168, wardScore: 14 },
            items: [
              { itemID: 3157, displayName: "Zhonya's Hourglass", count: 1, price: 3250, slot: 0 },
              { itemID: 3040, displayName: "Seraph's Embrace", count: 1, price: 2900, slot: 1 },
            ],
          },
          {
            championName: 'Jinx',
            isBot: false,
            isDead: false,
            level: 12,
            position: 'BOTTOM',
            summonerName: 'EnemyBot',
            team: 'CHAOS',
            scores: { kills: 6, deaths: 2, assists: 4, creepScore: 184, wardScore: 11 },
            items: [
              { itemID: 6672, displayName: 'Kraken Slayer', count: 1, price: 3100, slot: 0 },
              { itemID: 3031, displayName: 'Infinity Edge', count: 1, price: 3600, slot: 1 },
            ],
          },
          {
            championName: 'Nautilus',
            isBot: false,
            isDead: false,
            level: 10,
            position: 'UTILITY',
            summonerName: 'EnemySup',
            team: 'CHAOS',
            scores: { kills: 0, deaths: 4, assists: 11, creepScore: 28, wardScore: 41 },
            items: [
              { itemID: 3190, displayName: 'Locket of the Iron Solari', count: 1, price: 2200, slot: 0 },
              { itemID: 3075, displayName: 'Thornmail', count: 1, price: 2450, slot: 1 },
            ],
          },
        ],
      };
    }

    if (this.scenario === 'in-game-snowball-carry') {
      const champ = this.customLocalChampion ?? 'Yasuo';
      const gold = Math.max(100, 3150 + this.goldOffset);
      return {
        gameData: { gameMode: 'CLASSIC', gameTime: 1040, mapName: 'Map11' },
        activePlayer: {
          summonerName: 'VerdantPlayer',
          level: 13,
          currentGold: gold,
          championStats: {
            abilityPower: 0,
            armor: 76,
            attackDamage: 182,
            currentHealth: 1820,
            magicResist: 54,
            maxHealth: 1940,
            moveSpeed: 390,
          },
        },
        allPlayers: [
          {
            championName: champ,
            rawChampionName: `game_character_displayname_${champ}`,
            isBot: false,
            isDead: false,
            level: 13,
            position: 'MIDDLE',
            summonerName: 'VerdantPlayer',
            team: 'ORDER',
            scores: { kills: 8, deaths: 1, assists: 3, creepScore: 164, wardScore: 16 },
            items: [
              { itemID: 3006, displayName: "Berserker's Greaves", count: 1, price: 1100, slot: 0 },
              { itemID: 3153, displayName: 'Blade of the Ruined King', count: 1, price: 3200, slot: 1 },
            ],
          },
          {
            championName: 'Syndra',
            isBot: false,
            isDead: false,
            level: 11,
            position: 'MIDDLE',
            summonerName: 'EnemyMid',
            team: 'CHAOS',
            scores: { kills: 2, deaths: 5, assists: 2, creepScore: 130, wardScore: 12 },
            items: [
              { itemID: 4645, displayName: 'Shadowflame', count: 1, price: 3200, slot: 0 },
              { itemID: 3020, displayName: "Sorcerer's Shoes", count: 1, price: 1100, slot: 1 },
            ],
          },
          {
            championName: 'Kayn',
            isBot: false,
            isDead: false,
            level: 12,
            position: 'JUNGLE',
            summonerName: 'EnemyJg',
            team: 'CHAOS',
            scores: { kills: 6, deaths: 2, assists: 4, creepScore: 145, wardScore: 19 },
            items: [
              { itemID: 6610, displayName: 'Sundered Sky', count: 1, price: 3100, slot: 0 },
              { itemID: 3071, displayName: 'Black Cleaver', count: 1, price: 3000, slot: 1 },
            ],
          },
          {
            championName: 'Lux',
            isBot: false,
            isDead: false,
            level: 10,
            position: 'UTILITY',
            summonerName: 'EnemySup',
            team: 'CHAOS',
            scores: { kills: 3, deaths: 3, assists: 7, creepScore: 32, wardScore: 36 },
            items: [{ itemID: 3118, displayName: 'Malignance', count: 1, price: 2700, slot: 0 }],
          },
          {
            championName: 'Caitlyn',
            isBot: false,
            isDead: false,
            level: 11,
            position: 'BOTTOM',
            summonerName: 'EnemyBot',
            team: 'CHAOS',
            scores: { kills: 3, deaths: 3, assists: 3, creepScore: 158, wardScore: 10 },
            items: [{ itemID: 3031, displayName: 'Infinity Edge', count: 1, price: 3600, slot: 0 }],
          },
          {
            championName: 'Mordekaiser',
            isBot: false,
            isDead: false,
            level: 12,
            position: 'TOP',
            summonerName: 'EnemyTop',
            team: 'CHAOS',
            scores: { kills: 4, deaths: 2, assists: 1, creepScore: 150, wardScore: 12 },
            items: [
              { itemID: 4633, displayName: 'Riftmaker', count: 1, price: 3100, slot: 0 },
              { itemID: 3116, displayName: "Rylai's Crystal Scepter", count: 1, price: 2600, slot: 1 },
            ],
          },
        ],
      };
    }

    // Default live game: in-game-healing-bruisers (Aatrox + Warwick + Soraka -> triggers 800g Anti-Heal pivot!)
    const champ = this.customLocalChampion ?? 'Darius';
    const gold = Math.max(100, 1325 + this.goldOffset);
    return {
      gameData: { gameMode: 'CLASSIC', gameTime: 960, mapName: 'Map11' },
      activePlayer: {
        summonerName: 'VerdantPlayer',
        level: 11,
        currentGold: gold,
        championStats: {
          abilityPower: 0,
          armor: 96,
          attackDamage: 194,
          currentHealth: 2120,
          magicResist: 56,
          maxHealth: 2340,
          moveSpeed: 385,
        },
      },
      allPlayers: [
        {
          championName: champ,
          rawChampionName: `game_character_displayname_${champ}`,
          isBot: false,
          isDead: false,
          level: 11,
          position: 'TOP',
          summonerName: 'VerdantPlayer',
          team: 'ORDER',
          scores: { kills: 4, deaths: 1, assists: 2, creepScore: 138, wardScore: 15 },
          items: [
            { itemID: 6631, displayName: 'Stridebreaker', count: 1, price: 3300, slot: 0 },
            { itemID: 1055, displayName: "Doran's Blade", count: 1, price: 450, slot: 1 },
          ],
        },
        {
          championName: 'Aatrox',
          isBot: false,
          isDead: false,
          level: 11,
          position: 'TOP',
          summonerName: 'EnemyTop',
          team: 'CHAOS',
          scores: { kills: 5, deaths: 2, assists: 3, creepScore: 144, wardScore: 12 },
          items: [
            { itemID: 6610, displayName: 'Sundered Sky', count: 1, price: 3100, slot: 0 },
            { itemID: 3047, displayName: 'Plated Steelcaps', count: 1, price: 1200, slot: 1 },
          ],
        },
        {
          championName: 'Warwick',
          isBot: false,
          isDead: false,
          level: 11,
          position: 'JUNGLE',
          summonerName: 'EnemyJg',
          team: 'CHAOS',
          scores: { kills: 6, deaths: 1, assists: 5, creepScore: 118, wardScore: 17 },
          items: [
            { itemID: 3153, displayName: 'Blade of the Ruined King', count: 1, price: 3200, slot: 0 },
            { itemID: 3065, displayName: 'Spirit Visage', count: 1, price: 2700, slot: 1 },
          ],
        },
        {
          championName: 'Ahri',
          isBot: false,
          isDead: false,
          level: 11,
          position: 'MIDDLE',
          summonerName: 'EnemyMid',
          team: 'CHAOS',
          scores: { kills: 2, deaths: 3, assists: 4, creepScore: 139, wardScore: 13 },
          items: [{ itemID: 3118, displayName: 'Malignance', count: 1, price: 2700, slot: 0 }],
        },
        {
          championName: 'Ezreal',
          isBot: false,
          isDead: false,
          level: 10,
          position: 'BOTTOM',
          summonerName: 'EnemyBot',
          team: 'CHAOS',
          scores: { kills: 3, deaths: 2, assists: 3, creepScore: 142, wardScore: 10 },
          items: [{ itemID: 3078, displayName: 'Trinity Force', count: 1, price: 3333, slot: 0 }],
        },
        {
          championName: 'Soraka',
          isBot: false,
          isDead: false,
          level: 9,
          position: 'UTILITY',
          summonerName: 'EnemySup',
          team: 'CHAOS',
          scores: { kills: 0, deaths: 2, assists: 11, creepScore: 20, wardScore: 39 },
          items: [{ itemID: 3107, displayName: 'Redemption', count: 1, price: 2300, slot: 0 }],
        },
      ],
    };
  }
}
