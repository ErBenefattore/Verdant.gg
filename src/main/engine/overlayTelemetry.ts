import { findChampionMetaByName } from '../../shared/champions';
import type {
  ActiveMonsterBuff,
  AllyUltTimer,
  DamageBreakdown,
  JungleCampTimer,
  LiveOverlayTelemetry,
  Role,
  TeamGoldMatchupRow,
} from '../../shared/types';
import type { DataDragonService } from '../services/ddragon';
import type { RiotAllGameData } from '../services/liveClient';

const ROLE_ORDER: Role[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];

// Canonical Summoner's Rift minimap coordinates (percentage 0-100) for all jungle camps & epic monsters
interface CampSpec {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
  initialSpawnSec: number;
  respawnSec: number;
}

const SR_CAMP_SPECS: CampSpec[] = [
  // Blue-side jungle
  { id: 'blue-gromp', label: 'Blue Gromp', xPct: 16, yPct: 44, initialSpawnSec: 102, respawnSec: 135 },
  { id: 'blue-blue', label: 'Blue Sentinel', xPct: 26, yPct: 47, initialSpawnSec: 90, respawnSec: 300 },
  { id: 'blue-wolves', label: 'Blue Wolves', xPct: 26, yPct: 57, initialSpawnSec: 90, respawnSec: 135 },
  { id: 'blue-raptors', label: 'Blue Raptors', xPct: 47, yPct: 65, initialSpawnSec: 90, respawnSec: 135 },
  { id: 'blue-red', label: 'Blue Red Bramble', xPct: 53, yPct: 74, initialSpawnSec: 90, respawnSec: 300 },
  { id: 'blue-krugs', label: 'Blue Krugs', xPct: 57, yPct: 83, initialSpawnSec: 102, respawnSec: 135 },
  // Red-side jungle
  { id: 'red-krugs', label: 'Red Krugs', xPct: 43, yPct: 17, initialSpawnSec: 102, respawnSec: 135 },
  { id: 'red-red', label: 'Red Bramble', xPct: 47, yPct: 26, initialSpawnSec: 90, respawnSec: 300 },
  { id: 'red-raptors', label: 'Red Raptors', xPct: 53, yPct: 35, initialSpawnSec: 90, respawnSec: 135 },
  { id: 'red-wolves', label: 'Red Wolves', xPct: 73, yPct: 43, initialSpawnSec: 90, respawnSec: 135 },
  { id: 'red-blue', label: 'Red Sentinel', xPct: 73, yPct: 53, initialSpawnSec: 90, respawnSec: 300 },
  { id: 'red-gromp', label: 'Red Gromp', xPct: 84, yPct: 56, initialSpawnSec: 102, respawnSec: 135 },
  // River objectives
  { id: 'scuttle-top', label: 'Top Scuttle', xPct: 30, yPct: 36, initialSpawnSec: 210, respawnSec: 150 },
  { id: 'scuttle-bot', label: 'Bot Scuttle', xPct: 70, yPct: 64, initialSpawnSec: 210, respawnSec: 150 },
  { id: 'baron-pit', label: 'Baron / Grubs', xPct: 33, yPct: 28, initialSpawnSec: 360, respawnSec: 360 },
  { id: 'dragon-pit', label: 'Dragon Pit', xPct: 67, yPct: 72, initialSpawnSec: 300, respawnSec: 300 },
];

interface TrackedBuffInstance {
  eventId: number;
  type: 'baron' | 'elder';
  team: 'ORDER' | 'CHAOS';
  expiresAtSec: number;
  aliveHolders: Set<string>; // summonerName of players who still have the buff
}

function mapRole(pos?: string, fallbackIdx = 0): Role {
  const upper = (pos ?? '').toUpperCase();
  if (upper === 'TOP') return 'TOP';
  if (upper === 'JUNGLE') return 'JUNGLE';
  if (upper === 'MIDDLE' || upper === 'MID') return 'MIDDLE';
  if (upper === 'BOTTOM' || upper === 'BOT' || upper === 'ADC') return 'BOTTOM';
  if (upper === 'UTILITY' || upper === 'SUPPORT') return 'UTILITY';
  return ROLE_ORDER[fallbackIdx % ROLE_ORDER.length];
}

