import https from 'node:https';
import {
  RIOT_REGIONS,
  type AccountStatsSummary,
  type ChampionStatEntry,
  type LpPoint,
  type MatchHistoryEntry,
  type RankedQueueInfo,
  type RiotAccountInfo,
  type RiotProfileState,
  type RiotRegion,
  type Role,
} from '../../shared/types';
import type { DataDragonService } from './ddragon';
import type { LcuClientService } from './lcuClient';

function httpsGetJson<T>(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 8000
): Promise<{ status: number; data: T | null; error?: string }> {
  return new Promise((resolve) => {
    const req = https.get(url, { headers, timeout: timeoutMs }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let data: T | null = null;
        if (raw.trim().length > 0) {
          try {
            data = JSON.parse(raw) as T;
          } catch {
            data = null;
          }
        }
        resolve({ status: res.statusCode ?? 0, data });
      });
    });
    req.on('error', (err) => resolve({ status: 0, data: null, error: err.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, data: null, error: 'Request timeout' });
    });
  });
}

function mapQueueLabel(queueId: number): MatchHistoryEntry['queueLabel'] {
  if (queueId === 420) return 'Ranked Solo';
  if (queueId === 440) return 'Ranked Flex';
  if (queueId === 400 || queueId === 430) return 'Draft Pick';
  if (queueId === 450) return 'ARAM';
  if (queueId === 480 || queueId === 490) return 'Swiftplay';
  return 'Other';
}

function mapRole(pos?: string, lane?: string, role?: string): Role {
  const p = (pos ?? '').toUpperCase();
  if (p === 'TOP') return 'TOP';
  if (p === 'JUNGLE') return 'JUNGLE';
  if (p === 'MIDDLE' || p === 'MID') return 'MIDDLE';
  if (p === 'BOTTOM' || p === 'BOT' || p === 'ADC') return 'BOTTOM';
  if (p === 'UTILITY' || p === 'SUPPORT') return 'UTILITY';

  const l = (lane ?? '').toUpperCase();
  const r = (role ?? '').toUpperCase();
  if (l === 'TOP') return 'TOP';
  if (l === 'JUNGLE') return 'JUNGLE';
  if (l === 'MIDDLE' || l === 'MID') return 'MIDDLE';
  if (l === 'BOTTOM') return r.includes('SUPPORT') ? 'UTILITY' : 'BOTTOM';
  return 'MIDDLE';
}

function mapPlatformToRegion(platform?: string): RiotRegion {
  const upper = (platform ?? '').toUpperCase();
  const valid = RIOT_REGIONS.find((r) => r.id === upper);
  if (valid) return valid.id;
  if (upper.startsWith('EUW')) return 'EUW1';
  if (upper.startsWith('EUN')) return 'EUN1';
  if (upper.startsWith('NA')) return 'NA1';
  if (upper.startsWith('KR')) return 'KR';
  return 'EUW1';
}

function getRoutingForRegion(region: RiotRegion): string {
  return RIOT_REGIONS.find((r) => r.id === region)?.routing ?? 'europe';
}

function computeMatchScores(entry: {
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  csPerMin: number;
  gpm: number;
  visionScore: number;
  gameDurationSec: number;
  role: Role;
  killParticipation: number;
}): { aiDraftScore: number; aiMacroScore: number } {
  const kda = (entry.kills + entry.assists) / Math.max(1, entry.deaths);
  const mins = Math.max(1, entry.gameDurationSec / 60);
  const visPerMin = entry.visionScore / mins;

  // Deterministic baseline AI Draft & Macro score (0.1 - 5.0), refinable by Gemini Macro Coach
  const csTarget = entry.role === 'UTILITY' ? 1.5 : entry.role === 'JUNGLE' ? 6.0 : 7.2;
  const csFactor = Math.min(1.2, entry.csPerMin / csTarget);
  const gpmFactor = Math.min(1.2, entry.gpm / (entry.role === 'UTILITY' ? 280 : 410));
  const kdaFactor = Math.min(1.3, kda / 3.2);
  const visFactor = Math.min(1.1, visPerMin / (entry.role === 'UTILITY' ? 1.5 : 0.7));
  const kpFactor = Math.min(1.15, entry.killParticipation / 55);

  const rawMacro =
    1.1 +
    csFactor * 0.95 +
    gpmFactor * 0.8 +
    kdaFactor * 0.85 +
    visFactor * 0.45 +
    kpFactor * 0.45 +
    (entry.win ? 0.3 : -0.15);

  const rawDraft =
    2.1 +
    kdaFactor * 0.75 +
    kpFactor * 0.5 +
    (entry.win ? 0.45 : -0.35) +
    (entry.deaths <= 4 ? 0.25 : entry.deaths >= 9 ? -0.35 : 0);

  const clamp = (v: number) => Math.round(Math.min(5.0, Math.max(0.1, v)) * 10) / 10;
  return {
    aiDraftScore: clamp(rawDraft),
    aiMacroScore: clamp(rawMacro),
  };
}

