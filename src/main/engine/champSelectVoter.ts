import {
  CHAMPION_META_DB,
  findChampionMetaById,
  findChampionMetaByName,
  type ChampionMeta,
} from '../../shared/champions';
import type {
  ChampBanCandidate,
  ChampSelectMember,
  ChampVoteCandidate,
  Role,
  TeamCompSummary,
} from '../../shared/types';
import type { DataDragonService } from '../services/ddragon';

export interface GeminiVoteAdjustment {
  championName: string;
  delta: number; // clamped to [-1.2, +1.5]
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
 * Evaluates ALL legitimate meta champions for `localRole` with strict role-gating,
 * enemy flex-pick lane awareness (e.g. Kennen/Warwick flex top), and team-comp balancing.
 */
export function computeChampSelectVotes(params: {
  localRole: Role;
  localChampionId: number;
  myTeam: ChampSelectMember[];
  theirTeam: ChampSelectMember[];
  bannedIds: Set<number>;
  ddragon: DataDragonService;
  geminiAdjustments?: Map<string, GeminiVoteAdjustment>;
}): {
  votes: ChampVoteCandidate[];
  banRecommendations: ChampBanCandidate[];
  compSummary: TeamCompSummary;
} {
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

  const enemyMetas = theirTeam
    .filter((e) => e.championId > 0)
    .map((e) => ({
      member: e,
      name: (e.championName || ddragon.getChampionById(e.championId)?.name || '').toLowerCase(),
      displayName: e.championName || ddragon.getChampionById(e.championId)?.name || '',
      meta: findChampionMetaById(e.championId) ?? findChampionMetaByName(e.championName),
    }));

  // Detect ALL potential lane opponents (direct assigned position OR enemy flex picks capable of playing localRole!)
  const potentialLaneOpponents = enemyMetas.filter(
    (e) =>
      e.member.assignedPosition === localRole ||
      Boolean(e.meta?.roles.includes(localRole))
  );
  const potentialLaneOppNames = new Set(potentialLaneOpponents.map((e) => e.name));

  // Count enemy dive/skirmish/AP-top threats for realistic comp evaluation
  const enemyHasHighDiveOrBruiser = potentialLaneOpponents.some(
    (e) => (e.meta?.engage ?? 0) >= 2 || (e.meta?.healing ?? 0) >= 2 || (e.meta?.tankiness ?? 0) >= 2
  );
  const enemyHasRangedLaneBully = potentialLaneOpponents.some(
    (e) => (e.meta?.kiteThreat ?? 0) >= 2
  );

  const allyNames = myTeam
    .filter((a) => !a.isLocalPlayer && a.championId > 0)
    .map((a) => (a.championName || ddragon.getChampionById(a.championId)?.name || '').toLowerCase());

  // Candidate roster: STRICTLY legitimate champions for localRole
  const candidateMap = new Map<string, ChampionMeta>();

  for (const meta of CHAMPION_META_DB) {
    if (meta.roles.includes(localRole)) {
      candidateMap.set(meta.name.toLowerCase(), meta);
    }
  }

  // Only accept Gemini-surfaced champions if they are legitimate for localRole (never off-role Lux Top!)
  if (geminiAdjustments) {
    for (const adj of geminiAdjustments.values()) {
      const key = adj.championName.toLowerCase();
      const known = findChampionMetaByName(adj.championName);
      if (known && !known.roles.includes(localRole)) {
        // Reject off-role suggestions completely
        continue;
      }
      if (!candidateMap.has(key)) {
        candidateMap.set(key, known ?? buildFallbackMeta(adj.championName, localRole, ddragon));
      }
    }
  }

  // Always include currently hovered/locked champion if user manually selected it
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

    let score = 2.85;
    const reasons: string[] = [];
    const tags: string[] = [];

    // 1. Strict Role Fit
    if (meta.roles[0] === localRole) {
      score += 0.5;
      tags.push(`Primary ${localRole}`);
    } else if (meta.roles.includes(localRole)) {
      score += 0.15;
      tags.push(`Flex ${localRole}`);
    } else {
      score -= 1.8;
      tags.push('Off-Role');
      reasons.push(`Not a meta ${localRole} champion`);
    }

    // 2. Real Comp Awareness for TOP / JUNGLE / SUPPORT
    if (localRole === 'TOP') {
      // Penalize squishy/immobile non-frontline picks into dive/bruiser flex threats (e.g. Kennen + Warwick)
      if (enemyHasHighDiveOrBruiser && !meta.isFrontline && meta.tankiness === 0) {
        score -= 0.85;
        tags.push('Dive Vulnerable');
        reasons.push('Too fragile into enemy top/jungle dive threats');
      }
      if (enemyHasRangedLaneBully && meta.tankiness >= 2 && (meta.engage >= 2 || meta.healing >= 2)) {
        score += 0.4;
        tags.push('Sustain / Engage');
        reasons.push('Handles ranged top poke with sustain or hard engage');
      }
    }

    // 3. Team AD / AP Damage Balance
    if (compSummary.allyAdCount >= 3 && compSummary.allyApCount === 0) {
      if (meta.damage === 'AP' || meta.damage === 'HYBRID') {
        score += 0.7;
        tags.push('Fixes Full-AD');
        reasons.push('Balances heavy-AD team with magic damage');
      } else if (meta.damage === 'AD') {
        score -= 0.5;
        reasons.push('Team already heavy AD — enemy Armor stacks hard');
      }
    } else if (compSummary.allyApCount >= 3 && compSummary.allyAdCount === 0) {
      if (meta.damage === 'AD' || meta.damage === 'HYBRID') {
        score += 0.65;
        tags.push('Fixes Full-AP');
        reasons.push('Balances heavy-AP comp with physical DPS');
      } else if (meta.damage === 'AP') {
        score -= 0.45;
      }
    }

    // 4. Frontline / Engage / Hard CC Need
    if (
      compSummary.allyFrontline === 0 &&
      (localRole === 'TOP' || localRole === 'JUNGLE' || localRole === 'UTILITY')
    ) {
      if (meta.isFrontline) {
        score += 0.65;
        tags.push('Needed Frontline');
        reasons.push('Provides missing frontline engage anchor');
      } else if (meta.tankiness === 0) {
        score -= 0.45;
      }
    }
    if (compSummary.allyHardCc <= 1 && meta.hardCc >= 2) {
      score += 0.35;
      tags.push('Lockdown CC');
    }

    // 5. Enemy Tank / Healing / Kite Profile
    if (compSummary.enemyTanks >= 2 && meta.antiTank >= 2) {
      score += 0.55;
      tags.push('Tank Shred');
      reasons.push(`Punishes ${compSummary.enemyTanks}+ enemy tanks`);
    }
    if (compSummary.enemyHealers >= 2 && meta.antiTank >= 2) {
      score += 0.25;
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

    // 6. Direct & Flex Lane Matchups + Comp Counters
    let goodCount = 0;
    let badCount = 0;
    for (const enemy of enemyMetas) {
      const isPotentialLane = potentialLaneOppNames.has(enemy.name);
      if (meta.goodAgainst.some((g) => g.toLowerCase() === enemy.name)) {
        score += isPotentialLane ? 0.85 : 0.35;
        goodCount += 1;
        if (isPotentialLane) {
          tags.push(`Counters ${enemy.displayName}`);
          reasons.unshift(`Favorable matchup into ${enemy.displayName}`);
        }
      }
      if (meta.strugglesAgainst.some((b) => b.toLowerCase() === enemy.name)) {
        score -= isPotentialLane ? 0.95 : 0.35;
        badCount += 1;
        if (isPotentialLane) {
          tags.push(`Hard vs ${enemy.displayName}`);
          reasons.unshift(`Tough matchup into ${enemy.displayName}`);
        }
      }
    }
    if (goodCount >= 2 && !reasons.some((r) => r.includes('Favorable'))) {
      reasons.push(`Strong into ${goodCount} enemy picks`);
    }
    if (badCount >= 2 && !reasons.some((r) => r.includes('Tough'))) {
      reasons.push(`Countered by ${badCount} enemy picks`);
    }

    // 7. Ally Synergy
    const synergyHits = allyNames.filter((a) =>
      meta.synergizesWith.some((s) => s.toLowerCase() === a)
    );
    if (synergyHits.length > 0) {
      score += Math.min(0.6, synergyHits.length * 0.3);
      tags.push('Synergy');
      reasons.push('Strong setup/follow-up synergy with allies');
    }

    if (isBanned || isPicked) {
      score = 0.1;
      reasons.unshift(isBanned ? 'Banned' : 'Picked');
    }

    const deterministicScore = clampVoteScore(score);

    const geminiAdj = geminiAdjustments?.get(meta.name.toLowerCase());
    const geminiDelta =
      !isBanned && !isPicked && geminiAdj && meta.roles.includes(localRole)
        ? Math.round(Math.max(-1.0, Math.min(1.2, geminiAdj.delta)) * 10) / 10
        : 0;

    const finalScore =
      isBanned || isPicked ? 0.1 : clampVoteScore(deterministicScore + geminiDelta);

    const primaryReason =
      geminiAdj?.reason && !isBanned && !isPicked && meta.roles.includes(localRole)
        ? geminiAdj.reason
        : reasons[0] ?? `Strong ${localRole.toLowerCase()} meta fit`;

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

  const banRecommendations = computeBanRecommendations({
    localRole,
    localChampionId,
    myTeam,
    bannedIds,
    takenIds,
    ddragon,
  });

  return { votes, banRecommendations, compSummary };
}

/**
 * Dedicated Ban Recommendations separate from Picks.
 * NEVER recommends banning any champion pre-selected/hovered by your teammates!
 */
export function computeBanRecommendations(params: {
  localRole: Role;
  localChampionId: number;
  myTeam: ChampSelectMember[];
  bannedIds: Set<number>;
  takenIds: Set<number>;
  ddragon: DataDragonService;
}): ChampBanCandidate[] {
  const { localRole, localChampionId, myTeam, bannedIds, takenIds, ddragon } = params;

  // Protect ALL ally pre-selects / hovers / picks from ever being recommended as bans
  const allyProtectedIds = new Set<number>();
  const allyProtectedNames = new Set<string>();
  const allyHoverMetas: ChampionMeta[] = [];

  for (const ally of myTeam) {
    if (ally.championId > 0) {
      allyProtectedIds.add(ally.championId);
      const dd = ddragon.getChampionById(ally.championId);
      if (dd) allyProtectedNames.add(dd.name.toLowerCase());
      const m = findChampionMetaById(ally.championId) ?? findChampionMetaByName(ally.championName);
      if (m) {
        allyProtectedNames.add(m.name.toLowerCase());
        allyHoverMetas.push(m);
      }
    }
  }

  const localMeta = localChampionId > 0 ? findChampionMetaById(localChampionId) : undefined;
  const banMap = new Map<string, ChampBanCandidate>();

  const addOrBoostBan = (
    name: string,
    scoreBoost: number,
    reason: string,
    tag: string
  ) => {
    const meta = findChampionMetaByName(name);
    const dd = meta ? { id: meta.id, key: meta.key, name: meta.name } : ddragon.getChampionByName(name);
    if (!dd || dd.id <= 0) return;
    if (allyProtectedIds.has(dd.id) || allyProtectedNames.has(dd.name.toLowerCase())) return;
    if (takenIds.has(dd.id)) return;

    const key = dd.name.toLowerCase();
    const existing = banMap.get(key);
    const isAlreadyBanned = bannedIds.has(dd.id);
    if (existing) {
      existing.threatScore = clampVoteScore(existing.threatScore + scoreBoost * 0.5);
      if (!existing.tags.includes(tag)) existing.tags.push(tag);
    } else {
      banMap.set(key, {
        championId: dd.id,
        championKey: dd.key,
        championName: dd.name,
        threatScore: isAlreadyBanned ? 0.1 : clampVoteScore(3.2 + scoreBoost),
        reason,
        tags: [tag],
        isAlreadyBanned,
      });
    }
  };

  // 1. Direct counters to YOUR hovered champion (highest priority)
  if (localMeta) {
    for (const counterName of localMeta.strugglesAgainst.slice(0, 6)) {
      addOrBoostBan(
        counterName,
        1.4,
        `Hard counter to your ${localMeta.name}`,
        `Counters ${localMeta.name}`
      );
    }
  }

  // 2. Counters to your teammates' pre-selected champions
  for (const allyMeta of allyHoverMetas) {
    if (localMeta && allyMeta.id === localMeta.id) continue;
    for (const counterName of allyMeta.strugglesAgainst.slice(0, 3)) {
      addOrBoostBan(
        counterName,
        0.9,
        `Counters ally pre-select ${allyMeta.name}`,
        `Protects ${allyMeta.name}`
      );
    }
  }

  // 3. High-priority lane threats for localRole
  const roleThreats = CHAMPION_META_DB.filter(
    (c) =>
      c.roles.includes(localRole) &&
      !allyProtectedIds.has(c.id) &&
      !takenIds.has(c.id)
  );
  for (const c of roleThreats) {
    const threatWeight =
      (c.antiTank >= 2 ? 0.4 : 0) +
      (c.healing >= 2 ? 0.35 : 0) +
      (c.hardCc >= 2 ? 0.3 : 0) +
      (c.engage >= 2 ? 0.25 : 0) +
      (c.kiteThreat >= 2 ? 0.25 : 0);
    if (threatWeight >= 0.6) {
      addOrBoostBan(
        c.name,
        threatWeight,
        `High-threat ${localRole.toLowerCase()} bully / snowballer`,
        `${localRole} Threat`
      );
    }
  }

  return Array.from(banMap.values())
    .filter((b) => !b.isAlreadyBanned)
    .sort((a, b) => b.threatScore - a.threatScore)
    .slice(0, 8);
}
