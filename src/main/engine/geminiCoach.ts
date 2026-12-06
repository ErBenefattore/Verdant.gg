import { GoogleGenAI } from '@google/genai';
import type { ChampSelectState, CoachInsight, LiveGameState } from '../../shared/types';
import type { GeminiVoteAdjustment } from './champSelectVoter';

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const COOLDOWN_MS = 45_000;

interface GeminiChampSelectResponse {
  headline: string;
  summary: string;
  keyPoints: string[];
  adjustments: Array<{
    championName: string;
    delta: number;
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
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim().length > 0) {
    return obj.output_text;
  }
  if (Array.isArray(obj.outputs)) {
    const textParts = obj.outputs
      .filter((o) => o && o.type === 'text' && typeof o.text === 'string')
      .map((o) => o.text as string);
    if (textParts.length > 0) {
      return textParts.join('\n');
    }
  }
  return null;
}

export class GeminiCoachService {
  private readonly apiKey: string;
  private readonly model: string;
  private client: GoogleGenAI | null = null;
  private lastCallAt = 0;
  private lastError: string | null = null;
  private inFlight = false;

  constructor() {
    this.apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
    // Default to current Gemini 4 Hydrogen (replacing legacy deprecated gemini-2.5-flash-lite)
    this.model = (process.env.GEMINI_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
    if (this.apiKey) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.client);
  }