export function emptyAccountStats(): AccountStatsSummary {
  return {
    totalGames: 0,
    wins: 0,
    losses: 0,
    winRate: 0,
    avgKda: 0,
    avgCsPerMin: 0,
    avgGpm: 0,
    avgVisionPerMin: 0,
    avgKillParticipation: 0,
    avgDraftScore: 0,
    avgMacroScore: 0,
    last10: [],
    roleBreakdown: [],
  };
}

export function emptyProfileState(): RiotProfileState {
  return {
    loading: false,
    error: null,
    source: 'none',
    account: null,
    matches: [],
    lpHistory: [],
    accountStats: emptyAccountStats(),
    championStats: [],
    lastUpdatedAt: null,
  };
}

function tierToBaseLp(tier: string, division: string): number {
  const tiers: Record<string, number> = {
    IRON: 0,
    BRONZE: 400,
    SILVER: 800,
    GOLD: 1200,
    PLATINUM: 1600,
    EMERALD: 2000,
    DIAMOND: 2400,
    MASTER: 2800,
    GRANDMASTER: 3100,
    CHALLENGER: 3400,
  };
  const divs: Record<string, number> = { IV: 0, III: 100, II: 200, I: 300 };
  const base = tiers[tier.toUpperCase()] ?? 0;
  const div = divs[division.toUpperCase()] ?? 0;
  return base + div;
}