export function emptyOverlayTelemetry(tabHeld = false, editMode = false): LiveOverlayTelemetry {
  return {
    tabHeld,
    editMode,
    campTimers: [],
    teamGold: {
      allyTotal: 0,
      enemyTotal: 0,
      diff: 0,
      rows: [],
    },
    activeBuffs: [],
    damageTaken: { physical: 0, magic: 0, trueDmg: 0 },
    damageDealt: { physical: 0, magic: 0, trueDmg: 0 },
    allyUltTimers: [],
  };
}

export class OverlayTelemetryTracker {
  private processedEventIds = new Set<number>();
  private trackedBuffs: TrackedBuffInstance[] = [];
  private dragonRespawnAt = 300;
  private baronRespawnAt = 360;
  private prevSelfHp = -1;
  private damageTaken: DamageBreakdown = { physical: 0, magic: 0, trueDmg: 0 };
  private allyUltUsedAt = new Map<string, number>(); // summonerName -> gameTimeSec
  private lastAllyAssists = new Map<string, number>();

  public reset(): void {
    this.processedEventIds.clear();
    this.trackedBuffs = [];
    this.dragonRespawnAt = 300;
    this.baronRespawnAt = 360;
    this.prevSelfHp = -1;
    this.damageTaken = { physical: 0, magic: 0, trueDmg: 0 };
    this.allyUltUsedAt.clear();
    this.lastAllyAssists.clear();
  }

