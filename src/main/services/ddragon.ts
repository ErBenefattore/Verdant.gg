import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { findChampionMetaById, findChampionMetaByName, SUMMONER_SPELLS } from '../../shared/champions';
import type { SummonerSpellInfo } from '../../shared/types';

export interface DDragonChampion {
  id: string; // e.g. "Chogath"
  key: string; // numeric string e.g. "31"
  name: string; // e.g. "Cho'Gath"
  tags: string[];
}

export interface DDragonItem {
  name: string;
  plaintext?: string;
  gold: {
    base: number;
    total: number;
    sell: number;
    purchasable: boolean;
  };
  tags?: string[];
  stats?: Record<string, number>;
  from?: string[];
  into?: string[];
}

export interface DDragonRuneTree {
  id: number;
  key: string;
  name: string;
  slots: Array<{
    runes: Array<{
      id: number;
      key: string;
      name: string;
    }>;
  }>;
}

export interface DDragonSummoner {
  id: string;
  key: string;
  name: string;
}

const DEFAULT_FALLBACK_PATCH = '15.2.1';

function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
        return;
      }
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as T);
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error(`Timeout fetching ${url}`));
    });
  });
}

export class DataDragonService {
  private readonly cacheRoot: string;
  private patch = DEFAULT_FALLBACK_PATCH;
  private ready = false;

  private championsById = new Map<number, DDragonChampion>();
  private championsByKey = new Map<string, DDragonChampion>();
  private championsByName = new Map<string, DDragonChampion>();
  private itemsById = new Map<number, DDragonItem>();
  private runeNamesById = new Map<number, string>();
  private runeStyleNamesById = new Map<number, string>();
  private summonersById = new Map<number, SummonerSpellInfo>();

  constructor(userDataPath: string) {
    this.cacheRoot = path.join(userDataPath, 'ddragon-cache');
    for (const [id, spell] of Object.entries(SUMMONER_SPELLS)) {
      this.summonersById.set(Number(id), spell);
    }
  }