function buildAggregates(
  matches: MatchHistoryEntry[],
  soloRank: RankedQueueInfo | null
): {
  accountStats: AccountStatsSummary;
  championStats: ChampionStatEntry[];
  lpHistory: LpPoint[];
} {
  if (matches.length === 0) {
    return {
      accountStats: emptyAccountStats(),
      championStats: [],
      lpHistory: [],
    };
  }

  let wins = 0;
  let totalKills = 0;
  let totalDeaths = 0;
  let totalAssists = 0;
  let totalCsMin = 0;
  let totalGpm = 0;
  let totalVisMin = 0;
  let totalKp = 0;
  let totalDraft = 0;
  let totalMacro = 0;

  const byChamp = new Map<
    string,
    {
      championId: number;
      championKey: string;
      championName: string;
      games: number;
      wins: number;
      kills: number;
      deaths: number;
      assists: number;
      csMin: number;
      gpm: number;
      draft: number;
      macro: number;
    }
  >();

  const byRole = new Map<Role, { games: number; wins: number }>();

  for (const m of matches) {
    if (m.win) wins += 1;
    totalKills += m.kills;
    totalDeaths += m.deaths;
    totalAssists += m.assists;
    totalCsMin += m.csPerMin;
    totalGpm += m.gpm;
    totalVisMin += m.visionScore / Math.max(1, m.gameDurationSec / 60);
    totalKp += m.killParticipation;
    totalDraft += m.aiDraftScore;
    totalMacro += m.aiMacroScore;

    const rEntry = byRole.get(m.role) ?? { games: 0, wins: 0 };
    rEntry.games += 1;
    if (m.win) rEntry.wins += 1;
    byRole.set(m.role, rEntry);

    const cKey = m.championKey || m.championName;
    const cEntry = byChamp.get(cKey) ?? {
      championId: m.championId,
      championKey: m.championKey,
      championName: m.championName,
      games: 0,
      wins: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      csMin: 0,
      gpm: 0,
      draft: 0,
      macro: 0,
    };
    cEntry.games += 1;
    if (m.win) cEntry.wins += 1;
    cEntry.kills += m.kills;
    cEntry.deaths += m.deaths;
    cEntry.assists += m.assists;
    cEntry.csMin += m.csPerMin;
    cEntry.gpm += m.gpm;
    cEntry.draft += m.aiDraftScore;
    cEntry.macro += m.aiMacroScore;
    byChamp.set(cKey, cEntry);
  }

  const n = matches.length;
  const accountStats: AccountStatsSummary = {
    totalGames: n,
    wins,
    losses: n - wins,
    winRate: Math.round((wins / n) * 1000) / 10,
    avgKda: Math.round(((totalKills + totalAssists) / Math.max(1, totalDeaths)) * 100) / 100,
    avgCsPerMin: Math.round((totalCsMin / n) * 10) / 10,
    avgGpm: Math.round(totalGpm / n),
    avgVisionPerMin: Math.round((totalVisMin / n) * 100) / 100,
    avgKillParticipation: Math.round(totalKp / n),
    avgDraftScore: Math.round((totalDraft / n) * 10) / 10,
    avgMacroScore: Math.round((totalMacro / n) * 10) / 10,
    last10: matches.slice(0, 10).map((m) => ({
      matchId: m.matchId,
      win: m.win,
      championKey: m.championKey,
    })),
    roleBreakdown: Array.from(byRole.entries())
      .map(([role, stats]) => ({
        role,
        games: stats.games,
        winRate: Math.round((stats.wins / stats.games) * 100),
      }))
      .sort((a, b) => b.games - a.games),
  };

  const championStats: ChampionStatEntry[] = Array.from(byChamp.values())
    .map((c) => ({
      championId: c.championId,
      championKey: c.championKey,
      championName: c.championName,
      games: c.games,
      wins: c.wins,
      losses: c.games - c.wins,
      winRate: Math.round((c.wins / c.games) * 100),
      avgKills: Math.round((c.kills / c.games) * 10) / 10,
      avgDeaths: Math.round((c.deaths / c.games) * 10) / 10,
      avgAssists: Math.round((c.assists / c.games) * 10) / 10,
      kdaRatio: Math.round(((c.kills + c.assists) / Math.max(1, c.deaths)) * 100) / 100,
      avgCsPerMin: Math.round((c.csMin / c.games) * 10) / 10,
      avgGpm: Math.round(c.gpm / c.games),
      avgDraftScore: Math.round((c.draft / c.games) * 10) / 10,
      avgMacroScore: Math.round((c.macro / c.games) * 10) / 10,
    }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);

  // Build Ranked Solo LP Graph backwards from current LP across recent Ranked Solo matches
  const rankedSoloMatches = matches
    .filter((m) => m.queueLabel === 'Ranked Solo')
    .slice(0, 12);
  const currentTotalLp = soloRank
    ? tierToBaseLp(soloRank.tier, soloRank.division) + soloRank.lp
    : 450;
  const displayRank = soloRank
    ? `${soloRank.tier} ${soloRank.division} · ${soloRank.lp} LP`
    : 'UNRANKED';

  const lpPoints: LpPoint[] = [];
  let cursorLp = currentTotalLp;
  const chrono = [...rankedSoloMatches];
  for (let i = 0; i < chrono.length; i++) {
    const m = chrono[i];
    const delta = m.win ? 22 : -18;
    const d = new Date(m.gameCreationMs);
    const dateStr = `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}`;
    lpPoints.unshift({
      label: `G${chrono.length - i}`,
      date: dateStr,
      lpValue: Math.max(0, cursorLp),
      displayRank,
      delta,
    });
    cursorLp = Math.max(0, cursorLp - delta);
  }

  return { accountStats, championStats, lpHistory: lpPoints };
}

export class RiotProfileService {
  private readonly lcu: LcuClientService;
  private readonly ddragon: DataDragonService;
  private riotApiKey: string;

  constructor(lcu: LcuClientService, ddragon: DataDragonService, initialRiotApiKey = '') {
    this.lcu = lcu;
    this.ddragon = ddragon;
    this.riotApiKey = (initialRiotApiKey || process.env.RIOT_API_KEY || '').trim();
  }

  public setRiotApiKey(key: string): void {
    this.riotApiKey = (key || process.env.RIOT_API_KEY || '').trim();
  }

  public isRiotApiConfigured(): boolean {
    return this.riotApiKey.length > 0;
  }

  /**
   * Direct Riot Login via running League Client (LCU) — zero API key required.
   */
  public async fetchFromLcu(): Promise<RiotProfileState> {
    if (!this.lcu.isConnected()) {
      return {
        ...emptyProfileState(),
        error: 'League Client is not running. Open League of Legends or search by Riot ID with a Riot API key.',
      };
    }

    const summRes = await this.lcu.request<{
      puuid?: string;
      gameName?: string;
      tagLine?: string;
      displayName?: string;
      profileIconId?: number;
      summonerLevel?: number;
    }>('GET', '/lol-summoner/v1/current-summoner');

    if (summRes.status !== 200 || !summRes.data?.puuid) {
      return {
        ...emptyProfileState(),
        error: 'Could not read logged-in Riot account from League Client.',
      };
    }

    const summ = summRes.data;
    const puuid = summ.puuid ?? '';
    const regionRes = await this.lcu.request<{ region?: string; webRegion?: string }>(
      'GET',
      '/riotclient/region-locale'
    );
    const region = mapPlatformToRegion(regionRes.data?.region ?? regionRes.data?.webRegion);

    const rankedRes = await this.lcu.request<{
      queueMap?: Record<
        string,
        { tier?: string; division?: string; leaguePoints?: number; wins?: number; losses?: number }
      >;
    }>('GET', '/lol-ranked/v1/current-ranked-stats');

    const mapLcuRank = (
      qKey: 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR'
    ): RankedQueueInfo | null => {
      const q = rankedRes.data?.queueMap?.[qKey];
      if (!q || !q.tier || q.tier === 'NONE' || q.tier === 'UNRANKED') return null;
      return {
        queueType: qKey,
        tier: q.tier,
        division: q.division === 'NA' ? '' : q.division ?? '',
        lp: q.leaguePoints ?? 0,
        wins: q.wins ?? 0,
        losses: q.losses ?? 0,
      };
    };

    const soloRank = mapLcuRank('RANKED_SOLO_5x5');
    const flexRank = mapLcuRank('RANKED_FLEX_SR');

    const account: RiotAccountInfo = {
      puuid,
      gameName: summ.gameName || summ.displayName || 'Summoner',
      tagLine: summ.tagLine || region.replace(/[0-9]/g, ''),
      region,
      profileIconId: summ.profileIconId ?? 29,
      summonerLevel: summ.summonerLevel ?? 1,
      soloRank,
      flexRank,
      isLocalLcuAccount: true,
    };

    const matchRes = await this.lcu.request<{
      games?: {
        games?: Array<{
          gameId: number;
          queueId: number;
          gameDuration: number;
          gameCreation: number;
          participants?: Array<{
            participantId: number;
            teamId: number;
            championId: number;
            spell1Id: number;
            spell2Id: number;
            timeline?: { lane?: string; role?: string };
            stats?: {
              win?: boolean;
              kills?: number;
              deaths?: number;
              assists?: number;
              totalMinionsKilled?: number;
              neutralMinionsKilled?: number;
              goldEarned?: number;
              visionScore?: number;
              totalDamageDealtToChampions?: number;
              perk0?: number;
              perkPrimaryStyle?: number;
              perkSubStyle?: number;
              item0?: number;
              item1?: number;
              item2?: number;
              item3?: number;
              item4?: number;
              item5?: number;
              item6?: number;
            };
          }>;
        }>;
      };
    }>('GET', '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=20');

    const rawGames = matchRes.data?.games?.games ?? [];
    const matches: MatchHistoryEntry[] = rawGames
      .map((g) => {
        const p = g.participants?.[0];
        if (!p) return null;
        const st = p.stats ?? {};
        const champ = this.ddragon.getChampionById(p.championId);
        const role = mapRole(undefined, p.timeline?.lane, p.timeline?.role);
        const mins = Math.max(1, (g.gameDuration || 1) / 60);
        const cs = (st.totalMinionsKilled ?? 0) + (st.neutralMinionsKilled ?? 0);
        const csPerMin = Math.round((cs / mins) * 10) / 10;
        const gpm = Math.round((st.goldEarned ?? 0) / mins);
        const kills = st.kills ?? 0;
        const deaths = st.deaths ?? 0;
        const assists = st.assists ?? 0;
        const kp = Math.min(100, Math.round(((kills + assists) / Math.max(1, kills + assists + 8)) * 100));
        const items = [
          st.item0 ?? 0,
          st.item1 ?? 0,
          st.item2 ?? 0,
          st.item3 ?? 0,
          st.item4 ?? 0,
          st.item5 ?? 0,
          st.item6 ?? 0,
        ].filter((id) => id > 0);

        const scores = computeMatchScores({
          win: Boolean(st.win),
          kills,
          deaths,
          assists,
          csPerMin,
          gpm,
          visionScore: st.visionScore ?? 0,
          gameDurationSec: g.gameDuration || 1800,
          role,
          killParticipation: kp,
        });

        return {
          matchId: `${region}_${g.gameId}`,
          queueId: g.queueId,
          queueLabel: mapQueueLabel(g.queueId),
          win: Boolean(st.win),
          gameDurationSec: g.gameDuration || 0,
          gameCreationMs: g.gameCreation || Date.now(),
          role,
          championId: p.championId,
          championKey: champ?.key ?? 'Yasuo',
          championName: champ?.name ?? `Champion #${p.championId}`,
          opponentChampionKey: '',
          opponentChampionName: '',
          kills,
          deaths,
          assists,
          cs,
          csPerMin,
          goldEarned: st.goldEarned ?? 0,
          gpm,
          visionScore: st.visionScore ?? 0,
          damageDealt: st.totalDamageDealtToChampions ?? 0,
          killParticipation: kp,
          spell1Id: p.spell1Id || 4,
          spell2Id: p.spell2Id || 12,
          primaryStyleId: st.perkPrimaryStyle ?? 8000,
          subStyleId: st.perkSubStyle ?? 8400,
          keystoneId: st.perk0 ?? 8010,
          items,
          aiDraftScore: scores.aiDraftScore,
          aiMacroScore: scores.aiMacroScore,
        } satisfies MatchHistoryEntry;
      })
      .filter((m): m is MatchHistoryEntry => m !== null);

    const { accountStats, championStats, lpHistory } = buildAggregates(matches, soloRank);

    return {
      loading: false,
      error: null,
      source: 'lcu',
      account,
      matches,
      lpHistory,
      accountStats,
      championStats,
      lastUpdatedAt: Date.now(),
    };
  }

  /**
   * Search any Riot ID (GameName#TagLine + Region) via official Riot Games API.
   */
  public async searchByRiotId(
    gameName: string,
    tagLine: string,
    region: RiotRegion
  ): Promise<RiotProfileState> {
    const cleanName = gameName.trim();
    const cleanTag = tagLine.trim().replace(/^#/, '');
    if (!cleanName || !cleanTag) {
      return {
        ...emptyProfileState(),
        error: 'Enter both Riot Player Name and Tag Line (e.g. Faker #KR1).',
      };
    }

    if (!this.riotApiKey) {
      // If LCU is connected and matches the searched account, fall back to LCU directly!
      if (this.lcu.isConnected()) {
        const lcuProfile = await this.fetchFromLcu();
        if (
          lcuProfile.account &&
          lcuProfile.account.gameName.toLowerCase() === cleanName.toLowerCase()
        ) {
          return lcuProfile;
        }
      }
      return {
        ...emptyProfileState(),
        error:
          'Add your Riot API Key in Settings (or open League Client for automatic LCU Riot Login) to look up any Riot ID.',
      };
    }

    const headers = { 'X-Riot-Token': this.riotApiKey };
    const routing = getRoutingForRegion(region);

    const accRes = await httpsGetJson<{
      puuid?: string;
      gameName?: string;
      tagLine?: string;
    }>(
      `https://${routing}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(
        cleanName
      )}/${encodeURIComponent(cleanTag)}`,
      headers
    );

    if (accRes.status === 401 || accRes.status === 403) {
      return {
        ...emptyProfileState(),
        error: 'Riot API Key expired or invalid (HTTP 403). Update it in Settings or connect via League Client.',
      };
    }

    if (accRes.status !== 200 || !accRes.data?.puuid) {
      return {
        ...emptyProfileState(),
        error: `Riot ID "${cleanName}#${cleanTag}" not found on ${region} (HTTP ${accRes.status}).`,
      };
    }

    const puuid = accRes.data.puuid;
    const platformHost = region.toLowerCase();

    const [summRes, leagueRes, matchIdsRes] = await Promise.all([
      httpsGetJson<{ id?: string; profileIconId?: number; summonerLevel?: number }>(
        `https://${platformHost}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(
          puuid
        )}`,
        headers
      ),
      httpsGetJson<
        Array<{
          queueType: string;
          tier: string;
          rank: string;
          leaguePoints: number;
          wins: number;
          losses: number;
        }>
      >(
        `https://${platformHost}.api.riotgames.com/lol/league/v4/entries/by-puuid/${encodeURIComponent(
          puuid
        )}`,
        headers
      ),
      httpsGetJson<string[]>(
        `https://${routing}.api.riotgames.com/lol/match/v5/matches/by-puuid/${encodeURIComponent(
          puuid
        )}/ids?start=0&count=15`,
        headers
      ),
    ]);

    const entries = Array.isArray(leagueRes.data) ? leagueRes.data : [];
    const findRank = (
      qType: 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR'
    ): RankedQueueInfo | null => {
      const e = entries.find((item) => item.queueType === qType);
      if (!e) return null;
      return {
        queueType: qType,
        tier: e.tier,
        division: e.rank,
        lp: e.leaguePoints,
        wins: e.wins,
        losses: e.losses,
      };
    };

    const soloRank = findRank('RANKED_SOLO_5x5');
    const flexRank = findRank('RANKED_FLEX_SR');

    const account: RiotAccountInfo = {
      puuid,
      gameName: accRes.data.gameName ?? cleanName,
      tagLine: accRes.data.tagLine ?? cleanTag,
      region,
      profileIconId: summRes.data?.profileIconId ?? 29,
      summonerLevel: summRes.data?.summonerLevel ?? 1,
      soloRank,
      flexRank,
      isLocalLcuAccount: false,
    };

    const matchIds = Array.isArray(matchIdsRes.data) ? matchIdsRes.data.slice(0, 15) : [];
    const matches: MatchHistoryEntry[] = [];

    // Fetch match details in small batches to respect Riot API rate limits
    for (let i = 0; i < matchIds.length; i += 5) {
      const batch = matchIds.slice(i, i + 5);
      const results = await Promise.all(
        batch.map((id) =>
          httpsGetJson<{
            info?: {
              queueId?: number;
              gameDuration?: number;
              gameCreation?: number;
              participants?: Array<{
                puuid: string;
                teamId: number;
                teamPosition?: string;
                individualPosition?: string;
                lane?: string;
                role?: string;
                championId: number;
                championName: string;
                win: boolean;
                kills: number;
                deaths: number;
                assists: number;
                totalMinionsKilled: number;
                neutralMinionsKilled: number;
                goldEarned: number;
                visionScore: number;
                totalDamageDealtToChampions: number;
                summoner1Id: number;
                summoner2Id: number;
                perks?: {
                  styles?: Array<{
                    style: number;
                    selections?: Array<{ perk: number }>;
                  }>;
                };
                item0: number;
                item1: number;
                item2: number;
                item3: number;
                item4: number;
                item5: number;
                item6: number;
              }>;
            };
          }>(
            `https://${routing}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(id)}`,
            headers
          )
        )
      );

      for (let idx = 0; idx < results.length; idx++) {
        const res = results[idx];
        const info = res.data?.info;
        if (!info?.participants) continue;
        const me = info.participants.find((p) => p.puuid === puuid);
        if (!me) continue;

        const role = mapRole(me.teamPosition || me.individualPosition, me.lane, me.role);
        const opponent = info.participants.find(
          (p) =>
            p.teamId !== me.teamId &&
            mapRole(p.teamPosition || p.individualPosition, p.lane, p.role) === role
        );
        const myTeamKills = info.participants
          .filter((p) => p.teamId === me.teamId)
          .reduce((acc, p) => acc + p.kills, 0);

        const mins = Math.max(1, (info.gameDuration ?? 1) / 60);
        const cs = (me.totalMinionsKilled ?? 0) + (me.neutralMinionsKilled ?? 0);
        const csPerMin = Math.round((cs / mins) * 10) / 10;
        const gpm = Math.round((me.goldEarned ?? 0) / mins);
        const kp =
          myTeamKills > 0
            ? Math.min(100, Math.round(((me.kills + me.assists) / myTeamKills) * 100))
            : 0;

        const myChamp = this.ddragon.getChampionById(me.championId);
        const oppChamp = opponent ? this.ddragon.getChampionById(opponent.championId) : null;
        const items = [
          me.item0,
          me.item1,
          me.item2,
          me.item3,
          me.item4,
          me.item5,
          me.item6,
        ].filter((itemId) => itemId > 0);

        const primaryStyle = me.perks?.styles?.[0];
        const subStyle = me.perks?.styles?.[1];

        const scores = computeMatchScores({
          win: me.win,
          kills: me.kills,
          deaths: me.deaths,
          assists: me.assists,
          csPerMin,
          gpm,
          visionScore: me.visionScore ?? 0,
          gameDurationSec: info.gameDuration ?? 1800,
          role,
          killParticipation: kp,
        });

        matches.push({
          matchId: batch[idx],
          queueId: info.queueId ?? 420,
          queueLabel: mapQueueLabel(info.queueId ?? 420),
          win: me.win,
          gameDurationSec: info.gameDuration ?? 0,
          gameCreationMs: info.gameCreation ?? Date.now(),
          role,
          championId: me.championId,
          championKey: myChamp?.key ?? me.championName,
          championName: myChamp?.name ?? me.championName,
          opponentChampionKey: oppChamp?.key ?? opponent?.championName ?? '',
          opponentChampionName: oppChamp?.name ?? opponent?.championName ?? '',
          kills: me.kills,
          deaths: me.deaths,
          assists: me.assists,
          cs,
          csPerMin,
          goldEarned: me.goldEarned ?? 0,
          gpm,
          visionScore: me.visionScore ?? 0,
          damageDealt: me.totalDamageDealtToChampions ?? 0,
          killParticipation: kp,
          spell1Id: me.summoner1Id || 4,
          spell2Id: me.summoner2Id || 12,
          primaryStyleId: primaryStyle?.style ?? 8000,
          subStyleId: subStyle?.style ?? 8400,
          keystoneId: primaryStyle?.selections?.[0]?.perk ?? 8010,
          items,
          aiDraftScore: scores.aiDraftScore,
          aiMacroScore: scores.aiMacroScore,
        });
      }
    }

    const { accountStats, championStats, lpHistory } = buildAggregates(matches, soloRank);

    return {
      loading: false,
      error: null,
      source: 'riot-api',
      account,
      matches,
      lpHistory,
      accountStats,
      championStats,
      lastUpdatedAt: Date.now(),
    };
  }
}
