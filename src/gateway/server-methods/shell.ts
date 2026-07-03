/**
 * Shell Session Gateway Methods
 *
 * Exposes PTY/tmux session management to mobile clients via the gateway protocol.
 * Enables Remote Code-style terminal access from iOS/Android apps.
 */

import { Type, type Static } from "@sinclair/typebox";
import {
  getPTYManager,
  type PTYOutput,
  type PTYSession,
  type TmuxSessionInfo,
} from "../pty-manager.js";

type GatewayMethodContext = {
  connId: string;
};

// ═══════════════════════════════════════════════════════════════════════════════
// Schema Definitions
// ═══════════════════════════════════════════════════════════════════════════════

export const ShellListParamsSchema = Type.Object({
  includeTmux: Type.Optional(Type.Boolean()),
});
export type ShellListParams = Static<typeof ShellListParamsSchema>;

export const ShellCreateParamsSchema = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 64 }),
  command: Type.Optional(Type.String()),
  cols: Type.Optional(Type.Number({ minimum: 20, maximum: 500 })),
  rows: Type.Optional(Type.Number({ minimum: 5, maximum: 200 })),
});
export type ShellCreateParams = Static<typeof ShellCreateParamsSchema>;

export const ShellAttachParamsSchema = Type.Object({
  sessionName: Type.String({ minLength: 1 }),
  cols: Type.Optional(Type.Number({ minimum: 20, maximum: 500 })),
  rows: Type.Optional(Type.Number({ minimum: 5, maximum: 200 })),
  createIfMissing: Type.Optional(Type.Boolean()),
  command: Type.Optional(Type.String()),
});
export type ShellAttachParams = Static<typeof ShellAttachParamsSchema>;

export const ShellDetachParamsSchema = Type.Object({
  sessionId: Type.String(),
});
export type ShellDetachParams = Static<typeof ShellDetachParamsSchema>;

export const ShellInputParamsSchema = Type.Object({
  sessionId: Type.String(),
  data: Type.String(), // Raw input (not base64 for simplicity)
});
export type ShellInputParams = Static<typeof ShellInputParamsSchema>;

export const ShellResizeParamsSchema = Type.Object({
  sessionId: Type.String(),
  cols: Type.Number({ minimum: 20, maximum: 500 }),
  rows: Type.Number({ minimum: 5, maximum: 200 }),
});
export type ShellResizeParams = Static<typeof ShellResizeParamsSchema>;

export const ShellKillParamsSchema = Type.Object({
  sessionName: Type.String({ minLength: 1 }),
  killTmux: Type.Optional(Type.Boolean()),
});
export type ShellKillParams = Static<typeof ShellKillParamsSchema>;

// ═══════════════════════════════════════════════════════════════════════════════
// Response Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface ShellListResponse {
  ptySessions: PTYSession[];
  tmuxSessions?: TmuxSessionInfo[];
}

export interface ShellAttachResponse {
  sessionId: string;
  tmuxSession: string;
  cols: number;
  rows: number;
}

export interface ShellDetachResponse {
  detached: boolean;
}

export interface ShellInputResponse {
  written: boolean;
}

export interface ShellResizeResponse {
  resized: boolean;
}