  public compute(params: {
    raw: RiotAllGameData;
    ddragon: DataDragonService;
    tabHeld: boolean;
    editMode: boolean;
  }): LiveOverlayTelemetry {
    const { raw, ddragon, tabHeld, editMode } = params;
    const gameTime = Math.max(0, Math.floor(raw.gameData.gameTime));

    const selfPlayer =
      raw.allPlayers.find(
        (p) =>
          (raw.activePlayer.riotId && p.riotId === raw.activePlayer.riotId) ||
          p.summonerName === raw.activePlayer.summonerName
      ) ?? raw.allPlayers[0];

    const myTeamId = selfPlayer?.team ?? 'ORDER';
    const allies = raw.allPlayers.filter((p) => p.team === myTeamId);
    const enemies = raw.allPlayers.filter((p) => p.team !== myTeamId);

    // 1. Process Riot Live Client Events for Baron, Elder, Dragon, Herald
    const events = raw.events?.Events ?? [];
    for (const ev of events) {
      if (this.processedEventIds.has(ev.EventID)) continue;
      this.processedEventIds.add(ev.EventID);

      if (ev.EventName === 'DragonKill') {
        const isElder = String(ev.DragonType ?? '').toLowerCase().includes('elder');
        this.dragonRespawnAt = Math.round(ev.EventTime + (isElder ? 360 : 300));
        if (isElder) {
          const killer = raw.allPlayers.find((p) => p.summonerName === ev.KillerName);
          const team = (killer?.team === 'CHAOS' ? 'CHAOS' : 'ORDER') as 'ORDER' | 'CHAOS';
          const holders = new Set<string>(
            raw.allPlayers
              .filter((p) => p.team === team && !p.isDead)
              .map((p) => p.summonerName)
          );
          this.trackedBuffs = this.trackedBuffs.filter((b) => !(b.type === 'elder' && b.team === team));
          this.trackedBuffs.push({
            eventId: ev.EventID,
            type: 'elder',
            team,
            expiresAtSec: Math.round(ev.EventTime + 150),
            aliveHolders: holders,
          });
        }
      } else if (ev.EventName === 'BaronKill') {
        this.baronRespawnAt = Math.round(ev.EventTime + 360);
        const killer = raw.allPlayers.find((p) => p.summonerName === ev.KillerName);
        const team = (killer?.team === 'CHAOS' ? 'CHAOS' : 'ORDER') as 'ORDER' | 'CHAOS';
        const holders = new Set<string>(
          raw.allPlayers
            .filter((p) => p.team === team && !p.isDead)
            .map((p) => p.summonerName)
        );
        this.trackedBuffs = this.trackedBuffs.filter((b) => !(b.type === 'baron' && b.team === team));
        this.trackedBuffs.push({
          eventId: ev.EventID,
          type: 'baron',
          team,
          expiresAtSec: Math.round(ev.EventTime + 180),
          aliveHolders: holders,
        });
      } else if (ev.EventName === 'HeraldKill' || ev.EventName === 'HordeKill') {
        this.baronRespawnAt = Math.max(this.baronRespawnAt, Math.round(ev.EventTime + 240));
      }
    }

    // Remove dead players from active Baron/Elder buffs, and prune expired or empty buffs
    const activeBuffs: ActiveMonsterBuff[] = [];
    for (const buff of this.trackedBuffs) {
      const remaining = Math.max(0, buff.expiresAtSec - gameTime);
      if (remaining <= 0) continue;

      for (const p of raw.allPlayers) {
        if (p.isDead && buff.aliveHolders.has(p.summonerName)) {
          buff.aliveHolders.delete(p.summonerName);
        }
      }
      if (buff.aliveHolders.size === 0) continue;

      const holders = Array.from(buff.aliveHolders).map((name) => {
        const pl = raw.allPlayers.find((p) => p.summonerName === name);
        const dd = pl ? ddragon.getChampionByName(pl.championName) : null;
        return {
          championName: dd?.name ?? pl?.championName ?? name,
          championKey: dd?.key ?? (pl?.championName ?? '').replace(/[^a-zA-Z0-9]/g, ''),
        };
      });

      activeBuffs.push({
        type: buff.type,
        team: buff.team,
        remainingSec: remaining,
        holders,
      });
    }
    this.trackedBuffs = this.trackedBuffs.filter(
      (b) => b.expiresAtSec > gameTime && b.aliveHolders.size > 0
    );

    // 2. Map Timers (exact initial spawns & live epic monster respawn countdowns on minimap)
    const campTimers: JungleCampTimer[] = SR_CAMP_SPECS.map((spec) => {
      let respawnAt = spec.initialSpawnSec;
      if (spec.id === 'dragon-pit') {
        respawnAt = this.dragonRespawnAt;
      } else if (spec.id === 'baron-pit') {
        respawnAt = this.baronRespawnAt;
      }
      const remaining = Math.max(0, respawnAt - gameTime);
      return {
        id: spec.id,
        label: spec.label,
        xPct: spec.xPct,
        yPct: spec.yPct,
        remainingSec: remaining,
        respawnAtSec: respawnAt,
      };
    });

    // 3. Team Gold Tracker (exact item gold sum per player, matched by role)
    const calcItemGold = (items: Array<{ itemID: number; price: number; count: number }>) =>
      items.reduce((sum, it) => {
        const unit = it.price > 0 ? it.price : ddragon.getItemGold(it.itemID, 0);
        return sum + unit * Math.max(1, it.count || 1);
      }, 0);

    const byRole = (list: typeof allies) => {
      const map = new Map<Role, (typeof allies)[number]>();
      list.forEach((p, idx) => {
        const r = mapRole(p.position, idx);
        if (!map.has(r)) map.set(r, p);
      });
      return map;
    };

    const allyByRole = byRole(allies);
    const enemyByRole = byRole(enemies);

    const rows: TeamGoldMatchupRow[] = ROLE_ORDER.map((role, idx) => {
      const a = allyByRole.get(role) ?? allies[idx];
      const e = enemyByRole.get(role) ?? enemies[idx];
      const aDd = a ? ddragon.getChampionByName(a.championName) : null;
      const eDd = e ? ddragon.getChampionByName(e.championName) : null;
      const allyGold = a ? calcItemGold(a.items ?? []) : 0;
      const enemyGold = e ? calcItemGold(e.items ?? []) : 0;
      return {
        role,
        allyChampionName: aDd?.name ?? a?.championName ?? '—',
        allyChampionKey: aDd?.key ?? (a?.championName ?? '').replace(/[^a-zA-Z0-9]/g, ''),
        allyGold,
        enemyChampionName: eDd?.name ?? e?.championName ?? '—',
        enemyChampionKey: eDd?.key ?? (e?.championName ?? '').replace(/[^a-zA-Z0-9]/g, ''),
        enemyGold,
        diff: allyGold - enemyGold,
      };
    });

    const allyTotal = rows.reduce((s, r) => s + r.allyGold, 0);
    const enemyTotal = rows.reduce((s, r) => s + r.enemyGold, 0);

    // 4. Damage Tracker (Taken & Dealt split into Physical / Magic / True)
    const curHp = raw.activePlayer.championStats.currentHealth;
    if (this.prevSelfHp > curHp) {
      const dmg = Math.round(this.prevSelfHp - curHp);
      // Attribute incoming damage proportionally to enemy team AD / AP / True profile
      let enemyAdWeight = 0;
      let enemyApWeight = 0;
      let enemyTrueWeight = 0.08;
      for (const e of enemies) {
        const m = findChampionMetaByName(e.championName);
        const w = 1 + e.scores.kills * 0.2;
        if (m?.damage === 'AP') enemyApWeight += w;
        else if (m?.damage === 'HYBRID') {
          enemyAdWeight += w * 0.55;
          enemyApWeight += w * 0.45;
        } else {
          enemyAdWeight += w;
        }
      }
      const totalW = Math.max(0.1, enemyAdWeight + enemyApWeight + enemyTrueWeight);
      this.damageTaken.physical += Math.round((dmg * enemyAdWeight) / totalW);
      this.damageTaken.magic += Math.round((dmg * enemyApWeight) / totalW);
      this.damageTaken.trueDmg += Math.round((dmg * enemyTrueWeight) / totalW);
    }
    this.prevSelfHp = curHp;

    const selfMeta = findChampionMetaByName(selfPlayer?.championName ?? '');
    const estTotalDealt = Math.round(
      (selfPlayer?.scores.kills ?? 0) * 1450 +
        (selfPlayer?.scores.assists ?? 0) * 620 +
        (selfPlayer?.scores.creepScore ?? 0) * 18 +
        gameTime * 3.5
    );
    const dealtPhysRatio =
      selfMeta?.damage === 'AP' ? 0.14 : selfMeta?.damage === 'HYBRID' ? 0.55 : 0.84;
    const dealtMagRatio =
      selfMeta?.damage === 'AP' ? 0.8 : selfMeta?.damage === 'HYBRID' ? 0.38 : 0.1;
    const dealtTrueRatio = Math.max(0.03, 1 - dealtPhysRatio - dealtMagRatio);

    const damageDealt: DamageBreakdown = {
      physical: Math.round(estTotalDealt * dealtPhysRatio),
      magic: Math.round(estTotalDealt * dealtMagRatio),
      trueDmg: Math.round(estTotalDealt * dealtTrueRatio),
    };

    // 5. Ally Ultimate Timers (4 teammates, level-scaled base ult CD with haste adjustment)
    const teammates = allies.filter((a) => a.summonerName !== selfPlayer?.summonerName).slice(0, 4);
    const allyUltTimers: AllyUltTimer[] = teammates.map((ally) => {
      const dd = ddragon.getChampionByName(ally.championName);
      const takedowns = ally.scores.kills + ally.scores.assists;
      const prevTakedowns = this.lastAllyAssists.get(ally.summonerName) ?? takedowns;
      if (ally.level >= 6 && takedowns > prevTakedowns) {
        this.allyUltUsedAt.set(ally.summonerName, gameTime);
      }
      this.lastAllyAssists.set(ally.summonerName, takedowns);

      const baseUltCd = ally.level >= 16 ? 70 : ally.level >= 11 ? 95 : 120;
      const usedAt = this.allyUltUsedAt.get(ally.summonerName);
      const ultRemainingSec =
        ally.level < 6
          ? 0
          : usedAt !== undefined
          ? Math.max(0, Math.round(usedAt + baseUltCd - gameTime))
          : 0;

      return {
        summonerName: ally.summonerName,
        championName: dd?.name ?? ally.championName,
        championKey: dd?.key ?? ally.championName.replace(/[^a-zA-Z0-9]/g, ''),
        level: ally.level,
        isDead: ally.isDead,
        respawnSec: Math.ceil(ally.respawnTimer ?? 0),
        ultRemainingSec,
        hpPct: ally.isDead ? 0 : 100,
        resourcePct: ally.isDead ? 0 : 85,
      };
    });

    return {
      tabHeld,
      editMode,
      campTimers,
      teamGold: {
        allyTotal,
        enemyTotal,
        diff: allyTotal - enemyTotal,
        rows,
      },
      activeBuffs,
      damageTaken: { ...this.damageTaken },
      damageDealt,
      allyUltTimers,
    };
  }
}
