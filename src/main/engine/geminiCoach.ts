import { GoogleGenAI } from '@google/genai';
import type {
  ChampSelectState,
  CoachInsight,
  GeminiModelPreference,
  GroundingSource,
  LiveChatMessage,
  LiveGameState,
  MacroReviewReport,
  MatchHistoryEntry,
  MetaExplorerResult,
  Role,
  TierListEntry,
} from '../../shared/types';
import type { DataDragonService } from '../services/ddragon';
import type { GeminiVoteAdjustment } from './champSelectVoter';

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const HIGH_QUOTA_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;
const FULL_CASCADE = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;
const COOLDOWN_MS = 12_000;

interface GeminiChampSelectResponse {
  headline: string;
  summary: string;
  keyPoints: string[];
  recommendations: Array<{
    championName: string;
    delta: number;
    metaWinRate?: number;
    reason: string;
  }>;
}

interface GeminiLiveCoachResponse {
  headline: string;
  summary: string;
  keyPoints: string[];
  recommendedPivot?: string;
}

function extractInteractionText(interaction: unknown): string | null {
  if (!interaction || typeof interaction !== 'object') return null;
  const obj = interaction as {
    output_text?: string | null;
    outputs?: Array<{ type?: string; text?: string }>;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim().length > 0) {
    return obj.output_text;
  }
  if (Array.isArray(obj.outputs)) {
    const textParts = obj.outputs
      .filter((o) => o && o.type === 'text' && typeof o.text === 'string')
      .map((o) => o.text as string);
    if (textParts.length > 0) return textParts.join('\n');
  }
  if (Array.isArray(obj.steps)) {
    const parts: string[] = [];
    for (const step of obj.steps) {
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const c of step.content) {
          if (c.type === 'text' && typeof c.text === 'string') parts.push(c.text);
        }
      }
    }
    if (parts.length > 0) return parts.join('\n');
  }
  return null;
}

function extractGroundingSources(interaction: unknown): GroundingSource[] {
  const sources: GroundingSource[] = [];
  const seen = new Set<string>();
  if (!interaction || typeof interaction !== 'object') return sources;

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const rec = node as Record<string, unknown>;
    const url =
      (typeof rec.url === 'string' && rec.url) ||
      (typeof rec.uri === 'string' && rec.uri) ||
      '';
    if (url.startsWith('http') && !seen.has(url)) {
      seen.add(url);
      const title =
        (typeof rec.title === 'string' && rec.title.trim()) ||
        new URL(url).hostname.replace(/^www\./, '');
      sources.push({ title, url });
    }
    for (const val of Object.values(rec)) {
      if (val && typeof val === 'object') visit(val);
    }
  };

  visit(interaction);
  return sources.slice(0, 6);
}

