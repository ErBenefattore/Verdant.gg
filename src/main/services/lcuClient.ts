import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { LcuPushStatus, RuneBuildPreset } from '../../shared/types';

const execFileAsync = promisify(execFile);

export const LUSH_COACH_PREFIX = '[LushCoach]';

export interface LcuCredentials {
  port: number;
  password: string;
  protocol: string;
  lockfilePath?: string;
}

export interface LcuChampSelectAction {
  id: number;
  actorCellId: number;
  championId: number;
  completed: boolean;
  isInProgress: boolean;
  type: 'pick' | 'ban' | 'ten_bans_reveal' | string;
}

export interface LcuChampSelectPlayer {
  cellId: number;
  championId: number;
  championPickIntent: number;
  assignedPosition: string;
  spell1Id: number;
  spell2Id: number;
  summonerId: number;
}

export interface LcuChampSelectSession {
  localPlayerCellId: number;
  myTeam: LcuChampSelectPlayer[];
  theirTeam: LcuChampSelectPlayer[];
  actions: LcuChampSelectAction[][];
  bans?: {
    myTeamBans?: number[];
    theirTeamBans?: number[];
  };
  timer?: {
    adjustedTimeLeftInPhase?: number;
    phase?: string;
  };
}

interface LcuRunePage {
  id: number;
  name: string;
  primaryStyleId: number;
  subStyleId: number;
  selectedPerkIds: number[];
  isEditable?: boolean;
  isDeletable?: boolean;
  current?: boolean;
}

interface ManagedRunePersistence {
  managedRunePageId: number | null;
  lastUpdatedAt: number;
}

const DEFAULT_LOCKFILE_CANDIDATES = [
  'C:\\Riot Games\\League of Legends\\lockfile',
  'D:\\Riot Games\\League of Legends\\lockfile',
  'E:\\Riot Games\\League of Legends\\lockfile',
  'F:\\Riot Games\\League of Legends\\lockfile',
  'C:\\Program Files\\Riot Games\\League of Legends\\lockfile',
];

export class LcuClientService {
  private readonly agent = new https.Agent({ rejectUnauthorized: false });
  private readonly managedRuneStorePath: string;
  private credentials: LcuCredentials | null = null;
  private managedRunePageId: number | null = null;
  private lastCleanupSessionKey: string | null = null;

  constructor(userDataPath: string) {
    this.managedRuneStorePath = path.join(userDataPath, 'managed-rune-page.json');
    this.loadManagedRunePageId();
  }

  private loadManagedRunePageId(): void {
    if (!fs.existsSync(this.managedRuneStorePath)) return;
    try {
      const data = JSON.parse(
        fs.readFileSync(this.managedRuneStorePath, 'utf8')
      ) as ManagedRunePersistence;
      if (typeof data.managedRunePageId === 'number') {
        this.managedRunePageId = data.managedRunePageId;
      }
    } catch {
      this.managedRunePageId = null;
    }
  }

  private saveManagedRunePageId(id: number | null): void {
    this.managedRunePageId = id;
    try {
      fs.mkdirSync(path.dirname(this.managedRuneStorePath), { recursive: true });
      const payload: ManagedRunePersistence = {
        managedRunePageId: id,
        lastUpdatedAt: Date.now(),
      };
      fs.writeFileSync(this.managedRuneStorePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // Non-fatal persistence error
    }
  }

  public isConnected(): boolean {
    return this.credentials !== null;
  }

  public getPort(): number | null {
    return this.credentials?.port ?? null;
  }

  public getManagedRunePageId(): number | null {
    return this.managedRunePageId;
  }

  public async discoverCredentials(): Promise<LcuCredentials | null> {
    // 1. Check explicit env var & common Windows lockfile paths
    const candidates: string[] = [];
    if (process.env.LEAGUE_INSTALL_DIR) {
      candidates.push(path.join(process.env.LEAGUE_INSTALL_DIR, 'lockfile'));
    }
    candidates.push(...DEFAULT_LOCKFILE_CANDIDATES);

    for (const candidate of candidates) {
      const parsed = this.tryReadLockfile(candidate);
      if (parsed) {
        const alive = await this.verifyCredentials(parsed);
        if (alive) {
          this.credentials = parsed;
          return parsed;
        }
      }
    }

    // 2. Inspect running LeagueClientUx.exe on Windows
    if (process.platform === 'win32') {
      const fromProcess = await this.discoverFromWindowsProcess();
      if (fromProcess) {
        const alive = await this.verifyCredentials(fromProcess);
        if (alive) {
          this.credentials = fromProcess;
          return fromProcess;
        }
      }
    }

    this.credentials = null;
    return null;
  }

  private tryReadLockfile(lockfilePath: string): LcuCredentials | null {
    try {
      if (!fs.existsSync(lockfilePath)) return null;
      const content = fs.readFileSync(lockfilePath, 'utf8').trim();
      // Format: LeagueClient:PID:PORT:PASSWORD:PROTOCOL
      const parts = content.split(':');
      if (parts.length < 5) return null;
      const port = Number(parts[2]);
      const password = parts[3];
      const protocol = parts[4] || 'https';
      if (!Number.isFinite(port) || !password) return null;
      return { port, password, protocol, lockfilePath };
    } catch {
      return null;
    }
  }

  private async discoverFromWindowsProcess(): Promise<LcuCredentials | null> {
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          "Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\" | Select-Object -First 1 -ExpandProperty CommandLine",
        ],
        { timeout: 3000, windowsHide: true }
      );
      const cmd = stdout.trim();
      if (!cmd) return null;

