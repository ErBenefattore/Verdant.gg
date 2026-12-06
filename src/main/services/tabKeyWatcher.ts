import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

/**
 * Lightweight read-only Windows TAB key state watcher using Win32 GetAsyncKeyState(0x09).
 * Emits only on state changes (pressed -> released) with ~40ms latency and <0.1% CPU.
 * Never hooks into or injects into League of Legends.
 */
export class TabKeyWatcher {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private held = false;
  private readonly onChange: (held: boolean) => void;

  constructor(onChange: (held: boolean) => void) {
    this.onChange = onChange;
  }

  public isHeld(): boolean {
    return this.held;
  }

  public start(): void {
    if (process.platform !== 'win32' || this.proc) return;

    const psScript = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class VerdantKeyState {
  [DllImport("user32.dll")]
  public static extern short GetAsyncKeyState(int vKey);
}
"@
$last = $false
while ($true) {
  $down = ([VerdantKeyState]::GetAsyncKeyState(0x09) -band 0x8000) -ne 0
  if ($down -ne $last) {
    $last = $down
    if ($down) { [Console]::Out.WriteLine("1") } else { [Console]::Out.WriteLine("0") }
    [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 40
}
`;

    try {
      this.proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript],
        { windowsHide: true }
      );

      this.proc.stdout.on('data', (chunk: Buffer) => {
        const lines = chunk.toString('utf8').split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed === '1' && !this.held) {
            this.held = true;
            this.onChange(true);
          } else if (trimmed === '0' && this.held) {
            this.held = false;
            this.onChange(false);
          }
        }
      });

      this.proc.on('exit', () => {
        this.proc = null;
        if (this.held) {
          this.held = false;
          this.onChange(false);
        }
      });

      this.proc.on('error', () => {
        this.proc = null;
      });
    } catch {
      this.proc = null;
    }
  }

  public stop(): void {
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // Ignore
      }
      this.proc = null;
    }
    this.held = false;
  }
}