export interface ShellKillResponse {
  killed: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Method Handlers
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * List shell sessions (both PTY and tmux)
 */
export async function handleShellList(
  params: ShellListParams,
  _ctx: GatewayMethodContext,
): Promise<ShellListResponse> {
  const manager = getPTYManager();

  const ptySessions = manager.listSessions();

  let tmuxSessions: TmuxSessionInfo[] | undefined;
  if (params.includeTmux !== false) {
    tmuxSessions = await manager.listTmuxSessions();
  }

  return { ptySessions, tmuxSessions };
}

/**
 * Create a new tmux session and optionally attach
 */
export async function handleShellCreate(
  params: ShellCreateParams,
  ctx: GatewayMethodContext,
): Promise<ShellAttachResponse> {
  const manager = getPTYManager();

  // Validate session name (alphanumeric + dash + underscore)
  if (!/^[a-zA-Z0-9_-]+$/.test(params.name)) {
    throw new Error("Session name must be alphanumeric with dashes/underscores only");
  }

  // Check if session already exists
  const exists = await manager.tmuxSessionExists(params.name);
  if (exists) {
    throw new Error(`tmux session '${params.name}' already exists`);
  }

  // Create and attach
  const sessionId = await manager.createOrAttach(params.name, ctx.connId, {
    cols: params.cols,
    rows: params.rows,
    createIfMissing: true,
    command: params.command ?? "clawdbot agent", // Default to clawdbot agent
  });

  const session = manager.getSession(sessionId);
  if (!session) {
    throw new Error("Failed to create session");
  }

  // Subscribe this connection to shell output events
  subscribeToShellOutput(ctx, sessionId);

  return {
    sessionId,
    tmuxSession: session.tmuxSession,
    cols: session.cols,
    rows: session.rows,
  };
}

/**
 * Attach to an existing tmux session
 */
export async function handleShellAttach(
  params: ShellAttachParams,
  ctx: GatewayMethodContext,
): Promise<ShellAttachResponse> {
  const manager = getPTYManager();

  const sessionId = await manager.createOrAttach(params.sessionName, ctx.connId, {
    cols: params.cols,
    rows: params.rows,
    createIfMissing: params.createIfMissing,
    command: params.command,
  });

  const session = manager.getSession(sessionId);
  if (!session) {
    throw new Error("Failed to attach to session");
  }

  // Subscribe this connection to shell output events
  subscribeToShellOutput(ctx, sessionId);

  return {
    sessionId,
    tmuxSession: session.tmuxSession,
    cols: session.cols,
    rows: session.rows,
  };
}

/**
 * Detach from a PTY session (keeps tmux running)
 */
export function handleShellDetach(
  params: ShellDetachParams,
  ctx: GatewayMethodContext,
): ShellDetachResponse {
  const manager = getPTYManager();
  const detached = manager.detach(params.sessionId, ctx.connId);

  // Unsubscribe from shell output events
  unsubscribeFromShellOutput(ctx, params.sessionId);

  return { detached };
}

/**
 * Send input to a PTY session
 */
export function handleShellInput(
  params: ShellInputParams,
  _ctx: GatewayMethodContext,
): ShellInputResponse {
  const manager = getPTYManager();
  const written = manager.write(params.sessionId, params.data);
  return { written };
}

/**
 * Resize a PTY session
 */
export function handleShellResize(
  params: ShellResizeParams,
  _ctx: GatewayMethodContext,
): ShellResizeResponse {
  const manager = getPTYManager();
  const resized = manager.resize(params.sessionId, params.cols, params.rows);
  return { resized };
}

/**
 * Kill a tmux session
 */
export async function handleShellKill(
  params: ShellKillParams,
  _ctx: GatewayMethodContext,
): Promise<ShellKillResponse> {
  const manager = getPTYManager();

  // First kill any PTY attached to this session
  const ptySession = manager.findByTmuxSession(params.sessionName);
  if (ptySession) {
    await manager.killPTY(ptySession.id);
  }

  // Optionally kill the tmux session itself
  if (params.killTmux) {
    try {
      await manager.killTmuxSession(params.sessionName);
    } catch {
      // Session may already be dead
    }
  }

  return { killed: true };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Event Subscription Helpers
// ═══════════════════════════════════════════════════════════════════════════════

const shellOutputSubscriptions = new Map<string, Set<string>>(); // sessionId -> Set<connId>

function subscribeToShellOutput(ctx: GatewayMethodContext, sessionId: string): void {
  let subs = shellOutputSubscriptions.get(sessionId);
  if (!subs) {
    subs = new Set();
    shellOutputSubscriptions.set(sessionId, subs);
  }
  subs.add(ctx.connId);
}

function unsubscribeFromShellOutput(ctx: GatewayMethodContext, sessionId: string): void {
  const subs = shellOutputSubscriptions.get(sessionId);
  if (subs) {
    subs.delete(ctx.connId);
    if (subs.size === 0) {
      shellOutputSubscriptions.delete(sessionId);
    }
  }
}

/**
 * Get subscribers for a shell output event
 */
export function getShellOutputSubscribers(sessionId: string): string[] {
  const subs = shellOutputSubscriptions.get(sessionId);
  return subs ? Array.from(subs) : [];
}

/**
 * Initialize shell output event forwarding
 * Call this when the gateway starts
 */
export function initShellOutputForwarding(
  broadcastToConnections: (connIds: string[], event: string, payload: unknown) => void,
): void {
  const manager = getPTYManager();

  manager.on("output", (output: PTYOutput) => {
    const subscribers = getShellOutputSubscribers(output.sessionId);
    if (subscribers.length > 0) {
      broadcastToConnections(subscribers, "shell.output", {
        sessionId: output.sessionId,
        data: output.data,
        timestamp: output.timestamp,
      });
    }
  });

  manager.on("exit", ({ sessionId, exitCode }: { sessionId: string; exitCode: number }) => {
    const subscribers = getShellOutputSubscribers(sessionId);
    if (subscribers.length > 0) {
      broadcastToConnections(subscribers, "shell.exit", {
        sessionId,
        exitCode,
      });
    }
    // Clean up subscriptions
    shellOutputSubscriptions.delete(sessionId);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// Method Registration
// ═══════════════════════════════════════════════════════════════════════════════

export const shellMethodHandlers = {
  "shell.list": handleShellList,
  "shell.create": handleShellCreate,
  "shell.attach": handleShellAttach,
  "shell.detach": handleShellDetach,
  "shell.input": handleShellInput,
  "shell.resize": handleShellResize,
  "shell.kill": handleShellKill,
};

export const shellMethodSchemas = {
  "shell.list": ShellListParamsSchema,
  "shell.create": ShellCreateParamsSchema,
  "shell.attach": ShellAttachParamsSchema,
  "shell.detach": ShellDetachParamsSchema,
  "shell.input": ShellInputParamsSchema,
  "shell.resize": ShellResizeParamsSchema,
  "shell.kill": ShellKillParamsSchema,
};