      const portMatch = cmd.match(/--app-port=(\d+)/);
      const tokenMatch = cmd.match(/--remoting-auth-token=([^\s"]+)/);
      if (portMatch && tokenMatch) {
        return {
          port: Number(portMatch[1]),
          password: tokenMatch[1],
          protocol: 'https',
        };
      }

      const dirMatch = cmd.match(/--install-directory=([^"]+)/);
      if (dirMatch) {
        return this.tryReadLockfile(path.join(dirMatch[1].trim(), 'lockfile'));
      }
    } catch {
      // League client not running or PowerShell unavailable
    }
    return null;
  }

  private async verifyCredentials(creds: LcuCredentials): Promise<boolean> {
    const res = await this.rawRequest<unknown>(creds, 'GET', '/lol-summoner/v1/current-summoner');
    return res.status >= 200 && res.status < 500;
  }

  private rawRequest<T>(
    creds: LcuCredentials,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    endpoint: string,
    body?: unknown
  ): Promise<{ status: number; data: T | null; error?: string }> {
    return new Promise((resolve) => {
      const auth = Buffer.from(`riot:${creds.password}`).toString('base64');
      const payload = body !== undefined ? JSON.stringify(body) : undefined;
      const headers: Record<string, string | number> = {
        Authorization: `Basic ${auth}`,
        Accept: 'application/json',
      };
      if (payload !== undefined) {
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = https.request(
        {
          hostname: '127.0.0.1',
          port: creds.port,
          path: endpoint,
          method,
          headers,
          agent: this.agent,
          timeout: 3500,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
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
        }
      );

      req.on('error', (err) => {
        resolve({ status: 0, data: null, error: err.message });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({ status: 0, data: null, error: 'LCU request timeout' });
      });

      if (payload !== undefined) {
        req.write(payload);
      }
      req.end();
    });
  }

  public async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    endpoint: string,
    body?: unknown
  ): Promise<{ status: number; data: T | null; error?: string }> {
    if (!this.credentials) {
      return { status: 0, data: null, error: 'LCU not connected' };
    }
    const res = await this.rawRequest<T>(this.credentials, method, endpoint, body);
    if (res.status === 0) {
      // Connection dropped; clear credentials so next heartbeat rediscovers
      this.credentials = null;
    }
    return res;
  }

  public async getChampSelectSession(): Promise<LcuChampSelectSession | null> {
    if (!this.credentials) return null;
    const res = await this.request<LcuChampSelectSession>('GET', '/lol-champ-select/v1/session');
    if (res.status === 200 && res.data) {
      return res.data;
    }
    return null;
  }

  /**
   * Hover, lock-in pick, or ban a champion directly from within Verdant.gg.
   */
  public async performChampSelectAction(
    actionId: number,
    championId: number,
    completed: boolean
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.credentials) {
      return { ok: false, error: 'League Client not connected' };
    }
    const res = await this.request<unknown>(
      'PATCH',
      `/lol-champ-select/v1/session/actions/${actionId}`,
      { championId, completed }
    );
    if (res.status >= 200 && res.status < 300) {
      return { ok: true };
    }
    return {
      ok: false,
      error: res.error ?? `LCU action rejected (HTTP ${res.status})`,
    };
  }

  /**
   * Cleans up stale `[LushCoach]` rune pages from prior sessions on Champ Select entry
   * so the League client rune dropdown never accumulates duplicate pages.
   */
  public async cleanupStaleManagedPages(sessionKey: string): Promise<void> {
    if (!this.credentials || this.lastCleanupSessionKey === sessionKey) return;
    this.lastCleanupSessionKey = sessionKey;

    const pagesRes = await this.request<LcuRunePage[]>('GET', '/lol-perks/v1/pages');
    if (pagesRes.status !== 200 || !Array.isArray(pagesRes.data)) return;

    const managedPages = pagesRes.data.filter(
      (p) => p.isDeletable !== false && p.name.startsWith(LUSH_COACH_PREFIX)
    );

    if (managedPages.length === 0) {
      if (
        this.managedRunePageId !== null &&
        !pagesRes.data.some((p) => p.id === this.managedRunePageId)
      ) {
        this.saveManagedRunePageId(null);
      }
      return;
    }

    // Keep the tracked managedRunePageId (or the first existing [LushCoach] page) and delete all extra stale ones
    const keeper =
      managedPages.find((p) => p.id === this.managedRunePageId) ?? managedPages[0];
    this.saveManagedRunePageId(keeper.id);

    for (const stale of managedPages) {
      if (stale.id !== keeper.id) {
        await this.request('DELETE', `/lol-perks/v1/pages/${stale.id}`);
      }
    }
  }

  /**
   * Clean single-slot rune page replacement:
   * - Checks if `managedRunePageId` still exists in `/lol-perks/v1/pages`
   * - Removes any extra stale `[LushCoach]` pages
   * - Updates the single managed page in place via PUT (or cleanly deletes + recreates once if client requires a fresh object)
   * - Sets it active via `PUT /lol-perks/v1/currentpage`
   */
  public async pushRunePage(preset: RuneBuildPreset): Promise<Partial<LcuPushStatus>> {
    const now = Date.now();
    if (!this.credentials) {
      return {
        runePageStatus: 'failed',
        runePageMessage: 'League Client not connected',
        runePageUpdatedAt: now,
      };
    }

    const pageName = `${LUSH_COACH_PREFIX} ${preset.championName} · ${preset.title}`.slice(0, 48);
    const body = {
      name: pageName,
      primaryStyleId: preset.runes.primaryStyleId,
      subStyleId: preset.runes.subStyleId,
      selectedPerkIds: preset.runes.selectedPerkIds,
      current: true,
    };

    const pagesRes = await this.request<LcuRunePage[]>('GET', '/lol-perks/v1/pages');
    if (pagesRes.status !== 200 || !Array.isArray(pagesRes.data)) {
      return {
        runePageStatus: 'failed',
        runePageMessage: `Could not read rune pages (HTTP ${pagesRes.status})`,
        runePageUpdatedAt: now,
      };
    }

    const existingPages = pagesRes.data;
    const lushPages = existingPages.filter(
      (p) => p.isDeletable !== false && p.name.startsWith(LUSH_COACH_PREFIX)
    );

    // Pick single managed slot if tracked or present
    let targetPage: LcuRunePage | null =
      existingPages.find((p) => p.id === this.managedRunePageId && p.isEditable !== false) ??
      lushPages[0] ??
      null;

    // Delete any duplicate [LushCoach] pages so only 1 slot ever exists
    for (const dup of lushPages) {
      if (!targetPage || dup.id !== targetPage.id) {
        await this.request('DELETE', `/lol-perks/v1/pages/${dup.id}`);
      }
    }

    // Attempt in-place PUT update on the tracked managed page
    if (targetPage) {
      const putRes = await this.request<LcuRunePage>(
        'PUT',
        `/lol-perks/v1/pages/${targetPage.id}`,
        body
      );

      if (putRes.status >= 200 && putRes.status < 300) {
        this.saveManagedRunePageId(targetPage.id);
        await this.request('PUT', '/lol-perks/v1/currentpage', targetPage.id);
        return {
          runePageStatus: 'replaced',
          runePageId: targetPage.id,
          runePageName: pageName,
          runePageMessage: `Replaced ${LUSH_COACH_PREFIX} slot (#${targetPage.id})`,
          runePageUpdatedAt: now,
        };
      }

      // Fallback when LCU requires delete + recreate for rune mutation
      await this.request('DELETE', `/lol-perks/v1/pages/${targetPage.id}`);
      targetPage = null;
    }

    // If rune slots are full (no editable slots left), reuse the oldest editable custom page only if we had none
    const createRes = await this.request<LcuRunePage>('POST', '/lol-perks/v1/pages', body);
    if (createRes.status >= 200 && createRes.status < 300 && createRes.data?.id) {
      this.saveManagedRunePageId(createRes.data.id);
      await this.request('PUT', '/lol-perks/v1/currentpage', createRes.data.id);
      return {
        runePageStatus: this.managedRunePageId ? 'replaced' : 'created',
        runePageId: createRes.data.id,
        runePageName: pageName,
        runePageMessage: `Active ${LUSH_COACH_PREFIX} page (#${createRes.data.id})`,
        runePageUpdatedAt: now,
      };
    }

    return {
      runePageStatus: 'failed',
      runePageMessage: `LCU rune push rejected (HTTP ${createRes.status}) — free 1 custom rune slot if full`,
      runePageUpdatedAt: now,
    };
  }

  /**
   * Auto-push optimal summoner spells via PATCH /lol-champ-select/v1/session/my-selection
   */
  public async pushSummonerSpells(
    spell1Id: number,
    spell2Id: number
  ): Promise<Partial<LcuPushStatus>> {
    const now = Date.now();
    if (!this.credentials) {
      return {
        summonersStatus: 'failed',
        summonersMessage: 'League Client not connected',
        summonersUpdatedAt: now,
      };
    }

    const res = await this.request<unknown>(
      'PATCH',
      '/lol-champ-select/v1/session/my-selection',
      { spell1Id, spell2Id }
    );

    if (res.status >= 200 && res.status < 300) {
      return {
        summonersStatus: 'pushed',
        summonersMessage: 'Summoner spells pushed to Champ Select',
        summonersUpdatedAt: now,
      };
    }

    if (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 405) {
      return {
        summonersStatus: 'locked-or-restricted',
        summonersMessage: `LCU restricted spell swap (HTTP ${res.status}) — verify in client`,
        summonersUpdatedAt: now,
      };
    }

    return {
      summonersStatus: 'failed',
      summonersMessage: res.error ?? `Summoner push failed (HTTP ${res.status})`,
      summonersUpdatedAt: now,
    };
  }

  /**
   * Auto-push the paired generic item build as a single managed LCU item set
   * with graceful fallback if the current LCU build blocks item-set writes.
   */
  public async pushItemSet(preset: RuneBuildPreset): Promise<Partial<LcuPushStatus>> {
    const now = Date.now();
    if (!this.credentials) {
      return {
        itemSetStatus: 'failed',
        itemSetMessage: 'League Client not connected',
        itemSetUpdatedAt: now,
      };
    }

    const summRes = await this.request<{ summonerId?: number }>('GET', '/lol-summoner/v1/current-summoner');
    const summonerId = summRes.data?.summonerId;
    if (!summonerId) {
      return {
        itemSetStatus: 'unsupported-or-blocked',
        itemSetMessage: 'Summoner ID unavailable for item-set sync',
        itemSetUpdatedAt: now,
      };
    }

    const endpoint = `/lol-item-sets/v1/item-sets/${summonerId}/sets`;
    const getRes = await this.request<{ itemSets?: Array<Record<string, unknown>> }>(
      'GET',
      endpoint
    );

    if (getRes.status !== 200 || !getRes.data) {
      return {
        itemSetStatus: 'unsupported-or-blocked',
        itemSetMessage: `Item-set API unavailable on this LCU build (HTTP ${getRes.status})`,
        itemSetUpdatedAt: now,
      };
    }

    const existingSets = Array.isArray(getRes.data.itemSets) ? getRes.data.itemSets : [];
    const filteredSets = existingSets.filter(
      (s) =>
        s.uid !== 'verdant-lushcoach-active' &&
        !(typeof s.title === 'string' && s.title.startsWith(LUSH_COACH_PREFIX))
    );

    const newItemSet = {
      uid: 'verdant-lushcoach-active',
      title: `${LUSH_COACH_PREFIX} ${preset.championName} · ${preset.title}`,
      type: 'custom',
      map: 'any',
      mode: 'any',
      associatedChampions: [preset.championId],
      associatedMaps: [11, 12],
      sortrank: 0,
      blocks: [
        {
          type: 'Starter + Boots',
          items: [
            ...preset.genericBuild.starter.map((i) => ({ id: String(i.id), count: 1 })),
            { id: String(preset.genericBuild.boots.id), count: 1 },
          ],
        },
        {
          type: `Core Build (${preset.playstyleTag})`,
          items: preset.genericBuild.core.map((i) => ({ id: String(i.id), count: 1 })),
        },
        {
          type: 'Situational Pivots',
          items: preset.genericBuild.situational.map((i) => ({ id: String(i.id), count: 1 })),
        },
      ],
    };

    const putRes = await this.request<unknown>('PUT', endpoint, {
      ...getRes.data,
      itemSets: [newItemSet, ...filteredSets],
    });

    if (putRes.status >= 200 && putRes.status < 300) {
      return {
        itemSetStatus: 'pushed',
        itemSetMessage: `Synced ${LUSH_COACH_PREFIX} item set`,
        itemSetUpdatedAt: now,
      };
    }

    return {
      itemSetStatus: 'unsupported-or-blocked',
      itemSetMessage: `LCU blocked item-set write (HTTP ${putRes.status}) — using HUD guide`,
      itemSetUpdatedAt: now,
    };
  }
}
