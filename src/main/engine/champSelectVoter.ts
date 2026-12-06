import {
  CHAMPION_META_DB,
  findChampionMetaById,
  findChampionMetaByName,
  type ChampionMeta,
} from '../../shared/champions';
import type {
  ChampSelectMember,
  ChampVoteCandidate,
  Role,
  TeamCompSummary,
} from '../../shared/types';
import type { DataDragonService } from '../services/ddragon';

export interface GeminiVoteAdjustment {
  championName: string;
  delta: number; // clamped to [-1.2, +1.5] so live patch meta can surface any S+ pick
  reason?: string;
  metaWinRate?: number;
}

export function clampVoteScore(raw: number): number {
  const clamped = Math.min(5.0, Math.max(0.1, raw));
  return Math.round(clamped * 10) / 10;
}

export function scoreToTier(score: number): ChampVoteCandidate['tier'] {
  if (score >= 4.5) return 'S+';
  if (score >= 3.9) return 'S';
  if (score >= 3.2) return 'A';
  if (score >= 2.4) return 'B';
  if (score >= 1.6) return 'C';
  return 'D';
}

export function summarizeTeamComp(
  myTeam: ChampSelectMember[],
  theirTeam: ChampSelectMember[]
): TeamCompSummary {
  const summary: TeamCompSummary = {
    allyAdCount: 0,
    allyApCount: 0,
    allyFrontline: 0,
    allyHardCc: 0,
    enemyTanks: 0,
    enemyHealers: 0,
    enemyShielders: 0,
    enemyKiteThreat: 0,
    enemyAdCount: 0,
    enemyApCount: 0,
  };

  for (const ally of myTeam) {
    if (ally.isLocalPlayer || !ally.championId) continue;
    const meta = findChampionMetaById(ally.championId) ?? findChampionMetaByName(ally.championName);
    if (!meta) continue;
    if (meta.damage === 'AD' || meta.damage === 'HYBRID') summary.allyAdCount += 1;
    if (meta.damage === 'AP' || meta.damage === 'HYBRID') summary.allyApCount += 1;
    if (meta.isFrontline) summary.allyFrontline += 1;
    summary.allyHardCc += meta.hardCc >= 2 ? 1 : 0;
  }

  for (const enemy of theirTeam) {
    if (!enemy.championId) continue;
    const meta = findChampionMetaById(enemy.championId) ?? findChampionMetaByName(enemy.championName);
    if (!meta) continue;
    if (meta.tankiness >= 2) summary.enemyTanks += 1;
    if (meta.healing >= 2) summary.enemyHealers += 1;
    if (meta.shielding >= 2) summary.enemyShielders += 1;
    if (meta.kiteThreat >= 2) summary.enemyKiteThreat += 1;
    if (meta.damage === 'AD' || meta.damage === 'HYBRID') summary.enemyAdCount += 1;
    if (meta.damage === 'AP' || meta.damage === 'HYBRID') summary.enemyApCount += 1;
  }

  return summary;
}

function buildFallbackMeta(
  name: string,
  role: Role,
  ddragon: DataDragonService
): ChampionMeta {
  const dd = ddragon.getChampionByName(name);
  return {
    id: dd?.id ?? 0,
    key: dd?.key ?? name.replace(/[^a-zA-Z0-9]/g, ''),
    name: dd?.name ?? name,
    roles: [role],
    damage: role === 'MIDDLE' || role === 'UTILITY' ? 'AP' : 'AD',
    isFrontline: role === 'TOP' || role === 'JUNGLE',
    hardCc: 1,
    engage: 1,
    tankiness: role === 'TOP' ? 2 : 1,
    healing: 1,
    shielding: 0,
    kiteThreat: role === 'BOTTOM' ? 2 : 1,
    antiTank: 1,
    splitPush: 1,
    goodAgainst: [],
    strugglesAgainst: [],
    synergizesWith: [],
  };
}

/**
 * Evaluates ALL viable champions for `localRole` regardless of personal champion pool,
 * combining deterministic comp/matchup scoring with live Gemini patch-meta refinements.
 */
