import { findChampionMetaByName } from '../../shared/champions';
import type {
  BuildItemEntry,
  DynamicBuildRecommendation,
  EnemyThreat,
  GenericBuildPlan,
  GoldBreakpoint,
  LiveGameState,
} from '../../shared/types';
import type { DataDragonService } from '../services/ddragon';
import type { RiotAllGameData, RiotLivePlayer } from '../services/liveClient';

// Item property heuristics for live enemy stat / healing / shielding analysis
const HEALING_ITEM_IDS = new Set([3153, 3074, 6610, 4633, 3072, 6630, 3065, 2502, 3107]);
const SHIELD_ITEM_IDS = new Set([6673, 3053, 3156, 2504, 3190, 3040, 3107]);
const ARMOR_ITEM_MAP: Record<number, number> = {
  3047: 25, 3075: 75, 3110: 75, 3143: 75, 3068: 50, 2502: 60, 3742: 55,
  6662: 50, 6665: 45, 6333: 50, 3026: 45, 3157: 50, 3082: 40, 3076: 30,
};
const MR_ITEM_MAP: Record<number, number> = {
  3111: 20, 2504: 80, 4401: 55, 3065: 50, 6664: 40, 6665: 45, 3156: 40,
  3091: 45, 3102: 40, 8020: 45, 1057: 45,
};

// Component breakdown for gold breakpoints & partial recalls
const KEY_COMPONENTS: Record<number, { id: number; name: string; gold: number; reason: string }> = {
  3078: { id: 3057, name: 'Sheen', gold: 900, reason: 'Immediate Spellblade trading spike' },
  6662: { id: 3057, name: 'Sheen', gold: 900, reason: 'Early Spellblade procs' },
  6631: { id: 3077, name: 'Tiamat', gold: 1200, reason: 'Instant waveclear + Stridebreaker active setup' },
  3074: { id: 3077, name: 'Tiamat', gold: 1200, reason: 'Waveclear + Hydra build path' },
  3748: { id: 3077, name: 'Tiamat', gold: 1200, reason: 'Waveclear + Titanic build path' },
  3068: { id: 6660, name: "Bami's Cinder", gold: 900, reason: 'Early AoE waveclear + HP' },
  6664: { id: 6660, name: "Bami's Cinder", gold: 900, reason: 'Early AoE waveclear + HP' },
  2503: { id: 2508, name: 'Fated Ashes', gold: 900, reason: 'Early burn DPS + fast clear' },
  6653: { id: 2508, name: 'Fated Ashes', gold: 900, reason: 'Immediate burn poke spike' },
  3118: { id: 3802, name: 'Lost Chapter', gold: 1200, reason: 'Solves lane mana permanently' },
  6673: { id: 6670, name: 'Noonquiver', gold: 1300, reason: 'Clean crit + AD component' },
  3031: { id: 1038, name: 'B. F. Sword', gold: 1300, reason: 'Massive raw AD spike for IE' },
};

