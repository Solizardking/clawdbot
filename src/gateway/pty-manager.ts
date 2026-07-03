/**
 * PTY Session Manager for Mobile Terminal Access
 *
 * Manages pseudo-terminal sessions that integrate with tmux for persistent
 * Claude Code sessions accessible from mobile devices via the gateway.
 *
 * Key features:
 * - tmux session creation/attachment
 * - PTY streaming over WebSocket
 * - Session persistence across disconnects
 * - Mobile-optimized resize handling
 */

import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";

type PtyModule = typeof import("@lydell/node-pty");

// Lazy-loaded PTY module to avoid breaking builds if not installed
let nodePty: PtyModule | null = null;

async function loadNodePty() {
  if (!nodePty) {
    try {
      nodePty = await import("@lydell/node-pty");
    } catch {
      throw new Error("@lydell/node-pty not installed. Run: pnpm add @lydell/node-pty");
    }
  }
  return nodePty;
}

export interface PTYSession {
  id: string;
  tmuxSession: string;
  created: number;
  lastActivity: number;
  cols: number;
  rows: number;
  subscribers: Set<string>;
}

export interface PTYOutput {
  sessionId: string;
  data: string;
  timestamp: number;
}

export interface TmuxSessionInfo {
  name: string;
  created: number;
  attached: boolean;
  windows: number;
  lastActivity: number;
}

type PTYHandle = {
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(signal?: string): void;
  onData(listener: (data: string) => void): void;
  onExit(listener: (event: { exitCode: number; signal?: number }) => void): void;
};

export class PTYManager extends EventEmitter {
  private sessions = new Map<string, PTYSession & { pty: PTYHandle }>();
  private defaultCols = 120;
  private defaultRows = 40;

  constructor() {
    super();
  }

