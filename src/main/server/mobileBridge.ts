import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import QRCode from 'qrcode';
import { WebSocketServer, WebSocket } from 'ws';
import type { ClientCommand, VerdantSnapshot } from '../../shared/types';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function detectLanIpv4(): string {
  const ifaces = os.networkInterfaces();
  const candidates: Array<{ address: string; score: number }> = [];

  for (const [name, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    const lowerName = name.toLowerCase();
    // De-prioritize virtual adapters (WSL, Hyper-V, VirtualBox, Docker, Tailscale)
    const isVirtual =
      lowerName.includes('vethernet') ||
      lowerName.includes('wsl') ||
      lowerName.includes('docker') ||
      lowerName.includes('vmware') ||
      lowerName.includes('virtualbox');

    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      let score = isVirtual ? 1 : 10;
      if (entry.address.startsWith('192.168.')) score += 5;
      else if (entry.address.startsWith('10.')) score += 3;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(entry.address)) score += 2;
      candidates.push({ address: entry.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? '127.0.0.1';
}

export interface MobileBridgeOptions {
  port: number;
  staticDir: string;
  getSnapshot: () => VerdantSnapshot;
  onCommand: (cmd: ClientCommand) => Promise<{ ok: boolean; error?: string }>;
  onClientCountChange: (count: number) => void;
}

export class MobileBridgeServer {
  private readonly port: number;
  private readonly staticDir: string;
  private readonly getSnapshot: () => VerdantSnapshot;
  private readonly onCommand: (cmd: ClientCommand) => Promise<{ ok: boolean; error?: string }>;
  private readonly onClientCountChange: (count: number) => void;

  private server: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private lanIp = '127.0.0.1';
  private mobileUrl: string | null = null;
  private qrDataUrl: string | null = null;

  constructor(options: MobileBridgeOptions) {
    this.port = options.port;
    this.staticDir = options.staticDir;
    this.getSnapshot = options.getSnapshot;
    this.onCommand = options.onCommand;
    this.onClientCountChange = options.onClientCountChange;
  }

  public getInfo(): {
    lanIp: string;
    port: number;
    mobileUrl: string | null;
    qrDataUrl: string | null;
    clientsConnected: number;
  } {
    return {
      lanIp: this.lanIp,
      port: this.port,
      mobileUrl: this.mobileUrl,
      qrDataUrl: this.qrDataUrl,
      clientsConnected: this.wss?.clients.size ?? 0,
    };
  }

  public async start(): Promise<void> {
    this.lanIp = detectLanIpv4();
    this.mobileUrl = `http://${this.lanIp}:${this.port}/mobile`;

    try {
      this.qrDataUrl = await QRCode.toDataURL(this.mobileUrl, {
        width: 240,
        margin: 2,
        color: {
          dark: '#7EDA9E',
          light: '#161D19',
        },
      });
    } catch {
      this.qrDataUrl = null;
    }

    this.server = http.createServer((req, res) => {
      this.handleHttpRequest(req, res);
    });

    this.wss = new WebSocketServer({ server: this.server });
    this.wss.on('connection', (ws) => {
      this.onClientCountChange(this.wss?.clients.size ?? 0);

      // Hydrate new mobile client immediately with current state snapshot (zero secrets)
      try {
        ws.send(JSON.stringify({ event: 'snapshot', payload: this.getSnapshot() }));
      } catch {
        // Ignore transient write errors
      }

      ws.on('message', async (raw) => {
        try {
          const parsed = JSON.parse(raw.toString('utf8')) as {
            type?: string;
            command?: ClientCommand;
          } & Partial<ClientCommand>;

          const cmd = (parsed.command ?? parsed) as ClientCommand;
          if (!cmd || typeof cmd.type !== 'string') return;
          const result = await this.onCommand(cmd);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ event: 'command-ack', payload: result }));
          }
        } catch {
          // Ignore malformed client payloads
        }
      });

      ws.on('close', () => {
        this.onClientCountChange(this.wss?.clients.size ?? 0);
      });
    });

    await new Promise<void>((resolve) => {
      this.server!.once('error', () => {
        // Port busy — leave server inactive gracefully without crashing Electron
        resolve();
      });
      this.server!.listen(this.port, '0.0.0.0', () => {
        resolve();
      });
    });
  }

  public broadcast(event: string, payload: unknown): void {
    if (!this.wss || this.wss.clients.size === 0) return;
    const message = JSON.stringify({ event, payload });
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(message);
        } catch {
          // Ignore closed socket
        }
      }
    }
  }

  private handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    // Health / snapshot JSON endpoint (never includes GEMINI_API_KEY)
    if (pathname === '/api/snapshot') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(this.getSnapshot()));
      return;
    }

    // Serve built SPA static assets from dist/
    const relativePath =
      pathname === '/' || pathname === '/mobile' || pathname === '/mobile/'
        ? 'index.html'
        : pathname.replace(/^\/+/, '');

    const safeResolved = path.resolve(this.staticDir, relativePath);
    const normalizedRoot = path.resolve(this.staticDir);

    // Guard against path traversal
    if (!safeResolved.startsWith(normalizedRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    let fileToServe = safeResolved;
    if (!fs.existsSync(fileToServe) || fs.statSync(fileToServe).isDirectory()) {
      fileToServe = path.join(normalizedRoot, 'index.html');
    }

    if (!fs.existsSync(fileToServe)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        `<!doctype html><html><body style="background:#0E1511;color:#DDE5DE;font-family:sans-serif;padding:24px;">
          <h2 style="color:#7EDA9E;">Verdant.gg LAN Bridge Active</h2>
          <p>Run <code>npm run build:renderer</code> once to serve the production PWA bundle at <code>${this.mobileUrl}</code>.</p>
        </body></html>`
      );
      return;
    }

    const ext = path.extname(fileToServe).toLowerCase();
    const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(fileToServe).pipe(res);
  }

  public async stop(): Promise<void> {
    if (this.wss) {
      for (const client of this.wss.clients) {
        client.terminate();
      }
      this.wss.close();
      this.wss = null;
    }
    if (this.server) {
      await new Promise<void>((resolve) => this.server!.close(() => resolve()));
      this.server = null;
    }
  }
}
