import https from 'node:https';

export interface RiotLiveItem {
  itemID: number;
  displayName: string;
  count: number;
  price: number;
  slot: number;
}

export interface RiotLivePlayer {
  championName: string;
  rawChampionName?: string;
  isBot: boolean;
  isDead: boolean;
  respawnTimer?: number;
  items: RiotLiveItem[];
  level: number;
  position: string;
  riotId?: string;
  summonerName: string;
  team: 'ORDER' | 'CHAOS' | string;
  scores: {
    assists: number;
    creepScore: number;
    deaths: number;
    kills: number;
    wardScore: number;
  };
}

export interface RiotAllGameData {
  activePlayer: {
    summonerName: string;
    riotId?: string;
    level: number;
    currentGold: number;
    championStats: {
      abilityPower: number;
      armor: number;
      attackDamage: number;
      currentHealth: number;
      magicResist: number;
      maxHealth: number;
      moveSpeed: number;
    };
  };
  allPlayers: RiotLivePlayer[];
  events?: {
    Events?: Array<{
      EventID: number;
      EventName: string;
      EventTime: number;
      KillerName?: string;
      DragonType?: string;
    }>;
  };
  gameData: {
    gameMode: string;
    gameTime: number;
    mapName: string;
  };
}

export class LiveClientService {
  private readonly agent = new https.Agent({ rejectUnauthorized: false });
  private connected = false;

  public isConnected(): boolean {
    return this.connected;
  }

  public async pollAllGameData(): Promise<RiotAllGameData | null> {
    return new Promise((resolve) => {
      const req = https.get(
        {
          hostname: '127.0.0.1',
          port: 2999,
          path: '/liveclientdata/allgamedata',
          agent: this.agent,
          timeout: 1600,
        },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            this.connected = false;
            resolve(null);
            return;
          }
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as RiotAllGameData;
              if (parsed?.activePlayer && Array.isArray(parsed.allPlayers)) {
                this.connected = true;
                resolve(parsed);
                return;
              }
            } catch {
              // Incomplete payload during loading screen
            }
            this.connected = false;
            resolve(null);
          });
        }
      );

      req.on('error', () => {
        // ECONNREFUSED expected whenever no match / Practice Tool is active
        this.connected = false;
        resolve(null);
      });

      req.on('timeout', () => {
        req.destroy();
        this.connected = false;
        resolve(null);
      });
    });
  }
}