  /**
   * List existing tmux sessions on the system
   */
  async listTmuxSessions(): Promise<TmuxSessionInfo[]> {
    return new Promise((resolve) => {
      const format =
        "#{session_name}|#{session_created}|#{session_attached}|#{session_windows}|#{session_activity}";
      const proc = spawn("tmux", ["list-sessions", "-F", format], {
        stdio: ["ignore", "pipe", "pipe"],
      });

      let stdout = "";
      proc.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
      });

      proc.on("close", (code) => {
        if (code !== 0 || !stdout.trim()) {
          resolve([]);
          return;
        }

        const sessions = stdout
          .trim()
          .split("\n")
          .map((line) => {
            const [name, created, attached, windows, activity] = line.split("|");
            return {
              name,
              created: parseInt(created, 10) * 1000,
              attached: attached === "1",
              windows: parseInt(windows, 10),
              lastActivity: parseInt(activity, 10) * 1000,
            };
          });

        resolve(sessions);
      });

      proc.on("error", () => {
        resolve([]);
      });
    });
  }

  /**
   * Check if a tmux session exists
   */
  async tmuxSessionExists(name: string): Promise<boolean> {
    return new Promise((resolve) => {
      const proc = spawn("tmux", ["has-session", "-t", name], {
        stdio: ["ignore", "ignore", "ignore"],
      });
      proc.on("close", (code) => resolve(code === 0));
      proc.on("error", () => resolve(false));
    });
  }

  /**
   * Create a new tmux session
   */
  async createTmuxSession(name: string, command?: string, windowName = "main"): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = ["new-session", "-d", "-s", name, "-n", windowName];
      if (command) {
        args.push(command);
      }

      const proc = spawn("tmux", args, {
        stdio: ["ignore", "ignore", "pipe"],
      });

      let stderr = "";
      proc.stderr?.on("data", (chunk) => {
        stderr += chunk.toString();
      });

      proc.on("close", (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Failed to create tmux session: ${stderr.trim()}`));
        }
      });

      proc.on("error", (err) => {
        reject(err);
      });
    });
  }

  /**
   * Kill a tmux session
   */
  async killTmuxSession(name: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const proc = spawn("tmux", ["kill-session", "-t", name], {
        stdio: ["ignore", "ignore", "pipe"],
      });

      proc.on("close", (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Failed to kill tmux session: ${name}`));
        }
      });

      proc.on("error", reject);
    });
  }

  /**
   * Create or attach to a PTY session connected to a tmux session
   */
  async createOrAttach(
    tmuxSessionName: string,
    connId: string,
    options?: { cols?: number; rows?: number; createIfMissing?: boolean; command?: string },
  ): Promise<string> {
    const pty = await loadNodePty();
    const cols = options?.cols ?? this.defaultCols;
    const rows = options?.rows ?? this.defaultRows;

    // Check if tmux session exists
    const exists = await this.tmuxSessionExists(tmuxSessionName);

    if (!exists) {
      if (options?.createIfMissing !== false) {
        // Create new tmux session with optional command
        const command = options?.command ?? "bash";
        await this.createTmuxSession(tmuxSessionName, command);
      } else {
        throw new Error(`tmux session '${tmuxSessionName}' does not exist`);
      }
    }

    // Check if we already have a PTY for this tmux session
    const existingSession = Array.from(this.sessions.values()).find(
      (s) => s.tmuxSession === tmuxSessionName,
    );

    if (existingSession) {
      existingSession.subscribers.add(connId);
      existingSession.lastActivity = Date.now();
      return existingSession.id;
    }

    // Spawn PTY attached to tmux
    const ptyInstance = pty.spawn("tmux", ["attach", "-t", tmuxSessionName], {
      name: "xterm-256color",
      cols,
      rows,
      cwd: process.cwd(),
      env: process.env as Record<string, string>,
    }) as unknown as PTYHandle;

    const sessionId = `pty_${tmuxSessionName}_${Date.now()}`;
    const session: PTYSession & { pty: PTYHandle } = {
      id: sessionId,
      pty: ptyInstance,
      tmuxSession: tmuxSessionName,
      created: Date.now(),
      lastActivity: Date.now(),
      cols,
      rows,
      subscribers: new Set([connId]),
    };

    this.sessions.set(sessionId, session);

    // Forward PTY output to subscribers
    ptyInstance.onData((data: string) => {
      session.lastActivity = Date.now();
      this.emit("output", {
        sessionId,
        data,
        timestamp: Date.now(),
      } satisfies PTYOutput);
    });

    ptyInstance.onExit(({ exitCode }: { exitCode: number }) => {
      this.sessions.delete(sessionId);
      this.emit("exit", { sessionId, exitCode });
    });

    return sessionId;
  }

  /**
   * Write input to a PTY session
   */
  write(sessionId: string, data: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    session.lastActivity = Date.now();
    session.pty.write(data);
    return true;
  }

  /**
   * Resize a PTY session
   */
  resize(sessionId: string, cols: number, rows: number): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    session.cols = cols;
    session.rows = rows;
    session.lastActivity = Date.now();
    session.pty.resize(cols, rows);
    return true;
  }

  /**
   * Detach a subscriber from a PTY session
   */
  detach(sessionId: string, connId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    session.subscribers.delete(connId);

    // Don't kill the PTY even if no subscribers - tmux keeps it alive
    // The PTY can be reattached later
    return true;
  }

  /**
   * Get session info
   */
  getSession(sessionId: string): PTYSession | undefined {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return undefined;
    }

    // Return without the pty instance
    const { pty: _, ...info } = session;
    return info;
  }

  /**
   * List active PTY sessions
   */
  listSessions(): PTYSession[] {
    return Array.from(this.sessions.values()).map(({ pty: _, ...info }) => info);
  }

  /**
   * Find PTY session by tmux session name
   */
  findByTmuxSession(tmuxSessionName: string): PTYSession | undefined {
    const session = Array.from(this.sessions.values()).find(
      (s) => s.tmuxSession === tmuxSessionName,
    );
    if (!session) {
      return undefined;
    }
    const { pty: _, ...info } = session;
    return info;
  }

  /**
   * Kill a PTY session (but not the underlying tmux session)
   */
  async killPTY(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    session.pty.kill();
    this.sessions.delete(sessionId);
    return true;
  }

  /**
   * Cleanup all PTY sessions
   */
  async cleanup(): Promise<void> {
    for (const session of this.sessions.values()) {
      try {
        session.pty.kill();
      } catch {
        // Ignore errors during cleanup
      }
    }
    this.sessions.clear();
  }
}

// Singleton instance
let ptyManager: PTYManager | null = null;

export function getPTYManager(): PTYManager {
  if (!ptyManager) {
    ptyManager = new PTYManager();
  }
  return ptyManager;
}

export function resetPTYManager(): void {
  if (ptyManager) {
    void ptyManager.cleanup();
    ptyManager = null;
  }
}
