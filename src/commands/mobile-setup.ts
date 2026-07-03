/**
 * Mobile Setup Command
 *
 * Configures Clawdbot for mobile access via:
 * - Tailscale (gateway + SSH)
 * - tmux (session persistence)
 * - iOS/Android app connectivity
 *
 * Usage:
 *   clawdbot mobile setup --ssh --gateway --tmux
 *   clawdbot mobile status
 *   clawdbot mobile connect
 */

import { exec as execCallback } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Command } from "commander";
import type { CliDeps } from "../cli/deps.js";
import { createSubsystemLogger } from "../logging/subsystem.js";

const exec = promisify(execCallback);
const log = createSubsystemLogger("cli/mobile-setup");

interface MobileSetupOptions {
  ssh?: boolean;
  gateway?: boolean;
  tmux?: boolean;
  all?: boolean;
}

interface MobileStatusInfo {
  tailscale: {
    installed: boolean;
    running: boolean;
    hostname?: string;
    ipv4?: string;
    sshEnabled?: boolean;
  };
  tmux: {
    installed: boolean;
    sessions: string[];
  };
  gateway: {
    running: boolean;
    port?: number;
    serveEnabled?: boolean;
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Tailscale Helpers
// ═══════════════════════════════════════════════════════════════════════════════

async function checkTailscale(): Promise<MobileStatusInfo["tailscale"]> {
  const result: MobileStatusInfo["tailscale"] = {
    installed: false,
    running: false,
  };

  try {
    await exec("which tailscale");
    result.installed = true;
  } catch {
    return result;
  }

  try {
    const { stdout } = await exec("tailscale status --json");
    const status = JSON.parse(stdout);
    result.running = status.BackendState === "Running";

    if (result.running && status.Self) {
      result.hostname = status.Self.DNSName?.replace(/\.$/, "");
      result.ipv4 = status.Self.TailscaleIPs?.find((ip: string) => ip.includes("."));
    }
  } catch {
    // Not running or error
  }

  try {
    const { stdout } = await exec("tailscale debug prefs");
    result.sshEnabled = stdout.includes('"RunSSH":true');
  } catch {
    // Can't determine SSH status
  }

  return result;
}

async function enableTailscaleSSH(): Promise<void> {
  await exec("tailscale set --ssh");
}

// ═══════════════════════════════════════════════════════════════════════════════
// tmux Helpers
// ═══════════════════════════════════════════════════════════════════════════════

async function checkTmux(): Promise<MobileStatusInfo["tmux"]> {
  const result: MobileStatusInfo["tmux"] = {
    installed: false,
    sessions: [],
  };

  try {
    await exec("which tmux");
    result.installed = true;
  } catch {
    return result;
  }

  try {
    const { stdout } = await exec("tmux list-sessions -F '#{session_name}'");
    result.sessions = stdout.trim().split("\n").filter(Boolean);
  } catch {
    // No sessions
  }

  return result;
}

function getTmuxConfigPath(): string {
  return join(homedir(), ".tmux.conf");
}

function configureTmux(): void {
  const configPath = getTmuxConfigPath();
  let existingConfig = "";

  if (existsSync(configPath)) {
    existingConfig = readFileSync(configPath, "utf-8");
  }

  // Check if already configured
  if (existingConfig.includes("# Clawdbot mobile optimizations")) {
    return;
  }

  const mobileConfig = `
# Clawdbot mobile optimizations
set -g mouse on
set -g history-limit 50000
set -g status-interval 5
set -g status-right '#{?client_prefix,#[bg=red]PREFIX,} %H:%M'

# Better scrolling on mobile
set -g terminal-overrides 'xterm*:smcup@:rmcup@'

# Quick window switching
bind -n M-1 select-window -t 1
bind -n M-2 select-window -t 2
bind -n M-3 select-window -t 3

# Larger scrollback
set -g history-limit 50000
`;

  writeFileSync(configPath, existingConfig + mobileConfig);
}

function createTmuxHelper(): void {
  const localBin = join(homedir(), ".local", "bin");

  if (!existsSync(localBin)) {
    mkdirSync(localBin, { recursive: true });
  }

  const helperPath = join(localBin, "clawdbot-tmux");
  const helper = `#!/bin/bash
# Clawdbot tmux session helper
# Creates or attaches to a clawdbot tmux session

SESSION_NAME="\${1:-clawdbot}"

# Check if session exists
if tmux has-session -t "$SESSION_NAME" 2>/dev/null; then
    tmux attach -t "$SESSION_NAME"
else
    # Create new session with clawdbot agent
    tmux new-session -d -s "$SESSION_NAME" -n agent 'clawdbot agent'
    tmux new-window -t "$SESSION_NAME" -n shell
    tmux select-window -t "$SESSION_NAME":agent
    tmux attach -t "$SESSION_NAME"
fi
`;

  writeFileSync(helperPath, helper);
  exec(`chmod +x "${helperPath}"`).catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════════
// Gateway Helpers
// ═══════════════════════════════════════════════════════════════════════════════

async function checkGateway(): Promise<MobileStatusInfo["gateway"]> {
  const result: MobileStatusInfo["gateway"] = {
    running: false,
  };

  try {
    // Check if gateway is running by trying to connect
    const { stdout } = await exec("lsof -i :18789 -P -n | grep LISTEN || true");
    result.running = stdout.includes("LISTEN");
    if (result.running) {
      result.port = 18789;
    }
  } catch {
    // Not running
  }

  try {
    const { stdout } = await exec("tailscale serve status 2>/dev/null || true");
    result.serveEnabled = stdout.includes("18789") || stdout.includes("clawdbot");
  } catch {
    // Can't determine serve status
  }

  return result;
}

async function enableGatewayServe(port: number): Promise<void> {
  // Enable Tailscale serve for the gateway
  await exec(`tailscale serve --bg localhost:${port}`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Command Implementation
// ═══════════════════════════════════════════════════════════════════════════════

async function handleSetup(opts: MobileSetupOptions, deps: CliDeps): Promise<void> {
  void deps;
  const enableAll = opts.all || (!opts.ssh && !opts.gateway && !opts.tmux);

  log.info("Setting up Clawdbot for mobile access...\n");

  // Check prerequisites
  const tailscale = await checkTailscale();
  const tmux = await checkTmux();

  // Tailscale check
  if (!tailscale.installed) {
    log.warn("Tailscale not installed. Install from https://tailscale.com/download");
    log.warn("Then run: tailscale login\n");
  } else if (!tailscale.running) {
    log.warn("Tailscale not running. Start it with: tailscale up\n");
  }

  // tmux setup
  if (enableAll || opts.tmux) {
    if (!tmux.installed) {
      log.warn("tmux not installed. Install with: brew install tmux\n");
    } else {
      log.info("Configuring tmux for mobile use...");
      configureTmux();
      createTmuxHelper();
      log.info("tmux configured. Helper script: ~/.local/bin/clawdbot-tmux\n");
    }
  }

  // SSH setup
  if ((enableAll || opts.ssh) && tailscale.installed && tailscale.running) {
    log.info("Enabling Tailscale SSH...");
    try {
      await enableTailscaleSSH();
      log.info("Tailscale SSH enabled\n");
    } catch (err) {
      log.error(`Failed to enable SSH: ${err instanceof Error ? err.message : String(err)}\n`);
    }
  }

  // Gateway setup
  if ((enableAll || opts.gateway) && tailscale.installed && tailscale.running) {
    const gateway = await checkGateway();
    if (gateway.running) {
      log.info("Enabling Tailscale serve for gateway...");
      try {
        await enableGatewayServe(gateway.port || 18789);
        log.info("Gateway exposed via Tailscale serve\n");
      } catch (err) {
        log.error(`Failed to enable serve: ${err instanceof Error ? err.message : String(err)}\n`);
      }
    } else {
      log.warn("Gateway not running. Start it with: clawdbot gateway run\n");
    }
  }

  // Print summary
  log.info("─".repeat(50));
  log.info("Mobile Access Summary:\n");

  if (tailscale.hostname) {
    if (tailscale.sshEnabled) {
      log.info(`  SSH: ssh ${tailscale.hostname}`);
      log.info(`       Then run: clawdbot-tmux`);
    }
    log.info(`  Gateway: wss://${tailscale.hostname}`);
  }

  log.info("\nNext steps:");
  log.info("  1. Install Tailscale on your phone");
  log.info("  2. Connect to the same tailnet");
  log.info("  3. Use Clawdbot iOS/Android app or Termius");
  log.info("");
}

async function handleStatus(deps: CliDeps): Promise<void> {
  void deps;

  log.info("Checking mobile access status...\n");

  const [tailscale, tmux, gateway] = await Promise.all([
    checkTailscale(),
    checkTmux(),
    checkGateway(),
  ]);

  // Tailscale
  log.info("Tailscale:");
  if (!tailscale.installed) {
    log.warn("  Not installed");
  } else if (!tailscale.running) {
    log.warn("  Installed but not running");
  } else {
    log.info(`  Running: ${tailscale.hostname || tailscale.ipv4}`);
    log.info(`  SSH: ${tailscale.sshEnabled ? "enabled" : "disabled"}`);
  }

  // tmux
  log.info("\ntmux:");
  if (!tmux.installed) {
    log.warn("  Not installed");
  } else {
    log.info("  Installed");
    if (tmux.sessions.length > 0) {
      log.info(`  Sessions: ${tmux.sessions.join(", ")}`);
    } else {
      log.info("  No active sessions");
    }
  }

  // Gateway
  log.info("\nGateway:");
  if (!gateway.running) {
    log.warn("  Not running");
  } else {
    log.info(`  Running on port ${gateway.port}`);
    log.info(`  Tailscale serve: ${gateway.serveEnabled ? "enabled" : "disabled"}`);
  }

  log.info("");
}

async function handleConnect(deps: CliDeps): Promise<void> {
  void deps;

  const tailscale = await checkTailscale();

  if (!tailscale.running || !tailscale.hostname) {
    log.error("Tailscale not running. Start with: tailscale up");
    return;
  }

  log.info("Connection details for mobile:\n");
  log.info(`  Tailscale hostname: ${tailscale.hostname}`);
  log.info(`  Tailscale IP: ${tailscale.ipv4 || "unknown"}`);

  if (tailscale.sshEnabled) {
    log.info(`\n  SSH command: ssh ${tailscale.hostname}`);
    log.info("  Then run: clawdbot-tmux");
  }

  log.info(`\n  Gateway WebSocket: wss://${tailscale.hostname}`);
  log.info(`  Gateway HTTP: https://${tailscale.hostname}`);
  log.info("");
}

// ═══════════════════════════════════════════════════════════════════════════════
// Command Registration
// ═══════════════════════════════════════════════════════════════════════════════

export function registerMobileCommand(program: Command, deps: CliDeps): void {
  const mobile = program
    .command("mobile")
    .description("Configure and manage mobile access to Clawdbot");

  mobile
    .command("setup")
    .description("Configure Clawdbot for mobile access")
    .option("--ssh", "Enable SSH access via Tailscale")
    .option("--gateway", "Enable gateway via Tailscale serve")
    .option("--tmux", "Configure tmux for mobile use")
    .option("--all", "Enable all mobile features")
    .action(async (opts: MobileSetupOptions) => {
      await handleSetup(opts, deps);
    });

  mobile
    .command("status")
    .description("Check mobile access status")
    .action(async () => {
      await handleStatus(deps);
    });

  mobile
    .command("connect")
    .description("Show connection details for mobile devices")
    .action(async () => {
      await handleConnect(deps);
    });
}