function normalizeChampKey(player: RiotLivePlayer): string {
  if (player.rawChampionName) {
    const parts = player.rawChampionName.split('_');
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  const meta = findChampionMetaByName(player.championName);
  return meta?.key ?? player.championName.replace(/[^a-zA-Z0-9]/g, '');
}

function estimateEnemyThreat(player: RiotLivePlayer, avgLevel: number): EnemyThreat {
  const meta = findChampionMetaByName(player.championName);
  const items: BuildItemEntry[] = (player.items ?? [])
    .filter((i) => i.itemID > 0 && i.slot < 6) // exclude trinket slot 6
    .map((i) => ({
      id: i.itemID,
      name: i.displayName,
      gold: i.price,
    }));

  // Estimate Armor & MR from level + purchased items
  let armorEst = 36 + player.level * 4.2;
  let mrEst = 32 + player.level * 1.5;
  let healingScore = (meta?.healing ?? 0) * 18;
  let shieldingScore = (meta?.shielding ?? 0) * 18;

  for (const item of items) {
    if (ARMOR_ITEM_MAP[item.id]) armorEst += ARMOR_ITEM_MAP[item.id];
    if (MR_ITEM_MAP[item.id]) mrEst += MR_ITEM_MAP[item.id];
    if (HEALING_ITEM_IDS.has(item.id)) healingScore += 22;
    if (SHIELD_ITEM_IDS.has(item.id)) shieldingScore += 22;
  }

  const kdaScore =
    player.scores.kills * 14 +
    player.scores.assists * 4 -
    player.scores.deaths * 7 +
    (player.level - avgLevel) * 10 +
    player.scores.creepScore * 0.15;

  const threatTags: string[] = [];
  if (player.scores.kills >= 4 && player.scores.kills > player.scores.deaths + 1) {
    threatTags.push('Fed Carry');
  }
  if (healingScore >= 40) threatTags.push('Heavy Healing');
  if (shieldingScore >= 40) threatTags.push('Heavy Shields');
  if (armorEst >= 145) threatTags.push('Armor Stacker');
  if (mrEst >= 105) threatTags.push('MR Stacker');
  if (meta?.damage === 'AP') threatTags.push('AP Threat');
  if (meta?.damage === 'AD') threatTags.push('AD Threat');

  let threatLevel: EnemyThreat['threatLevel'] = 'low';
  if (kdaScore >= 45 || player.scores.kills >= 5) threatLevel = 'high';
  else if (kdaScore >= 20 || player.scores.kills >= 2) threatLevel = 'medium';

  return {
    championName: player.championName,
    championKey: normalizeChampKey(player),
    level: player.level,
    kills: player.scores.kills,
    deaths: player.scores.deaths,
    assists: player.scores.assists,
    cs: player.scores.creepScore,
    items,
    threatLevel,
    threatScore: Math.round(kdaScore),
    threatTags: threatTags.slice(0, 3),
    armorEst: Math.round(armorEst),
    mrEst: Math.round(mrEst),
    healingScore: Math.min(100, healingScore),
    shieldingScore: Math.min(100, shieldingScore),
  };
}

export function solveDynamicLiveBuild(params: {
  raw: RiotAllGameData;
  baselineBuild: GenericBuildPlan | null;
  ddragon: DataDragonService;
}): LiveGameState {
  const { raw, baselineBuild, ddragon } = params;

  const activeName = raw.activePlayer.summonerName;
  const activeRiotId = raw.activePlayer.riotId;
  const selfPlayer =
    raw.allPlayers.find(
      (p) =>
        (activeRiotId && p.riotId === activeRiotId) ||
        p.summonerName === activeName
    ) ?? raw.allPlayers[0];

  const myTeamSide = selfPlayer?.team ?? 'ORDER';
  const enemiesRaw = raw.allPlayers.filter((p) => p.team !== myTeamSide);
  const avgLevel =
    raw.allPlayers.reduce((sum, p) => sum + p.level, 0) / Math.max(1, raw.allPlayers.length);

  const enemyTeam = enemiesRaw
    .map((e) => estimateEnemyThreat(e, avgLevel))
    .sort((a, b) => b.threatScore - a.threatScore);

  const avgArmor =
    enemyTeam.length > 0
      ? Math.round(enemyTeam.reduce((s, e) => s + e.armorEst, 0) / enemyTeam.length)
      : 75;
  const avgMr =
    enemyTeam.length > 0
      ? Math.round(enemyTeam.reduce((s, e) => s + e.mrEst, 0) / enemyTeam.length)
      : 50;

  const healingThreat = Math.min(
    100,
    Math.round(
      enemyTeam.reduce((s, e) => s + e.healingScore, 0) / Math.max(1, enemyTeam.length) * 1.4
    )
  );
  const shieldingThreat = Math.min(
    100,
    Math.round(
      enemyTeam.reduce((s, e) => s + e.shieldingScore, 0) / Math.max(1, enemyTeam.length) * 1.35
    )
  );

  let adWeight = 0;
  let apWeight = 0;
  for (const e of enemyTeam) {
    const meta = findChampionMetaByName(e.championName);
    const weight = Math.max(1, 1 + e.kills * 0.25);
    if (meta?.damage === 'AP') apWeight += weight;
    else if (meta?.damage === 'AD') adWeight += weight;
    else {
      adWeight += weight * 0.5;
      apWeight += weight * 0.5;
    }
  }
  const totalDmgWeight = Math.max(1, adWeight + apWeight);
  const adThreatRatio = Math.round((adWeight / totalDmgWeight) * 100) / 100;
  const apThreatRatio = Math.round((apWeight / totalDmgWeight) * 100) / 100;

  const selfChampName = selfPlayer?.championName ?? 'Yasuo';
  const selfMeta = findChampionMetaByName(selfChampName);
  const selfChampKey = selfPlayer ? normalizeChampKey(selfPlayer) : (selfMeta?.key ?? 'Yasuo');
  const selfItems: BuildItemEntry[] = (selfPlayer?.items ?? [])
    .filter((i) => i.itemID > 0 && i.slot < 6)
    .map((i) => ({
      id: i.itemID,
      name: i.displayName,
      gold: i.price,
    }));

  const ownedItemIds = new Set(selfItems.map((i) => i.id));
  const currentGold = Math.round(raw.activePlayer.currentGold);
  const isApChamp = selfMeta?.damage === 'AP';
  const isTankChamp = selfMeta?.damage === 'TANK';

  const recommendations: DynamicBuildRecommendation[] = [];
  const addedIds = new Set<number>();

  const pushRec = (rec: Omit<DynamicBuildRecommendation, 'remainingGold' | 'canAffordNow'>) => {
    if (ownedItemIds.has(rec.itemId) || addedIds.has(rec.itemId)) return;
    addedIds.add(rec.itemId);
    const remainingGold = Math.max(0, rec.goldCost - currentGold);
    recommendations.push({
      ...rec,
      remainingGold,
      canAffordNow: currentGold >= rec.goldCost,
    });
  };

  // 1. Boots check (if no tier-2 boots owned)
  const tier2BootIds = new Set([3006, 3047, 3111, 3020, 3158, 3009]);
  const hasTier2Boots = selfItems.some((i) => tier2BootIds.has(i.id));
  if (!hasTier2Boots) {
    let bootId = baselineBuild?.boots.id ?? 3047;
    let bootName = baselineBuild?.boots.name ?? 'Plated Steelcaps';
    let bootReason = 'Core boots from your active rune preset';
    if (adThreatRatio >= 0.68 && !isApChamp && bootId !== 3006) {
      bootId = 3047;
      bootName = ddragon.getItemName(3047, 'Plated Steelcaps');
      bootReason = `High enemy AD share (${Math.round(adThreatRatio * 100)}%) — Steelcaps huge value`;
    } else if (apThreatRatio >= 0.62 && bootId !== 3006 && bootId !== 3020) {
      bootId = 3111;
      bootName = ddragon.getItemName(3111, "Mercury's Treads");
      bootReason = `High enemy AP/CC threat (${Math.round(apThreatRatio * 100)}%) — Tenacity + MR`;
    }
    const cost = ddragon.getItemGold(bootId, 1100);
    pushRec({
      itemId: bootId,
      name: bootName,
      goldCost: cost,
      score: raw.gameData.gameTime > 480 ? 92 : 76,
      category: 'boots',
      reason: bootReason,
      counterTags: ['Mobility'],
    });
  }

  // 2. Active Rune Set Baseline Core Progression (Matchup-aware Bami's upgrade: Sunfire Aegis -> Hollow Radiance vs AP!)
  const selfPos = (selfPlayer?.position ?? '').toUpperCase();
  const enemyLaneOpponent = enemiesRaw.find(
    (e) => selfPos && (e.position ?? '').toUpperCase() === selfPos
  );
  const laneOppMeta = enemyLaneOpponent ? findChampionMetaByName(enemyLaneOpponent.championName) : undefined;
  const laneOppIsAp =
    laneOppMeta?.damage === 'AP' ||
    (enemyLaneOpponent ? (enemyTeam.find((t) => t.championName === enemyLaneOpponent.championName)?.threatTags.includes('AP Threat') ?? false) : false);
  const preferMrBami = isTankChamp && (laneOppIsAp || apThreatRatio >= 0.48);

  // Adapt baselineBuild itself so the Linear Build Path strip ALSO shows Hollow Radiance vs AP instead of Sunfire Aegis!
  const adaptedBaselineBuild: GenericBuildPlan | null = baselineBuild
    ? {
        ...baselineBuild,
        boots:
          preferMrBami && baselineBuild.boots.id === 3047
            ? {
                id: 3111,
                name: ddragon.getItemName(3111, "Mercury's Treads"),
                gold: ddragon.getItemGold(3111, 1200),
                reason: `Swapped to Mercury's Treads vs ${enemyLaneOpponent?.championName ?? 'AP threat'}`,
              }
            : baselineBuild.boots,
        core: baselineBuild.core.map((c) => {
          if (preferMrBami && c.id === 3068) {
            return {
              ...c,
              id: 6664,
              name: ddragon.getItemName(6664, 'Hollow Radiance'),
              gold: ddragon.getItemGold(6664, 2800),
              reason: `Hollow Radiance (MR + waveclear) beats Sunfire Aegis vs ${enemyLaneOpponent?.championName ?? 'AP lane/comp'}`,
            };
          }
          if (!preferMrBami && isTankChamp && !laneOppIsAp && adThreatRatio >= 0.65 && c.id === 6664) {
            return {
              ...c,
              id: 3068,
              name: ddragon.getItemName(3068, 'Sunfire Aegis'),
              gold: ddragon.getItemGold(3068, 2700),
              reason: 'Sunfire Aegis (Armor + burn) vs heavy AD team',
            };
          }
          return c;
        }),
      }
    : null;

  if (adaptedBaselineBuild) {
    adaptedBaselineBuild.core.forEach((coreItem, idx) => {
      if (ownedItemIds.has(coreItem.id)) return;
      const cost = ddragon.getItemGold(coreItem.id, coreItem.gold);
      const baseScore = 96 - idx * 8;
      pushRec({
        itemId: coreItem.id,
        name: ddragon.getItemName(coreItem.id, coreItem.name),
        goldCost: cost,
        score: baseScore,
        category: 'next-buy',
        reason: coreItem.reason ?? `Core #${idx + 1} from active rune build`,
        counterTags: [preferMrBami && coreItem.id === 6664 ? 'Anti-AP Core' : 'Core Baseline'],
      });

      // Suggest key component if first unowned core item isn't affordable yet
      if (idx === 0 && currentGold < cost && KEY_COMPONENTS[coreItem.id]) {
        const comp = KEY_COMPONENTS[coreItem.id];
        if (!ownedItemIds.has(comp.id)) {
          pushRec({
            itemId: comp.id,
            name: ddragon.getItemName(comp.id, comp.name),
            goldCost: ddragon.getItemGold(comp.id, comp.gold),
            score: currentGold >= comp.gold ? 94 : 80,
            category: 'component',
            reason: `${comp.reason} (builds into ${coreItem.name})`,
            counterTags: ['Spike Component'],
          });
        }
      }
    });
  }

  // 3. Dynamic Situational Pivots from Live Enemy Telemetry
  // 3a. Anti-Heal (Healing Threat >= 42)
  const hasAntiHeal = [3123, 3076, 3916, 3033, 6609, 3075, 3165].some((id) => ownedItemIds.has(id));
  if (healingThreat >= 42 && !hasAntiHeal) {
    const antiHealComp = isTankChamp
      ? { id: 3076, name: 'Bramble Vest', gold: 800 }
      : isApChamp
      ? { id: 3916, name: 'Oblivion Orb', gold: 800 }
      : { id: 3123, name: "Executioner's Calling", gold: 800 };

    pushRec({
      itemId: antiHealComp.id,
      name: ddragon.getItemName(antiHealComp.id, antiHealComp.name),
      goldCost: ddragon.getItemGold(antiHealComp.id, antiHealComp.gold),
      score: Math.min(99, 82 + Math.round((healingThreat - 40) * 0.45)),
      category: 'situational-pivot',
      reason: `Enemy healing index ${healingThreat}/100 — 800g Grievous Wounds pays off immediately`,
      counterTags: ['Anti-Heal', '800g Spike'],
    });
  }

  // 3b. Armor / MR Penetration when enemy avg Armor >= 125 or MR >= 85
  if (!isTankChamp && !isApChamp && avgArmor >= 120) {
    const penId = selfChampKey === 'Yasuo' ? 3033 : 3071;
    const penFallback = selfChampKey === 'Yasuo' ? 'Mortal Reminder' : 'Black Cleaver';
    pushRec({
      itemId: penId,
      name: ddragon.getItemName(penId, penFallback),
      goldCost: ddragon.getItemGold(penId, 3000),
      score: 91,
      category: 'situational-pivot',
      reason: `Enemy average Armor reached ${avgArmor} — % Armor Pen outscales flat AD`,
      counterTags: ['Armor Pen'],
    });
  } else if (isApChamp && avgMr >= 82) {
    pushRec({
      itemId: 3137,
      name: ddragon.getItemName(3137, 'Cryptbloom'),
      goldCost: ddragon.getItemGold(3137, 2850),
      score: 91,
      category: 'situational-pivot',
      reason: `Enemy average MR hit ${avgMr} — % Magic Pen preserves combo lethal`,
      counterTags: ['Magic Pen'],
    });
  }

  // 3c. Heavy Shielding Counter
  if (shieldingThreat >= 45 && !isApChamp && !isTankChamp) {
    pushRec({
      itemId: 6695,
      name: ddragon.getItemName(6695, "Serpent's Fang"),
      goldCost: ddragon.getItemGold(6695, 2500),
      score: 84,
      category: 'situational-pivot',
      reason: `Enemy shielding score ${shieldingThreat}/100 — cuts shields by 50%`,
      counterTags: ['Anti-Shield'],
    });
  }

  // 3d. Defensive Pivot when behind or against fed AD/AP carry
  const highThreats = enemyTeam.filter((e) => e.threatLevel === 'high');
  const behindInKda = (selfPlayer?.scores.deaths ?? 0) >= (selfPlayer?.scores.kills ?? 0) + 2;
  if (highThreats.length > 0 || behindInKda) {
    if (apThreatRatio >= 0.55) {
      const mrId = isTankChamp ? 2504 : isApChamp ? 3102 : 3156;
      const mrName = isTankChamp ? 'Kaenic Rookern' : isApChamp ? "Banshee's Veil" : 'Maw of Malmortius';
      pushRec({
        itemId: mrId,
        name: ddragon.getItemName(mrId, mrName),
        goldCost: ddragon.getItemGold(mrId, 3000),
        score: behindInKda ? 90 : 85,
        category: 'situational-pivot',
        reason: `Counter fed AP threat (${highThreats[0]?.championName ?? 'enemy AP'}) with magic shield`,
        counterTags: ['Anti-AP Pivot'],
      });
    } else if (adThreatRatio >= 0.58) {
      const arId = isTankChamp ? 3143 : isApChamp ? 3157 : 6333;
      const arName = isTankChamp ? "Randuin's Omen" : isApChamp ? "Zhonya's Hourglass" : "Death's Dance";
      pushRec({
        itemId: arId,
        name: ddragon.getItemName(arId, arName),
        goldCost: ddragon.getItemGold(arId, 3200),
        score: behindInKda ? 90 : 85,
        category: 'situational-pivot',
        reason: `Survive fed AD carry (${highThreats[0]?.championName ?? 'enemy AD'}) burst`,
        counterTags: ['Anti-AD Pivot'],
      });
    }
  }

  // 4. Add remaining situational items from baseline build
  if (baselineBuild) {
    for (const sit of baselineBuild.situational) {
      pushRec({
        itemId: sit.id,
        name: ddragon.getItemName(sit.id, sit.name),
        goldCost: ddragon.getItemGold(sit.id, sit.gold),
        score: 74,
        category: 'situational-pivot',
        reason: `${sit.trigger}`,
        counterTags: [sit.tag],
      });
    }
  }

  // 5. Expanded full-page situational & counter pool so the in-game page shows 12+ real options (not just 6 core items)
  const expandedSituationalPool: Array<{
    id: number;
    name: string;
    gold: number;
    tag: string;
    reason: string;
    score: number;
  }> = isTankChamp
    ? [
        { id: 3075, name: 'Thornmail', gold: 2450, tag: 'Anti-Heal', reason: 'Reflects AA damage and applies Grievous Wounds', score: 70 },
        { id: 2504, name: 'Kaenic Rookern', gold: 2900, tag: 'Anti-AP', reason: 'Heavy magic shield vs burst mages', score: 69 },
        { id: 3143, name: "Randuin's Omen", gold: 2700, tag: 'Anti-Crit', reason: 'Reduces critical strike damage from fed ADCs', score: 68 },
        { id: 3110, name: 'Frozen Heart', gold: 2500, tag: 'Anti-AS', reason: 'Cripples enemy attack speed carries in aura', score: 67 },
        { id: 3065, name: 'Spirit Visage', gold: 2700, tag: 'Sustain', reason: 'Boosts all self-healing and shields by 25%', score: 66 },
        { id: 4401, name: 'Force of Nature', gold: 2800, tag: 'Anti-DoT', reason: 'Movespeed + stacking MR vs sustained AP', score: 65 },
        { id: 3193, name: 'Jak\'Sho, The Protean', gold: 3200, tag: 'Teamfight', reason: 'Amplifies bonus Armor & MR in extended fights', score: 64 },
      ]
    : isApChamp
    ? [
        { id: 3157, name: "Zhonya's Hourglass", gold: 3250, tag: 'Stasis', reason: 'Nullifies assassin burst and dive combos', score: 71 },
        { id: 3102, name: "Banshee's Veil", gold: 3000, tag: 'Spellshield', reason: 'Blocks key engage/pick spells before fights', score: 70 },
        { id: 3165, name: 'Morellonomicon', gold: 2950, tag: 'Anti-Heal', reason: 'Full Grievous Wounds upgrade for teamfights', score: 69 },
        { id: 3135, name: 'Void Staff', gold: 3000, tag: 'Magic Pen', reason: '40% Magic Pen against heavy MR frontlines', score: 68 },
        { id: 3137, name: 'Cryptbloom', gold: 2850, tag: 'Pen + Haste', reason: 'Magic Pen + teamfight healing nova on takedown', score: 67 },
        { id: 3089, name: "Rabadon's Deathcap", gold: 3600, tag: 'Late Spike', reason: 'Maximum AP multiplier to close out games', score: 66 },
        { id: 3116, name: "Rylai's Crystal Scepter", gold: 2600, tag: 'Kite/Slow', reason: 'Applies 30% slow on spells to kite bruisers', score: 65 },
      ]
    : [
        { id: 3026, name: 'Guardian Angel', gold: 3200, tag: 'Revive', reason: 'Game-saving stasis revive for late Baron/Elder fights', score: 71 },
        { id: 6333, name: "Death's Dance", gold: 3300, tag: 'Anti-Burst', reason: 'Converts 30% burst into bleed + resets on takedown', score: 70 },
        { id: 3156, name: 'Maw of Malmortius', gold: 3100, tag: 'Anti-AP', reason: 'Lifeline magic shield + omnivamp vs AP burst', score: 69 },
        { id: 3053, name: "Sterak's Gage", gold: 3200, tag: 'Anti-Burst', reason: 'Massive tenacity + lifeline shield in 5v5 dives', score: 68 },
        { id: 3033, name: 'Mortal Reminder', gold: 3200, tag: 'Pen + Anti-Heal', reason: 'Combines % Armor Pen and Grievous Wounds', score: 67 },
        { id: 3071, name: 'Black Cleaver', gold: 3000, tag: 'Armor Shred', reason: 'Shreds up to 30% Armor for your entire AD team', score: 66 },
        { id: 3139, name: 'Mercurial Scimitar', gold: 3200, tag: 'QSS Cleanse', reason: 'Cleanses suppressions and point-and-click hard CC', score: 65 },
        { id: 3181, name: 'Hullbreaker', gold: 3000, tag: 'Splitpush', reason: 'Accelerates sidelane tower pressure when ahead', score: 64 },
      ];

  for (const sit of expandedSituationalPool) {
    pushRec({
      itemId: sit.id,
      name: ddragon.getItemName(sit.id, sit.name),
      goldCost: ddragon.getItemGold(sit.id, sit.gold),
      score: sit.score,
      category: 'situational-pivot',
      reason: sit.reason,
      counterTags: [sit.tag],
    });
  }

  recommendations.sort((a, b) => b.score - a.score);
  const topRecs = recommendations.slice(0, 12);

  // Build Gold Thresholds & Next Recall Plan
  const buyNow = topRecs.filter((r) => r.canAffordNow).slice(0, 2);
  const goldBreakpoints: GoldBreakpoint[] = topRecs.slice(0, 3).map((rec) => ({
    label: rec.name,
    targetGold: rec.goldCost,
    currentGold,
    deltaGold: Math.max(0, rec.goldCost - currentGold),
    reached: currentGold >= rec.goldCost,
  }));

  let recallHeadline = 'Stay for Next Spike';
  let recallSubtext = topRecs[0]
    ? `Need ${Math.max(0, topRecs[0].goldCost - currentGold)}g more for ${topRecs[0].name}`
    : 'Farm toward your next core item';

  if (buyNow.length > 0) {
    recallHeadline = `Recall Spike Ready (${currentGold}g)`;
    recallSubtext = `Buy ${buyNow[0].name} (${buyNow[0].goldCost}g) — ${buyNow[0].reason}`;
  } else if (currentGold >= 800 && topRecs[0]) {
    recallHeadline = `Good Reset Window (${currentGold}g)`;
    recallSubtext = `Grab components toward ${topRecs[0].name} (${topRecs[0].remainingGold}g short of full item)`;
  }

  return {
    active: true,
    gameTimeSec: Math.round(raw.gameData.gameTime),
    gameMode: raw.gameData.gameMode,
    activePlayer: {
      summonerName: activeName,
      championName: selfChampName,
      championKey: selfChampKey,
      championId: selfMeta?.id ?? 0,
      level: raw.activePlayer.level,
      currentGold,
      kills: selfPlayer?.scores.kills ?? 0,
      deaths: selfPlayer?.scores.deaths ?? 0,
      assists: selfPlayer?.scores.assists ?? 0,
      cs: selfPlayer?.scores.creepScore ?? 0,
      attackDamage: Math.round(raw.activePlayer.championStats.attackDamage),
      abilityPower: Math.round(raw.activePlayer.championStats.abilityPower),
      armor: Math.round(raw.activePlayer.championStats.armor),
      magicResist: Math.round(raw.activePlayer.championStats.magicResist),
      maxHealth: Math.round(raw.activePlayer.championStats.maxHealth),
      currentHealth: Math.round(raw.activePlayer.championStats.currentHealth),
      isDead: selfPlayer?.isDead ?? false,
      items: selfItems,
    },
    enemyTeam,
    enemyProfile: {
      avgArmor,
      avgMr,
      healingThreat,
      shieldingThreat,
      adThreatRatio,
      apThreatRatio,
      highPriorityThreats: highThreats,
    },
    baselineBuild: adaptedBaselineBuild,
    recommendations: topRecs,
    nextRecallPlan: {
      headline: recallHeadline,
      subtext: recallSubtext,
      buyNow,
      goldBreakpoints,
    },
  };
}