export function computeChampSelectVotes(params: {
  localRole: Role;
  localChampionId: number;
  myTeam: ChampSelectMember[];
  theirTeam: ChampSelectMember[];
  bannedIds: Set<number>;
  ddragon: DataDragonService;
  geminiAdjustments?: Map<string, GeminiVoteAdjustment>;
}): { votes: ChampVoteCandidate[]; compSummary: TeamCompSummary } {
  const {
    localRole,
    localChampionId,
    myTeam,
    theirTeam,
    bannedIds,
    ddragon,
    geminiAdjustments,
  } = params;

  const compSummary = summarizeTeamComp(myTeam, theirTeam);
  const takenIds = new Set<number>();
  for (const m of [...myTeam, ...theirTeam]) {
    if (m.championId && !m.isLocalPlayer) {
      takenIds.add(m.championId);
    }
  }

  const enemyNames = theirTeam
    .filter((e) => e.championId > 0)
    .map((e) => (e.championName || ddragon.getChampionById(e.championId)?.name || '').toLowerCase());

  const allyNames = myTeam
    .filter((a) => !a.isLocalPlayer && a.championId > 0)
    .map((a) => (a.championName || ddragon.getChampionById(a.championId)?.name || '').toLowerCase());

  const laneOpponent = theirTeam.find(
    (e) => e.championId > 0 && e.assignedPosition === localRole
  );
  const laneOppName = laneOpponent?.championName.toLowerCase() ?? '';

  // Candidate roster: ALL champions viable for localRole + any champion surfaced by live Gemini meta search + currently hovered champion
  const candidateMap = new Map<string, ChampionMeta>();

  for (const meta of CHAMPION_META_DB) {
    if (meta.roles.includes(localRole)) {
      candidateMap.set(meta.name.toLowerCase(), meta);
    }
  }

  // Ensure Gemini-recommended meta picks from the entire 170+ LoL roster are always included!
  if (geminiAdjustments) {
    for (const adj of geminiAdjustments.values()) {
      const key = adj.championName.toLowerCase();
      if (!candidateMap.has(key)) {
        const known = findChampionMetaByName(adj.championName);
        candidateMap.set(key, known ?? buildFallbackMeta(adj.championName, localRole, ddragon));
      }
    }
  }

  // Ensure currently hovered/locked champion is included
  if (localChampionId > 0) {
    const hoveredDd = ddragon.getChampionById(localChampionId);
    if (hoveredDd && !candidateMap.has(hoveredDd.name.toLowerCase())) {
      const known = findChampionMetaById(localChampionId);
      candidateMap.set(
        hoveredDd.name.toLowerCase(),
        known ?? buildFallbackMeta(hoveredDd.name, localRole, ddragon)
      );
    }
  }

  const votes: ChampVoteCandidate[] = Array.from(candidateMap.values()).map((meta) => {
    const isBanned = meta.id > 0 && bannedIds.has(meta.id);
    const isPicked = meta.id > 0 && takenIds.has(meta.id);
    const isHovered = meta.id > 0 && meta.id === localChampionId;

    let score = 2.9;
    const reasons: string[] = [];
    const tags: string[] = [];

    // 1. Role fit
    if (meta.roles[0] === localRole) {
      score += 0.45;
      tags.push(`Primary ${localRole}`);
    } else if (meta.roles.includes(localRole)) {
      score += 0.2;
      tags.push(`Flex ${localRole}`);
    } else {
      score -= 0.7;
      tags.push('Off-Role');
    }

    // 2. Team AD / AP Damage Balance
    if (compSummary.allyAdCount >= 3 && compSummary.allyApCount === 0) {
      if (meta.damage === 'AP') {
        score += 0.75;
        tags.push('Fixes Full-AD');
        reasons.push('Adds vital AP threat to heavy-AD team');
      } else if (meta.damage === 'AD') {
        score -= 0.55;
        reasons.push('Team already heavy AD — enemy Armor stacks hard');
      }
    } else if (compSummary.allyApCount >= 3 && compSummary.allyAdCount === 0) {
      if (meta.damage === 'AD') {
        score += 0.65;
        tags.push('Fixes Full-AP');
        reasons.push('Balances heavy-AP comp with physical DPS');
      } else if (meta.damage === 'AP') {
        score -= 0.45;
      }
    }

    // 3. Frontline / Engage / Hard CC Need
    if (compSummary.allyFrontline === 0 && (localRole === 'TOP' || localRole === 'JUNGLE' || localRole === 'UTILITY')) {
      if (meta.isFrontline) {
        score += 0.6;
        tags.push('Frontline');
        reasons.push('Provides missing frontline engage anchor');
      } else if (meta.tankiness === 0) {
        score -= 0.35;
      }
    }
    if (compSummary.allyHardCc <= 1 && meta.hardCc >= 2) {
      score += 0.35;
      tags.push('Lockdown CC');
    }

    // 4. Enemy Tank / Kite Profile
    if (compSummary.enemyTanks >= 2 && meta.antiTank >= 2) {
      score += 0.55;
      tags.push('Tank Shred');
      reasons.push(`Punishes ${compSummary.enemyTanks}+ enemy tanks`);
    }
    if (compSummary.enemyKiteThreat >= 3) {
      if (meta.engage >= 2 || meta.kiteThreat >= 2) {
        score += 0.35;
        tags.push('Gap Close');
      } else if (meta.engage === 0 && meta.kiteThreat === 0) {
        score -= 0.6;
        tags.push('Kite Risk');
        reasons.push('Vulnerable to high enemy kiting range');
      }
    }

    // 5. Direct Lane Matchup & Comp Counters
    let goodCount = 0;
    let badCount = 0;
    for (const enemyName of enemyNames) {
      if (meta.goodAgainst.some((g) => g.toLowerCase() === enemyName)) {
        const isLane = enemyName === laneOppName;
        score += isLane ? 0.85 : 0.35;
        goodCount += 1;
        if (isLane) {
          tags.push(`Counters ${laneOpponent?.championName}`);
          reasons.unshift(`Favorable lane into ${laneOpponent?.championName}`);
        }
      }
      if (meta.strugglesAgainst.some((b) => b.toLowerCase() === enemyName)) {
        const isLane = enemyName === laneOppName;
        score -= isLane ? 0.9 : 0.35;
        badCount += 1;
        if (isLane) {
          tags.push('Hard Lane');
          reasons.unshift(`Tough lane into ${laneOpponent?.championName}`);
        }
      }
    }
    if (goodCount >= 2 && !reasons.some((r) => r.includes('Favorable'))) {
      reasons.push(`Strong into ${goodCount} enemy picks`);
    }
    if (badCount >= 2 && !reasons.some((r) => r.includes('Tough'))) {
      reasons.push(`Countered by ${badCount} enemy picks`);
    }

    // 6. Ally Synergy
    const synergyHits = allyNames.filter((a) =>
      meta.synergizesWith.some((s) => s.toLowerCase() === a)
    );
    if (synergyHits.length > 0) {
      score += Math.min(0.6, synergyHits.length * 0.3);
      tags.push('Synergy');
      reasons.push('Strong wombo/setup synergy with allies');
    }

    if (isBanned || isPicked) {
      score = 0.1;
      reasons.unshift(isBanned ? 'Banned' : 'Picked');
    }

    const deterministicScore = clampVoteScore(score);

    const geminiAdj = geminiAdjustments?.get(meta.name.toLowerCase());
    const geminiDelta =
      !isBanned && !isPicked && geminiAdj
        ? Math.round(Math.max(-1.2, Math.min(1.5, geminiAdj.delta)) * 10) / 10
        : 0;

    const finalScore =
      isBanned || isPicked ? 0.1 : clampVoteScore(deterministicScore + geminiDelta);

    const primaryReason =
      geminiAdj?.reason && !isBanned && !isPicked
        ? geminiAdj.reason
        : reasons[0] ?? `Meta-viable ${localRole.toLowerCase()} pick`;

    return {
      championId: meta.id,
      championKey: meta.key,
      championName: meta.name,
      score: finalScore,
      deterministicScore,
      geminiDelta,
      tier: scoreToTier(finalScore),
      reason: primaryReason,
      tags: Array.from(new Set(tags)).slice(0, 3),
      isBanned,
      isPicked,
      isHovered,
      roles: meta.roles,
      metaWinRate: geminiAdj?.metaWinRate,
    };
  });

  votes.sort((a, b) => {
    const aAvail = !a.isBanned && !a.isPicked ? 1 : 0;
    const bAvail = !b.isBanned && !b.isPicked ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;
    if (b.score !== a.score) return b.score - a.score;
    return a.championName.localeCompare(b.championName);
  });

  return { votes, compSummary };
}