function parseJsonSafe<T>(raw: string): T | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export class GeminiCoachService {
  private apiKey: string;
  private modelPreference: GeminiModelPreference;
  private lastUsedModel: string = DEFAULT_MODEL;
  private client: GoogleGenAI | null = null;
  private lastCallAt = 0;
  private lastError: string | null = null;
  private inFlight = false;
  // Track per-model temporary cooldowns when a specific model hits 429 so we seamlessly route around it
  private modelCooldownUntil = new Map<string, number>();

  constructor(initialApiKey = '', initialPreference: GeminiModelPreference = 'auto') {
    this.apiKey = (initialApiKey || process.env.GEMINI_API_KEY || '').trim();
    const envModel = (process.env.GEMINI_MODEL ?? '').trim() as GeminiModelPreference;
    this.modelPreference =
      envModel && ['auto', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'].includes(envModel)
        ? envModel
        : initialPreference;
    if (this.apiKey) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
  }

  public setApiKey(key: string): void {
    const nextKey = (key || process.env.GEMINI_API_KEY || '').trim();
    if (nextKey === this.apiKey) return;
    this.apiKey = nextKey;
    this.client = this.apiKey ? new GoogleGenAI({ apiKey: this.apiKey }) : null;
    this.lastError = null;
    this.modelCooldownUntil.clear();
  }

  public setModelPreference(pref: GeminiModelPreference): void {
    this.modelPreference = pref;
  }

  public isConfigured(): boolean {
    return Boolean(this.client);
  }

  public getModel(): string {
    return this.modelPreference === 'auto'
      ? `Auto (${this.lastUsedModel})`
      : this.modelPreference;
  }

  /**
   * Smart model cascade with full Google Search + JSON compatibility:
   * - Never combines `response_format` with `google_search` (which causes HTTP 400 on Gemini API).
   * - Tries Interactions API first, and cleanly falls back to `models.generateContent` if needed.
   * - Seamlessly fails over across models on 429 / unavailable model errors.
   */
  private async runInteraction(params: {
    task: 'heavy' | 'fast';
    systemInstruction: string;
    input: string;
    schema: Record<string, unknown>;
    useGoogleSearch: boolean;
  }): Promise<{ interaction: unknown; text: string; modelUsed: string } | null> {
    if (!this.client) return null;

    const now = Date.now();
    let candidates: string[];
    if (this.modelPreference !== 'auto') {
      candidates = [
        this.modelPreference,
        ...FULL_CASCADE.filter((m) => m !== this.modelPreference),
      ];
    } else if (params.task === 'fast') {
      candidates = [...HIGH_QUOTA_MODELS, DEFAULT_MODEL];
    } else {
      candidates = [...FULL_CASCADE];
    }

    const ready = candidates.filter((m) => (this.modelCooldownUntil.get(m) ?? 0) <= now);
    const ordered = ready.length > 0 ? ready : candidates;

    const jsonReminder = `\n\nIMPORTANT: Return ONLY a single valid JSON object matching this JSON schema (no prose outside JSON):\n${JSON.stringify(params.schema)}`;
    let lastErrMsg = 'Gemini request failed';

    for (const model of ordered) {
      const searchModes = params.useGoogleSearch ? [true, false] : [false];
      for (const withSearch of searchModes) {
        // 1. Try Interactions API (without conflicting response_format when google_search is enabled)
        try {
          const interaction = await this.client.interactions.create({
            model,
            store: false,
            ...(withSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
            system_instruction: withSearch
              ? `${params.systemInstruction}${jsonReminder}`
              : params.systemInstruction,
            input: params.input,
            ...(!withSearch
              ? {
                  response_mime_type: 'application/json',
                  response_format: params.schema,
                }
              : {}),
          });
          const text = extractInteractionText(interaction);
          if (text) {
            this.lastUsedModel = model;
            this.lastError = null;
            return { interaction, text, modelUsed: model };
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          lastErrMsg = msg;
          const isAuthErr = msg.includes('401') || msg.includes('403') || msg.includes('API_KEY');
          if (isAuthErr) {
            this.lastError = `Invalid Gemini API Key: ${msg.slice(0, 120)}`;
            return null;
          }
        }

        // 2. Fallback to models.generateContent (works across all @google/genai 1.x+ versions & Google AI Studio keys)
        try {
          const response = await this.client.models.generateContent({
            model,
            contents: params.input,
            config: {
              systemInstruction: withSearch
                ? `${params.systemInstruction}${jsonReminder}`
                : params.systemInstruction,
              ...(withSearch
                ? { tools: [{ googleSearch: {} }] }
                : { responseMimeType: 'application/json' }),
            },
          });
          const text = response.text?.trim() ?? '';
          if (text) {
            this.lastUsedModel = model;
            this.lastError = null;
            return { interaction: response, text, modelUsed: model };
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          lastErrMsg = msg;
          const isAuthErr = msg.includes('401') || msg.includes('403') || msg.includes('API_KEY');
          if (isAuthErr) {
            this.lastError = `Invalid Gemini API Key: ${msg.slice(0, 120)}`;
            return null;
          }
          const isRateLimit =
            msg.includes('429') ||
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.toLowerCase().includes('quota');
          if (isRateLimit) {
            if (withSearch) continue;
            this.modelCooldownUntil.set(model, Date.now() + 65_000);
            break;
          }
          // Model not found or unsupported — move to next model in cascade
          if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
            break;
          }
        }
      }
    }

    this.lastError = lastErrMsg.slice(0, 160);
    return null;
  }

  /**
   * Explicit connectivity check triggered from Settings -> Test Connection.
   */
  public async testConnection(): Promise<{ ok: boolean; model?: string; error?: string }> {
    if (!this.client) {
      return { ok: false, error: 'No Gemini API Key configured.' };
    }
    const res = await this.runInteraction({
      task: 'heavy',
      useGoogleSearch: true,
      systemInstruction: 'Return JSON {"status":"ok","note":"connected"}',
      input: 'Ping test for current League of Legends patch.',
      schema: {
        type: 'object',
        properties: { status: { type: 'string' }, note: { type: 'string' } },
        required: ['status'],
      },
    });
    if (res) {
      return { ok: true, model: res.modelUsed };
    }
    return { ok: false, error: this.lastError ?? 'Could not reach Gemini API.' };
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public getCooldownRemainingSec(): number {
    const elapsed = Date.now() - this.lastCallAt;
    if (elapsed >= COOLDOWN_MS) return 0;
    return Math.ceil((COOLDOWN_MS - elapsed) / 1000);
  }

  private canInvoke(ignoreCooldown = false): boolean {
    if (!this.client || this.inFlight) return false;
    if (!ignoreCooldown && Date.now() - this.lastCallAt < COOLDOWN_MS) return false;
    return true;
  }

  /**
   * Real online Google-Search-grounded Draft Coach.
   * Considers ALL champions in the current live patch meta (no champion pool restriction).
   */
  public async refineChampSelect(
    state: ChampSelectState,
    patch: string,
    force = false
  ): Promise<{ insight: CoachInsight; adjustments: Map<string, GeminiVoteAdjustment> } | null> {
    if (!this.canInvoke(force)) return null;

    this.inFlight = true;
    this.lastCallAt = Date.now();
    try {
      const promptPayload = {
        currentPatch: patch,
        role: state.localRole,
        phase: state.phase,
        localChampion: state.localChampionName || 'None',
        bannedChampions: [...state.bans.myTeamBanNames, ...state.bans.theirTeamBanNames],
        myTeam: state.myTeam.map((m) => ({
          champ: m.championName || 'Open',
          role: m.assignedPosition,
          locked: m.isLockedIn,
        })),
        enemyTeam: state.theirTeam.map((e) => ({
          champ: e.championName || 'Hidden',
          role: e.assignedPosition,
          locked: e.isLockedIn,
        })),
      };

      const schema = {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          summary: { type: 'string' },
          keyPoints: { type: 'array', items: { type: 'string' } },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                championName: { type: 'string' },
                delta: { type: 'number' },
                metaWinRate: { type: 'number' },
                reason: { type: 'string' },
              },
              required: ['championName', 'delta', 'reason'],
            },
          },
        },
        required: ['headline', 'summary', 'keyPoints', 'recommendations'],
      };

      const res = await this.runInteraction({
        task: 'heavy',
        useGoogleSearch: true,
        systemInstruction: `You are Verdant.gg, an elite Challenger League of Legends AI Draft Coach.
CRITICAL RULES:
1. ALWAYS use Google Search to check CURRENT League of Legends Patch ${patch} statistics (u.gg, lolalytics, op.gg, latest patch notes, and recent community/pro meta reports).
2. NEVER use outdated seasons, removed items, or old patch metas. Only cite current Patch ${patch} data.
3. Recommend the 6–8 strongest meta champions across the ENTIRE League roster for the player's role (do NOT restrict to a small pool), excluding banned/picked champs.
4. Return score deltas between -1.0 and +1.5, current patch win rate %, and crisp, data-backed reasoning.`,
        input: `Analyze this live Champ Select draft for Patch ${patch} and return JSON:\n${JSON.stringify(promptPayload)}`,
        schema,
      });
      if (!res) return null;
      const { interaction, text: rawText, modelUsed } = res;
      if (!rawText) return null;

      const parsed = parseJsonSafe<GeminiChampSelectResponse>(rawText);
      if (!parsed) return null;

      const adjustments = new Map<string, GeminiVoteAdjustment>();
      for (const adj of parsed.recommendations ?? []) {
        if (!adj?.championName) continue;
        adjustments.set(adj.championName.toLowerCase(), {
          championName: adj.championName,
          delta: Math.max(-1.2, Math.min(1.5, Number(adj.delta) || 0.6)),
          reason: adj.reason,
          metaWinRate: typeof adj.metaWinRate === 'number' ? adj.metaWinRate : undefined,
        });
      }

      const groundingSources = extractGroundingSources(interaction);
      this.lastError = null;
      return {
        adjustments,
        insight: {
          id: `gemini-draft-${Date.now()}`,
          source: 'gemini',
          trigger: 'champ-select',
          timestamp: Date.now(),
          headline: parsed.headline || `Patch ${patch} Meta Draft Analysis`,
          summary: parsed.summary || 'Evaluated live patch meta, matchups, and team synergy.',
          keyPoints: (parsed.keyPoints ?? []).slice(0, 4),
          modelUsed,
          groundingSources,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini draft request failed';
      this.lastError = msg.includes('429')
        ? 'Rate limited (429) — deterministic fallback active'
        : msg.slice(0, 120);
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  /**
   * Real online Google-Search-grounded In-Game Live Build & Recall Coach.
   */
  public async coachLiveGame(
    live: LiveGameState,
    patch: string,
    trigger: 'recall' | 'enemy-spike' | 'manual',
    force = false
  ): Promise<CoachInsight | null> {
    if (!this.canInvoke(force)) return null;

    this.inFlight = true;
    this.lastCallAt = Date.now();
    try {
      const promptPayload = {
        currentPatch: patch,
        trigger,
        gameTimeMin: Math.round(live.gameTimeSec / 60),
        me: {
          champ: live.activePlayer.championName,
          level: live.activePlayer.level,
          gold: live.activePlayer.currentGold,
          kda: `${live.activePlayer.kills}/${live.activePlayer.deaths}/${live.activePlayer.assists}`,
          items: live.activePlayer.items.map((i) => i.name),
        },
        enemyProfile: {
          avgArmor: live.enemyProfile.avgArmor,
          avgMr: live.enemyProfile.avgMr,
          healingThreat: live.enemyProfile.healingThreat,
          shieldingThreat: live.enemyProfile.shieldingThreat,
          adRatio: live.enemyProfile.adThreatRatio,
        },
        topThreats: live.enemyTeam.slice(0, 4).map((e) => ({
          champ: e.championName,
          kda: `${e.kills}/${e.deaths}/${e.assists}`,
          items: e.items.map((i) => i.name),
          tags: e.threatTags,
        })),
        solverTopRecs: live.recommendations.slice(0, 4).map((r) => ({
          item: r.name,
          cost: r.goldCost,
          reason: r.reason,
        })),
      };

      const schema = {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          summary: { type: 'string' },
          keyPoints: { type: 'array', items: { type: 'string' } },
          recommendedPivot: { type: 'string' },
        },
        required: ['headline', 'summary', 'keyPoints'],
      };

      const res = await this.runInteraction({
        task: 'heavy',
        useGoogleSearch: true,
        systemInstruction: `You are Verdant.gg, a live League of Legends itemization & macro coach for Patch ${patch}.
Use Google Search to verify current Patch ${patch} optimal builds and item stats for ${live.activePlayer.championName} (never suggest removed or outdated items).
Give one crisp next-buy / situational pivot call and 2-3 high-impact tactical bullets for the current gold and enemy threats.`,
        input: JSON.stringify(promptPayload),
        schema,
      });
      if (!res) return null;
      const { interaction, text: rawText, modelUsed } = res;
      if (!rawText) return null;
      const parsed = parseJsonSafe<GeminiLiveCoachResponse>(rawText);
      if (!parsed) return null;

      const groundingSources = extractGroundingSources(interaction);
      this.lastError = null;
      return {
        id: `gemini-live-${Date.now()}`,
        source: 'gemini',
        trigger,
        timestamp: Date.now(),
        headline: parsed.headline || 'Live Recall Adjustment',
        summary: parsed.summary || live.nextRecallPlan.subtext,
        keyPoints: (parsed.keyPoints ?? []).slice(0, 4),
        recommendedPivot: parsed.recommendedPivot,
        modelUsed,
        groundingSources,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      this.lastError = msg.includes('429')
        ? 'Rate limited (429) — deterministic fallback active'
        : msg.slice(0, 120);
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  /**
   * Live Patch Meta Tier List powered by Gemini + Google Search.
   */
  public async fetchMetaTierList(
    role: Role,
    elo: string,
    patch: string,
    ddragon: DataDragonService
  ): Promise<{ entries: TierListEntry[]; sources: GroundingSource[] } | null> {
    if (!this.client) return null;

    try {
      const schema = {
        type: 'object',
        properties: {
          entries: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                championName: { type: 'string' },
                tier: { type: 'string' },
                winRate: { type: 'number' },
                pickRate: { type: 'number' },
                banRate: { type: 'number' },
                trend: { type: 'string' },
                counters: { type: 'array', items: { type: 'string' } },
                summary: { type: 'string' },
              },
              required: ['championName', 'tier', 'winRate', 'pickRate', 'banRate', 'summary'],
            },
          },
        },
        required: ['entries'],
      };

      const res = await this.runInteraction({
        task: 'heavy',
        useGoogleSearch: true,
        systemInstruction: `You are Verdant.gg's Meta Analytics Engine.
Search live League of Legends Patch ${patch} statistics (u.gg, lolalytics, op.gg) for ${role} in ${elo} rank.
Return the top 15 champions for ${role} strictly on Patch ${patch} (no outdated patches).
Valid tiers: "S+", "S", "A", "B", "C". Valid trends: "up", "stable", "down".`,
        input: `Fetch current Patch ${patch} ${role} tier list for ${elo} with win rate, pick rate, ban rate, top 3 counters, and 1-sentence meta note.`,
        schema,
      });
      if (!res) return null;
      const { interaction, text: rawText } = res;
      if (!rawText) return null;
      const parsed = parseJsonSafe<{
        entries: Array<{
          championName: string;
          tier: string;
          winRate: number;
          pickRate: number;
          banRate: number;
          trend?: string;
          counters?: string[];
          summary: string;
        }>;
      }>(rawText);
      if (!parsed?.entries?.length) return null;

      const entries: TierListEntry[] = parsed.entries.map((e) => {
        const dd = ddragon.getChampionByName(e.championName);
        const tier = (['S+', 'S', 'A', 'B', 'C'].includes(e.tier) ? e.tier : 'A') as TierListEntry['tier'];
        const trend = (['up', 'stable', 'down'].includes(e.trend ?? '')
          ? e.trend
          : 'stable') as TierListEntry['trend'];
        return {
          championId: dd?.id ?? 0,
          championKey: dd?.key ?? e.championName.replace(/[^a-zA-Z0-9]/g, ''),
          championName: dd?.name ?? e.championName,
          role,
          tier,
          winRate: Math.round((Number(e.winRate) || 50) * 10) / 10,
          pickRate: Math.round((Number(e.pickRate) || 5) * 10) / 10,
          banRate: Math.round((Number(e.banRate) || 3) * 10) / 10,
          trend,
          counters: (e.counters ?? []).slice(0, 3),
          summary: e.summary || 'Strong current-patch performance.',
        };
      });

      return {
        entries,
        sources: extractGroundingSources(interaction),
      };
    } catch (err) {
      this.lastError = err instanceof Error ? err.message.slice(0, 120) : 'Tier list fetch failed';
      return null;
    }
  }

  /**
   * iTero-style Post-Game Macro Coach review for a specific match.
   */
  public async analyzeMatchMacro(
    match: MatchHistoryEntry,
    patch: string,
    ddragon: DataDragonService
  ): Promise<MacroReviewReport> {
    const itemNames = match.items.map((id) => ddragon.getItemName(id, `Item #${id}`));
    const mins = Math.max(1, Math.round(match.gameDurationSec / 60));

    if (this.client) {
      try {
        const schema = {
          type: 'object',
          properties: {
            overallScore: { type: 'number' },
            laningScore: { type: 'number' },
            economyScore: { type: 'number' },
            itemizationScore: { type: 'number' },
            macroImpactScore: { type: 'number' },
            headline: { type: 'string' },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            mistakes: { type: 'array', items: { type: 'string' } },
            actionableDrills: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'overallScore',
            'laningScore',
            'economyScore',
            'itemizationScore',
            'macroImpactScore',
            'headline',
            'summary',
            'strengths',
            'mistakes',
            'actionableDrills',
          ],
        };

        const res = await this.runInteraction({
          task: 'heavy',
          useGoogleSearch: true,
          systemInstruction: `You are Verdant.gg's AI Macro Coach (like iTero Macro Coach).
Search current Patch ${patch} optimal itemization and lane benchmarks for ${match.championName} (${match.role})${match.opponentChampionName ? ` vs ${match.opponentChampionName}` : ''}.
Score each pillar strictly from 0.1 to 5.0 and give concise, brutally honest, high-Elo coaching feedback.`,
          input: JSON.stringify({
            patch,
            result: match.win ? 'Victory' : 'Defeat',
            queue: match.queueLabel,
            durationMin: mins,
            champion: match.championName,
            opponent: match.opponentChampionName || 'Unknown',
            role: match.role,
            kda: `${match.kills}/${match.deaths}/${match.assists}`,
            csPerMin: match.csPerMin,
            gpm: match.gpm,
            visionScore: match.visionScore,
            killParticipationPct: match.killParticipation,
            items: itemNames,
          }),
          schema,
        });
        const interaction = res?.interaction;
        const rawText = res?.text ?? null;
        const parsed = rawText ? parseJsonSafe<Partial<MacroReviewReport>>(rawText) : null;
        if (parsed && parsed.headline) {
          const clamp = (v?: number) =>
            Math.round(Math.min(5.0, Math.max(0.1, Number(v) || match.aiMacroScore)) * 10) / 10;
          return {
            matchId: match.matchId,
            championName: match.championName,
            championKey: match.championKey,
            opponentName: match.opponentChampionName || 'Lane Opponent',
            role: match.role,
            win: match.win,
            overallScore: clamp(parsed.overallScore),
            laningScore: clamp(parsed.laningScore),
            economyScore: clamp(parsed.economyScore),
            itemizationScore: clamp(parsed.itemizationScore),
            macroImpactScore: clamp(parsed.macroImpactScore),
            headline: parsed.headline,
            summary: parsed.summary || '',
            strengths: (parsed.strengths ?? []).slice(0, 3),
            mistakes: (parsed.mistakes ?? []).slice(0, 3),
            actionableDrills: (parsed.actionableDrills ?? []).slice(0, 3),
            sources: extractGroundingSources(interaction),
            source: 'gemini',
            generatedAt: Date.now(),
          };
        }
      } catch (err) {
        this.lastError = err instanceof Error ? err.message.slice(0, 120) : null;
      }
    }

    // Deterministic fallback when Gemini key is not set
    const clamp = (v: number) => Math.round(Math.min(5.0, Math.max(0.1, v)) * 10) / 10;
    const csTarget = match.role === 'UTILITY' ? 1.5 : match.role === 'JUNGLE' ? 6.0 : 7.0;
    const eco = clamp((match.csPerMin / csTarget) * 3.4);
    const laning = clamp(match.deaths <= 4 ? 3.8 : match.deaths <= 7 ? 2.7 : 1.8);
    const impact = clamp((match.killParticipation / 55) * 3.5);

    return {
      matchId: match.matchId,
      championName: match.championName,
      championKey: match.championKey,
      opponentName: match.opponentChampionName || 'Lane Opponent',
      role: match.role,
      win: match.win,
      overallScore: match.aiMacroScore,
      laningScore: laning,
      economyScore: eco,
      itemizationScore: clamp(itemNames.length >= 3 ? 3.4 : 2.6),
      macroImpactScore: impact,
      headline: `${match.championName} ${match.win ? 'Win' : 'Loss'} Review (${match.kills}/${match.deaths}/${match.assists})`,
      summary: `Add a Gemini API Key in Settings to unlock live Patch ${patch} web-grounded Macro Coach breakdowns for every match.`,
      strengths: [
        match.csPerMin >= csTarget
          ? `Strong farm pace at ${match.csPerMin} CS/m (${match.gpm} GPM).`
          : `Maintained ${match.gpm} GPM across ${mins} minutes.`,
        `Kill participation: ${match.killParticipation}% with ${match.kills + match.assists} takedowns.`,
      ],
      mistakes: [
        match.deaths >= 6
          ? `High death count (${match.deaths}) surrendered tempo and shutdown gold.`
          : `Vision score (${match.visionScore}) can be improved around Baron/Dragon setups.`,
        match.csPerMin < csTarget
          ? `CS/m (${match.csPerMin}) lagged behind ${match.role} benchmark (${csTarget}+).`
          : 'Review wave resets before neutral objective spawns.',
      ],
      actionableDrills: [
        'Track enemy jungle timer at 3:15 and 6:30 before pushing past river.',
        'Recall 45 seconds before Dragon/Baron spawn to spend gold and sweep vision.',
      ],
      sources: [],
      source: 'deterministic',
      generatedAt: Date.now(),
    };
  }

  /**
   * Live Patch Meta & Counter Explorer (Tools tab) powered by Gemini + Google Search.
   */
  public async exploreChampionMeta(
    championName: string,
    role: Role,
    enemyName: string | undefined,
    patch: string,
    ddragon: DataDragonService
  ): Promise<MetaExplorerResult> {
    const dd = ddragon.getChampionByName(championName);
    const resolvedName = dd?.name ?? championName;
    const resolvedKey = dd?.key ?? championName.replace(/[^a-zA-Z0-9]/g, '');

    if (this.client) {
      try {
        const schema = {
          type: 'object',
          properties: {
            tier: { type: 'string' },
            winRateEst: { type: 'string' },
            summary: { type: 'string' },
            runesSummary: { type: 'string' },
            coreItems: { type: 'array', items: { type: 'string' } },
            situationalItems: { type: 'array', items: { type: 'string' } },
            strongAgainst: { type: 'array', items: { type: 'string' } },
            weakAgainst: { type: 'array', items: { type: 'string' } },
            patchNotesImpact: { type: 'string' },
            tips: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'tier',
            'winRateEst',
            'summary',
            'runesSummary',
            'coreItems',
            'situationalItems',
            'strongAgainst',
            'weakAgainst',
            'patchNotesImpact',
            'tips',
          ],
        };

        const res = await this.runInteraction({
          task: 'heavy',
          useGoogleSearch: true,
          systemInstruction: `You are Verdant.gg's Live Patch Meta Analyst.
ALWAYS search Google for the LATEST League of Legends Patch ${patch} statistics, pro builds, and community/Reddit meta reports for ${resolvedName} (${role})${enemyName ? ` vs ${enemyName}` : ''}.
Never reference outdated seasons or removed items. Be concise and concrete.`,
          input: `Give the Patch ${patch} meta breakdown for ${resolvedName} in ${role}${enemyName ? ` specifically against ${enemyName}` : ''}.`,
          schema,
        });
        const interaction = res?.interaction;
        const rawText = res?.text ?? null;
        const parsed = rawText ? parseJsonSafe<Partial<MetaExplorerResult>>(rawText) : null;
        if (parsed && parsed.summary) {
          return {
            championName: resolvedName,
            championKey: resolvedKey,
            role,
            enemyName,
            patch,
            tier: parsed.tier || 'A',
            winRateEst: parsed.winRateEst || '50.0%',
            summary: parsed.summary,
            runesSummary: parsed.runesSummary || 'Standard Keystone + Secondary',
            coreItems: (parsed.coreItems ?? []).slice(0, 4),
            situationalItems: (parsed.situationalItems ?? []).slice(0, 4),
            strongAgainst: (parsed.strongAgainst ?? []).slice(0, 4),
            weakAgainst: (parsed.weakAgainst ?? []).slice(0, 4),
            patchNotesImpact: parsed.patchNotesImpact || `Evaluated for Patch ${patch}.`,
            tips: (parsed.tips ?? []).slice(0, 4),
            sources: extractGroundingSources(interaction),
            source: 'gemini',
            generatedAt: Date.now(),
          };
        }
      } catch (err) {
        this.lastError = err instanceof Error ? err.message.slice(0, 120) : null;
      }
    }

    return {
      championName: resolvedName,
      championKey: resolvedKey,
      role,
      enemyName,
      patch,
      tier: 'A',
      winRateEst: '—',
      summary: `Configure your Gemini API Key in Settings to run live Patch ${patch} web searches across u.gg, lolalytics, and community reports for ${resolvedName}.`,
      runesSummary: 'Standard Role Keystone',
      coreItems: ['Check Live Meta with Gemini API Key'],
      situationalItems: ['Grievous Wounds / Penetration / Defensive Flex'],
      strongAgainst: [],
      weakAgainst: [],
      patchNotesImpact: `Offline baseline (Patch ${patch}).`,
      tips: ['Add GEMINI_API_KEY in Settings for real-time patch-accurate builds & matchup reports.'],
      sources: [],
      source: 'deterministic',
      generatedAt: Date.now(),
    };
  }

  /**
   * 1-minute live match chatbot update (auto-called every 60s of game time).
   */
  public async generateLiveMinuteUpdate(
    live: LiveGameState,
    patch: string
  ): Promise<LiveChatMessage> {
    const mins = Math.floor(live.gameTimeSec / 60);
    const topRec = live.recommendations[0];
    const topThreat = live.enemyProfile.highPriorityThreats[0] ?? live.enemyTeam[0];

    if (this.client) {
      try {
        const schema = {
          type: 'object',
          properties: {
            text: { type: 'string' },
            bullets: { type: 'array', items: { type: 'string' } },
          },
          required: ['text', 'bullets'],
        };

        const res = await this.runInteraction({
          task: 'fast',
          // Run web search every 5 minutes during match; use ultra-fast live-telemetry calls on intermediate minutes
          useGoogleSearch: mins % 5 === 0,
          systemInstruction: `You are Verdant.gg's real-time in-game League of Legends coach (Patch ${patch}).
Give a crisp 1-minute live update (1 short sentence + 2 concise tactical bullets) covering recall/item timing, objective setup, and the biggest threat right now. Never mention outdated items or old patches.`,
          input: JSON.stringify({
            minute: mins,
            patch,
            me: {
              champ: live.activePlayer.championName,
              level: live.activePlayer.level,
              gold: live.activePlayer.currentGold,
              kda: `${live.activePlayer.kills}/${live.activePlayer.deaths}/${live.activePlayer.assists}`,
              cs: live.activePlayer.cs,
              items: live.activePlayer.items.map((i) => i.name),
            },
            nextBuy: topRec ? `${topRec.name} (${topRec.goldCost}g, need ${topRec.remainingGold}g)` : 'None',
            enemyProfile: {
              avgArmor: live.enemyProfile.avgArmor,
              avgMr: live.enemyProfile.avgMr,
              healingThreat: live.enemyProfile.healingThreat,
            },
            topThreat: topThreat
              ? `${topThreat.championName} (${topThreat.kills}/${topThreat.deaths}/${topThreat.assists}, items: ${topThreat.items.map((i) => i.name).join(', ')})`
              : 'None',
          }),
          schema,
        });
        const interaction = res?.interaction;
        const rawText = res?.text ?? null;
        const parsed = rawText ? parseJsonSafe<{ text: string; bullets?: string[] }>(rawText) : null;
        if (parsed?.text) {
          return {
            id: `min-${mins}-${Date.now()}`,
            sender: 'coach',
            kind: 'minute-update',
            gameTimeSec: live.gameTimeSec,
            timestamp: Date.now(),
            text: parsed.text,
            bullets: (parsed.bullets ?? []).slice(0, 3),
            sources: extractGroundingSources(interaction),
            source: 'gemini',
          };
        }
      } catch {
        // Fallback below
      }
    }

    const bullets: string[] = [];
    if (topRec) {
      bullets.push(
        topRec.canAffordNow
          ? `Recall window open: buy ${topRec.name} (${topRec.goldCost}g) now.`
          : `Farm ${topRec.remainingGold}g more for ${topRec.name} (${topRec.goldCost}g).`
      );
    }
    if (topThreat) {
      bullets.push(
        `Track ${topThreat.championName} (${topThreat.kills}/${topThreat.deaths}/${topThreat.assists}) before overextending.`
      );
    }
    if (live.enemyProfile.healingThreat >= 42) {
      bullets.push('Enemy healing is high — keep Grievous Wounds prioritized.');
    }

    return {
      id: `min-${mins}-${Date.now()}`,
      sender: 'coach',
      kind: 'minute-update',
      gameTimeSec: live.gameTimeSec,
      timestamp: Date.now(),
      text: `${mins}:00 Check-In — ${live.activePlayer.currentGold}g banked (${live.activePlayer.kills}/${live.activePlayer.deaths}/${live.activePlayer.assists}, ${live.activePlayer.cs} CS).`,
      bullets: bullets.slice(0, 3),
      source: 'deterministic',
    };
  }

  /**
   * On-demand live game chatbot Q&A powered by Gemini + Google Search.
   */
  public async answerLiveGameQuestion(
    live: LiveGameState | null,
    patch: string,
    question: string,
    recentHistory: LiveChatMessage[]
  ): Promise<LiveChatMessage> {
    const gameTimeSec = live?.gameTimeSec ?? 0;

    if (this.client) {
      try {
        const schema = {
          type: 'object',
          properties: {
            text: { type: 'string' },
            bullets: { type: 'array', items: { type: 'string' } },
          },
          required: ['text'],
        };

        const context = live
          ? {
              patch,
              gameTimeMin: Math.floor(live.gameTimeSec / 60),
              me: {
                champ: live.activePlayer.championName,
                level: live.activePlayer.level,
                gold: live.activePlayer.currentGold,
                kda: `${live.activePlayer.kills}/${live.activePlayer.deaths}/${live.activePlayer.assists}`,
                cs: live.activePlayer.cs,
                items: live.activePlayer.items.map((i) => i.name),
              },
              enemies: live.enemyTeam.map((e) => ({
                champ: e.championName,
                kda: `${e.kills}/${e.deaths}/${e.assists}`,
                items: e.items.map((i) => i.name),
              })),
              solverRecs: live.recommendations.slice(0, 4).map((r) => `${r.name} (${r.goldCost}g)`),
            }
          : { patch, note: 'No active live match; general Patch meta question' };

        const historyLines = recentHistory
          .slice(-6)
          .map((m) => `${m.sender.toUpperCase()}: ${m.text}`)
          .join('\n');

        const res = await this.runInteraction({
          task: 'heavy',
          useGoogleSearch: true,
          systemInstruction: `You are Verdant.gg's Live In-Game Coach chatbot for League of Legends Patch ${patch}.
Answer the player's question directly, concisely, and accurately using the live game state AND Google Search for current Patch ${patch} stats/interactions. Never cite outdated patches or removed items.`,
          input: `LIVE STATE:\n${JSON.stringify(context)}\n\nRECENT CHAT:\n${historyLines}\n\nPLAYER QUESTION: ${question}`,
          schema,
        });
        const interaction = res?.interaction;
        const rawText = res?.text ?? null;
        const parsed = rawText ? parseJsonSafe<{ text: string; bullets?: string[] }>(rawText) : null;
        if (parsed?.text) {
          return {
            id: `ans-${Date.now()}`,
            sender: 'coach',
            kind: 'answer',
            gameTimeSec,
            timestamp: Date.now(),
            text: parsed.text,
            bullets: (parsed.bullets ?? []).slice(0, 3),
            sources: extractGroundingSources(interaction),
            source: 'gemini',
          };
        }
      } catch (err) {
        this.lastError = err instanceof Error ? err.message.slice(0, 120) : null;
      }
    }

    return {
      id: `ans-${Date.now()}`,
      sender: 'coach',
      kind: 'answer',
      gameTimeSec,
      timestamp: Date.now(),
      text: live
        ? `Offline mode: With ${live.activePlayer.currentGold}g on ${live.activePlayer.championName}, prioritize ${live.recommendations[0]?.name ?? 'your next core spike'}. Add a Gemini API Key in Settings for full live Patch ${patch} Q&A.`
        : `Add your Gemini API Key in Settings to ask live Patch ${patch} questions on demand.`,
      source: 'deterministic',
    };
  }

  public buildDeterministicChampSelectInsight(state: ChampSelectState): CoachInsight {
    const topPick = state.votes.find((v) => !v.isBanned && !v.isPicked);
    const points: string[] = [];
    if (topPick) {
      points.push(
        `Top Meta Vote: ${topPick.championName} (${topPick.score.toFixed(1)}/5.0 · ${topPick.tier}) — ${topPick.reason}`
      );
    }
    if (state.compSummary.allyFrontline === 0) {
      points.push('Team lacks frontline engage — prioritize tank/bruiser initiators.');
    }
    if (state.compSummary.allyAdCount >= 3 && state.compSummary.allyApCount === 0) {
      points.push('Draft is full AD — AP threats gain significant draft value.');
    }
    if (state.compSummary.enemyTanks >= 2) {
      points.push(`${state.compSummary.enemyTanks} enemy tanks detected — anti-tank shredders spike hard.`);
    }

    return {
      id: `det-draft-${state.localChampionId}-${state.phase}`,
      source: 'deterministic',
      trigger: 'champ-select',
      timestamp: Date.now(),
      headline: topPick
        ? `${topPick.championName} leads ${state.localRole} meta at ${topPick.score.toFixed(1)} / 5.0`
        : 'Draft Engine Ready',
      summary: state.localChampionName
        ? `Selected ${state.localChampionName} (${state.localRole}). Pick/ban directly from Verdant or push runes in one click.`
        : `Scoring all viable ${state.localRole} meta champions against live lobby picks & bans.`,
      keyPoints: points.slice(0, 3),
    };
  }

  public buildDeterministicLiveInsight(live: LiveGameState): CoachInsight {
    const topRec = live.recommendations[0];
    const points: string[] = [];
    if (live.enemyProfile.healingThreat >= 42) {
      points.push(
        `Enemy healing threat is high (${live.enemyProfile.healingThreat}/100) — grab an 800g Grievous Wounds component.`
      );
    }
    if (live.enemyProfile.avgArmor >= 120) {
      points.push(
        `Enemy average Armor is ${live.enemyProfile.avgArmor} — prioritize % Armor Penetration next.`
      );
    }
    if (live.enemyProfile.highPriorityThreats.length > 0) {
      const t = live.enemyProfile.highPriorityThreats[0];
      points.push(`Primary enemy threat: ${t.championName} (${t.kills}/${t.deaths}/${t.assists}).`);
    }
    if (points.length === 0 && topRec) {
      points.push(`Stay on your active baseline build: ${topRec.name} (${topRec.goldCost}g).`);
    }

    return {
      id: `det-live-${Math.floor(live.gameTimeSec / 30)}`,
      source: 'deterministic',
      trigger: 'recall',
      timestamp: Date.now(),
      headline: live.nextRecallPlan.headline,
      summary: live.nextRecallPlan.subtext,
      keyPoints: points.slice(0, 3),
      recommendedPivot: topRec?.category === 'situational-pivot' ? topRec.name : undefined,
    };
  }
}