  public getPatch(): string {
    return this.patch;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public async initialize(): Promise<void> {
    fs.mkdirSync(this.cacheRoot, { recursive: true });

    let latestPatch = this.readCachedVersion() ?? DEFAULT_FALLBACK_PATCH;
    try {
      const versions = await fetchJson<string[]>(
        'https://ddragon.leagueoflegends.com/api/versions.json',
        6000
      );
      if (Array.isArray(versions) && versions.length > 0 && typeof versions[0] === 'string') {
        latestPatch = versions[0];
      }
    } catch {
      // Offline or rate-limited — continue with cached or fallback patch
    }

    this.patch = latestPatch;
    const versionDir = path.join(this.cacheRoot, latestPatch);
    fs.mkdirSync(versionDir, { recursive: true });

    const files = [
      { name: 'champion.json', url: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/data/en_US/champion.json` },
      { name: 'item.json', url: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/data/en_US/item.json` },
      { name: 'runesReforged.json', url: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/data/en_US/runesReforged.json` },
      { name: 'summoner.json', url: `https://ddragon.leagueoflegends.com/cdn/${latestPatch}/data/en_US/summoner.json` },
    ];

    const loaded: Record<string, unknown> = {};

    await Promise.all(
      files.map(async (file) => {
        const localFile = path.join(versionDir, file.name);
        if (fs.existsSync(localFile)) {
          try {
            loaded[file.name] = JSON.parse(fs.readFileSync(localFile, 'utf8'));
            return;
          } catch {
            // Corrupt cache file, re-fetch
          }
        }
        try {
          const data = await fetchJson<unknown>(file.url, 10000);
          fs.writeFileSync(localFile, JSON.stringify(data), 'utf8');
          loaded[file.name] = data;
        } catch {
          // Try falling back to any previously cached version
          const fallback = this.findAnyCachedFile(file.name);
          if (fallback) {
            loaded[file.name] = fallback;
          }
        }
      })
    );

    this.writeCachedVersion(latestPatch);
    this.hydrateIndexes(loaded);
    this.ready = this.championsById.size > 0 || this.itemsById.size > 0;
  }

  private readCachedVersion(): string | null {
    const metaPath = path.join(this.cacheRoot, 'meta.json');
    if (!fs.existsSync(metaPath)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { patch?: string };
      return parsed.patch ?? null;
    } catch {
      return null;
    }
  }

  private writeCachedVersion(patch: string): void {
    const metaPath = path.join(this.cacheRoot, 'meta.json');
    try {
      fs.writeFileSync(metaPath, JSON.stringify({ patch, updatedAt: Date.now() }, null, 2), 'utf8');
    } catch {
      // Non-fatal
    }
  }

  private findAnyCachedFile(filename: string): unknown | null {
    try {
      const entries = fs.readdirSync(this.cacheRoot, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const candidate = path.join(this.cacheRoot, entry.name, filename);
        if (fs.existsSync(candidate)) {
          return JSON.parse(fs.readFileSync(candidate, 'utf8'));
        }
      }
    } catch {
      // Ignore
    }
    return null;
  }

  private hydrateIndexes(loaded: Record<string, unknown>): void {
    const champPayload = loaded['champion.json'] as { data?: Record<string, DDragonChampion> } | undefined;
    if (champPayload?.data) {
      for (const champ of Object.values(champPayload.data)) {
        const numericId = Number(champ.key);
        if (!Number.isNaN(numericId)) {
          this.championsById.set(numericId, champ);
        }
        this.championsByKey.set(champ.id.toLowerCase(), champ);
        this.championsByName.set(champ.name.toLowerCase(), champ);
      }
    }

    const itemPayload = loaded['item.json'] as { data?: Record<string, DDragonItem> } | undefined;
    if (itemPayload?.data) {
      for (const [idStr, item] of Object.entries(itemPayload.data)) {
        const numericId = Number(idStr);
        if (!Number.isNaN(numericId)) {
          this.itemsById.set(numericId, item);
        }
      }
    }

    const runesPayload = loaded['runesReforged.json'] as DDragonRuneTree[] | undefined;
    if (Array.isArray(runesPayload)) {
      for (const tree of runesPayload) {
        this.runeStyleNamesById.set(tree.id, tree.name);
        for (const slot of tree.slots ?? []) {
          for (const rune of slot.runes ?? []) {
            this.runeNamesById.set(rune.id, rune.name);
          }
        }
      }
    }

    const summPayload = loaded['summoner.json'] as { data?: Record<string, DDragonSummoner> } | undefined;
    if (summPayload?.data) {
      for (const spell of Object.values(summPayload.data)) {
        const numericId = Number(spell.key);
        if (!Number.isNaN(numericId)) {
          this.summonersById.set(numericId, {
            id: numericId,
            key: spell.id,
            name: spell.name,
          });
        }
      }
    }
  }

  public getChampionById(id: number): { id: number; key: string; name: string } | null {
    const dd = this.championsById.get(id);
    if (dd) {
      return { id, key: dd.id, name: dd.name };
    }
    const meta = findChampionMetaById(id);
    if (meta) {
      return { id: meta.id, key: meta.key, name: meta.name };
    }
    return null;
  }

  public getChampionByName(name: string): { id: number; key: string; name: string } | null {
    const lower = name.toLowerCase().trim();
    const dd = this.championsByName.get(lower) ?? this.championsByKey.get(lower);
    if (dd) {
      return { id: Number(dd.key), key: dd.id, name: dd.name };
    }
    const meta = findChampionMetaByName(name);
    if (meta) {
      return { id: meta.id, key: meta.key, name: meta.name };
    }
    return null;
  }

  public getAllChampions(): Array<{ id: number; key: string; name: string; tags: string[] }> {
    return Array.from(this.championsById.values())
      .map((c) => ({
        id: Number(c.key),
        key: c.id,
        name: c.name,
        tags: c.tags ?? [],
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  public getItem(itemId: number): DDragonItem | null {
    return this.itemsById.get(itemId) ?? null;
  }

  public getItemGold(itemId: number, fallbackGold: number): number {
    return this.itemsById.get(itemId)?.gold?.total ?? fallbackGold;
  }

  public getItemName(itemId: number, fallbackName: string): string {
    return this.itemsById.get(itemId)?.name ?? fallbackName;
  }

  public getRuneName(runeId: number, fallback = `Rune #${runeId}`): string {
    return this.runeNamesById.get(runeId) ?? fallback;
  }

  public getRuneStyleName(styleId: number, fallback = `Tree #${styleId}`): string {
    return this.runeStyleNamesById.get(styleId) ?? fallback;
  }

  public getSummonerSpell(spellId: number): SummonerSpellInfo {
    return (
      this.summonersById.get(spellId) ??
      SUMMONER_SPELLS[spellId] ?? {
        id: spellId,
        key: 'SummonerFlash',
        name: `Spell ${spellId}`,
      }
    );
  }
}