  public getModel(): string {
    return this.model;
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
   * Event-triggered Champ Select refinement when hovering/locking a pick or entering finalization.
   * Fails silently on missing key, network failure, or 429 rate-limit.
   */
  public async refineChampSelect(
    state: ChampSelectState,
    force = false
  ): Promise<{ insight: CoachInsight; adjustments: Map<string, GeminiVoteAdjustment> } | null> {
    if (!this.canInvoke(force)) return null;

    this.inFlight = true;
    this.lastCallAt = Date.now();
    try {
      const promptPayload = {
        role: state.localRole,
        phase: state.phase,
        localChampion: state.localChampionName || 'None',
        myTeam: state.myTeam.map((m) => ({
          champ: m.championName || 'Hovering',
          role: m.assignedPosition,
          locked: m.isLockedIn,
        })),
        enemyTeam: state.theirTeam.map((e) => ({
          champ: e.championName || 'Hidden',
          role: e.assignedPosition,
          locked: e.isLockedIn,
        })),
        topCandidates: state.votes
          .filter((v) => !v.isBanned && !v.isPicked)
          .slice(0, 6)
          .map((v) => ({
            name: v.championName,
            score: v.deterministicScore,
            reason: v.reason,
          })),
      };

      const schema = {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          summary: { type: 'string' },
          keyPoints: { type: 'array', items: { type: 'string' } },
          adjustments: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                championName: { type: 'string' },
                delta: { type: 'number' },
                reason: { type: 'string' },
              },
              required: ['championName', 'delta', 'reason'],
            },
          },
        },
        required: ['headline', 'summary', 'keyPoints', 'adjustments'],
      };

      const interaction = await this.client!.interactions.create({
        model: this.model,
        store: false,
        system_instruction:
          'You are Verdant.gg, a concise Challenger League of Legends draft coach. Given the draft state, return small score refinements (delta between -0.6 and +0.6) for the player pool and 2-3 punchy tactical bullets. Be brief and actionable.',
        input: JSON.stringify(promptPayload),
        response_mime_type: 'application/json',
        response_format: schema,
      });

      const rawText = extractInteractionText(interaction);
      if (!rawText) return null;

      const parsed = JSON.parse(rawText) as GeminiChampSelectResponse;
      const adjustments = new Map<string, GeminiVoteAdjustment>();
      for (const adj of parsed.adjustments ?? []) {
        if (!adj?.championName) continue;
        adjustments.set(adj.championName.toLowerCase(), {
          championName: adj.championName,
          delta: Math.max(-0.8, Math.min(0.8, Number(adj.delta) || 0)),
          reason: adj.reason,
        });
      }

      this.lastError = null;
      return {
        adjustments,
        insight: {
          id: `gemini-draft-${Date.now()}`,
          source: 'gemini',
          trigger: 'champ-select',
          timestamp: Date.now(),
          headline: parsed.headline || 'Draft Refinement Ready',
          summary: parsed.summary || 'Evaluated team synergy and lane matchups.',
          keyPoints: (parsed.keyPoints ?? []).slice(0, 3),
          modelUsed: this.model,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request skipped';
      // Fail silently on 429 or network error
      this.lastError = msg.includes('429') ? 'Rate limited (429) — deterministic mode active' : null;
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  /**
   * Event-triggered In-Game recall / enemy spike insight (>= 45s cooldown).
   */
  public async coachLiveGame(
    live: LiveGameState,
    trigger: 'recall' | 'enemy-spike' | 'manual',
    force = false
  ): Promise<CoachInsight | null> {
    if (!this.canInvoke(force)) return null;

    this.inFlight = true;
    this.lastCallAt = Date.now();
    try {
      const promptPayload = {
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
        topThreats: live.enemyTeam.slice(0, 3).map((e) => ({
          champ: e.championName,
          kda: `${e.kills}/${e.deaths}/${e.assists}`,
          items: e.items.map((i) => i.name),
          tags: e.threatTags,
        })),
        solverTopRecs: live.recommendations.slice(0, 3).map((r) => ({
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

      const interaction = await this.client!.interactions.create({
        model: this.model,
        store: false,
        system_instruction:
          'You are Verdant.gg, a concise live League of Legends itemization coach. Provide one ultra-clear next-buy or pivot recommendation and 2-3 short tactical reminders based on gold, enemy items, and threats.',
        input: JSON.stringify(promptPayload),
        response_mime_type: 'application/json',
        response_format: schema,
      });

      const rawText = extractInteractionText(interaction);
      if (!rawText) return null;
      const parsed = JSON.parse(rawText) as GeminiLiveCoachResponse;

      this.lastError = null;
      return {
        id: `gemini-live-${Date.now()}`,
        source: 'gemini',
        trigger,
        timestamp: Date.now(),
        headline: parsed.headline || 'Live Recall Adjustment',
        summary: parsed.summary || live.nextRecallPlan.subtext,
        keyPoints: (parsed.keyPoints ?? []).slice(0, 3),
        recommendedPivot: parsed.recommendedPivot,
        modelUsed: this.model,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      this.lastError = msg.includes('429') ? 'Rate limited (429) — deterministic mode active' : null;
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  /**
   * Builds an instant, zero-latency deterministic insight when Gemini is offline/cooling down.
   */
  public buildDeterministicChampSelectInsight(state: ChampSelectState): CoachInsight {
    const topPick = state.votes.find((v) => !v.isBanned && !v.isPicked);
    const points: string[] = [];
    if (topPick) {
      points.push(`Top Draft Vote: ${topPick.championName} (${topPick.score.toFixed(1)}/5.0 · ${topPick.tier}) — ${topPick.reason}`);
    }
    if (state.compSummary.allyFrontline === 0) {
      points.push('Your team currently lacks a frontline engage anchor — prioritize Sion, Cho\'Gath, Darius, or Trundle.');
    }
    if (state.compSummary.allyAdCount >= 3 && state.compSummary.allyApCount === 0) {
      points.push('Draft is full AD — AP threats (Diana, Malzahar, Cho\'Gath) gain massive value.');
    }
    if (state.compSummary.enemyTanks >= 2) {
      points.push(`${state.compSummary.enemyTanks} enemy tanks detected — Trundle, Darius, and Camille spike hard.`);
    }

    return {
      id: `det-draft-${state.localChampionId}-${state.phase}`,
      source: 'deterministic',
      trigger: 'champ-select',
      timestamp: Date.now(),
      headline: topPick
        ? `${topPick.championName} leads your pool at ${topPick.score.toFixed(1)} / 5.0`
        : 'Draft Engine Ready',
      summary: state.localChampionName
        ? `Locked/hovered ${state.localChampionName} in ${state.localRole}. Choose any of the 3 Rune + Summoner + Build cards to auto-push cleanly.`
        : `Evaluating your ${state.localRole} champion pool dynamically against live lobby picks & bans.`,
      keyPoints: points.slice(0, 3),
    };
  }

  public buildDeterministicLiveInsight(live: LiveGameState): CoachInsight {
    const topRec = live.recommendations[0];
    const points: string[] = [];
    if (live.enemyProfile.healingThreat >= 42) {
      points.push(`Enemy healing threat is elevated (${live.enemyProfile.healingThreat}/100) — prioritize an 800g Grievous Wounds component.`);
    }
    if (live.enemyProfile.avgArmor >= 120) {
      points.push(`Enemy average Armor is ${live.enemyProfile.avgArmor} — weave % Armor Pen into your next slot.`);
    }
    if (live.enemyProfile.highPriorityThreats.length > 0) {
      const t = live.enemyProfile.highPriorityThreats[0];
      points.push(`Watch ${t.championName} (${t.kills}/${t.deaths}/${t.assists}) — primary enemy damage threat.`);
    }
    if (points.length === 0 && topRec) {
      points.push(`Stay on your active preset baseline: ${topRec.name} (${topRec.goldCost}g).`);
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
