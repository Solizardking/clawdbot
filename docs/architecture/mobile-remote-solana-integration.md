# Mobile Remote Code + Solana Integration

## Vision
Transform Clawdbot into a mobile-first development + trading platform that allows users to:
1. Control Claude Code sessions from their phone (like Remote Code)
2. Execute Solana trades, launch tokens, and manage wallets
3. Connect via Termius/SSH or native apps through Tailscale

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           USER'S MAC/SERVER                              │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │  Claude Code    │  │  tmux Sessions  │  │  Clawdbot Gateway       │  │
│  │  (Agent Loop)   │◄─┤  (Persistence)  │◄─┤  (WebSocket + HTTP)     │  │
│  └─────────────────┘  └─────────────────┘  └───────────┬─────────────┘  │
│                                                        │                 │
│  ┌─────────────────────────────────────────────────────┼───────────────┐│
│  │                    Tailscale Network                │               ││
│  └─────────────────────────────────────────────────────┼───────────────┘│
└────────────────────────────────────────────────────────┼────────────────┘
                                                         │
              ┌──────────────────────────────────────────┼──────────────────┐
              │                                          │                  │
              ▼                                          ▼                  ▼
   ┌───────────────────┐                    ┌───────────────────┐ ┌──────────────┐
   │  Termius (SSH)    │                    │  iOS App          │ │ Android App  │
   │  + tmux attach    │                    │  (Native Swift)   │ │ (Kotlin)     │
   └───────────────────┘                    └───────────────────┘ └──────────────┘
```

---

## Phase 1: SSH/tmux Session Layer

### 1.1 New Gateway Method: `session.shell`

Add shell session management to the gateway that works with tmux:

```typescript
// src/gateway/server-methods/shell-sessions.ts

interface ShellSessionParams {
  action: 'create' | 'attach' | 'detach' | 'list' | 'kill';
  sessionName?: string;
  command?: string;
}

interface ShellSession {
  name: string;
  created: number;
  attached: boolean;
  lastActivity: number;
  windowCount: number;
}
```

**Implementation:**
```typescript
export async function handleShellSession(params: ShellSessionParams): Promise<ShellSession[]> {
  switch (params.action) {
    case 'list':
      // tmux list-sessions -F '#{session_name}|#{session_created}|#{session_attached}|#{window_active}'
      return listTmuxSessions();

    case 'create':
      // tmux new-session -d -s <name> -n <window>
      await createTmuxSession(params.sessionName, params.command);
      return listTmuxSessions();

    case 'attach':
      // For WebSocket: stream PTY output
      // For SSH: tmux attach -t <name>
      return attachToSession(params.sessionName);

    case 'kill':
      // tmux kill-session -t <name>
      await killTmuxSession(params.sessionName);
      return listTmuxSessions();
  }
}
```

### 1.2 PTY WebSocket Streaming

For native app access (not just SSH), add PTY streaming:

```typescript
// src/gateway/server-pty.ts

import { spawn, IPty } from 'node-pty';

interface PTYSession {
  id: string;
  pty: IPty;
  tmuxSession: string;
  subscribers: Set<string>;
}

export class PTYManager {
  private sessions = new Map<string, PTYSession>();

  async createOrAttach(tmuxSessionName: string, connId: string): Promise<string> {
    // Check if tmux session exists
    const exists = await this.tmuxSessionExists(tmuxSessionName);

    if (!exists) {
      // Create new tmux session with clawdbot agent
      await this.createTmuxSession(tmuxSessionName, 'clawdbot agent');
    }

    // Spawn PTY attached to tmux
    const pty = spawn('tmux', ['attach', '-t', tmuxSessionName], {
      name: 'xterm-256color',
      cols: 120,
      rows: 40,
      cwd: process.cwd(),
      env: process.env,
    });

    const sessionId = `pty_${Date.now()}`;
    this.sessions.set(sessionId, {
      id: sessionId,
      pty,
      tmuxSession: tmuxSessionName,
      subscribers: new Set([connId]),
    });

    return sessionId;
  }

  write(sessionId: string, data: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.pty.write(data);
    }
  }

  resize(sessionId: string, cols: number, rows: number): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.pty.resize(cols, rows);
    }
  }
}
```

### 1.3 Gateway Protocol Extensions

```typescript
// src/gateway/protocol/schema/shell.ts

export const ShellSessionListParamsSchema = Type.Object({});

export const ShellSessionCreateParamsSchema = Type.Object({
  name: Type.String(),
  command: Type.Optional(Type.String()),
  cols: Type.Optional(Type.Number()),
  rows: Type.Optional(Type.Number()),
});

export const ShellSessionAttachParamsSchema = Type.Object({
  sessionId: Type.String(),
});

export const ShellSessionInputParamsSchema = Type.Object({
  sessionId: Type.String(),
  data: Type.String(), // Base64 encoded input
});

export const ShellSessionResizeParamsSchema = Type.Object({
  sessionId: Type.String(),
  cols: Type.Number(),
  rows: Type.Number(),
});
```

---

## Phase 2: Solana Integration into Main Apps

### 2.1 Shared Solana Core Package

Move vibebot core to a shared location accessible by all apps:

```
src/
├── solana/                      # NEW: Shared Solana functionality
│   ├── index.ts
│   ├── client.ts               # Connection, RPC
│   ├── wallet.ts               # Wallet management
│   ├── swap.ts                 # Trading operations
│   ├── launch.ts               # Token launches
│   ├── nft.ts                  # NFT operations
│   └── types.ts
```

### 2.2 Gateway Methods for Solana

```typescript
// src/gateway/server-methods/solana.ts

export const solanaMethodHandlers = {
  'solana.balance': async (params: { address: string }) => {
    const vibeBot = getVibeBot();
    return vibeBot.getWalletBalance(params.address);
  },

  'solana.quote': async (params: SwapParams) => {
    const vibeBot = getVibeBot();
    return vibeBot.getSwapQuote(params);
  },

  'solana.swap': async (params: SwapParams & { privateKey: string }) => {
    const vibeBot = getVibeBot();
    // Requires user confirmation via mobile app
    return vibeBot.executeSwap(params);
  },

  'solana.launch': async (params: TokenLaunchParams) => {
    const vibeBot = getVibeBot();
    return vibeBot.launchToken(params);
  },

  'solana.network': async () => {
    const vibeBot = getVibeBot();
    return vibeBot.getNetworkStatus();
  },
};
```

### 2.3 iOS App: Solana Tab

```swift
// apps/ios/Sources/Solana/SolanaTabView.swift

import SwiftUI
import ClawdbotKit

struct SolanaTabView: View {
    @Environment(NodeAppModel.self) private var appModel
    @State private var walletAddress: String?
    @State private var balance: Double = 0
    @State private var tokens: [TokenBalance] = []

    var body: some View {
        NavigationStack {
            List {
                Section("Wallet") {
                    if let address = walletAddress {
                        WalletBalanceCard(address: address, balance: balance)
                    } else {
                        ConnectWalletButton()
                    }
                }

                Section("Quick Actions") {
                    NavigationLink("Trade", destination: TradeView())
                    NavigationLink("Launch Token", destination: LaunchTokenView())
                    NavigationLink("NFTs", destination: NFTView())
                }

                Section("Tokens") {
                    ForEach(tokens) { token in
                        TokenRow(token: token)
                    }
                }
            }
            .navigationTitle("Solana")
            .task {
                await fetchBalance()
            }
        }
    }

    private func fetchBalance() async {
        guard let gateway = appModel.gatewaySession else { return }

        do {
            let params = ["address": walletAddress ?? ""]
            let result = try await gateway.request(
                method: "solana.balance",
                paramsJSON: JSONEncoder().encode(params),
                timeoutSeconds: 15
            )
            // Parse and update balance
        } catch {
            print("Failed to fetch balance: \(error)")
        }
    }
}
```

### 2.4 iOS App: Terminal Tab (PTY)

```swift
// apps/ios/Sources/Terminal/TerminalTabView.swift

import SwiftUI
import ClawdbotKit

struct TerminalTabView: View {
    @Environment(NodeAppModel.self) private var appModel
    @State private var sessions: [ShellSession] = []
    @State private var activeSessionId: String?
    @State private var terminalOutput: String = ""

    var body: some View {
        NavigationStack {
            if let sessionId = activeSessionId {
                TerminalView(sessionId: sessionId)
            } else {
                SessionListView(
                    sessions: sessions,
                    onSelect: { session in
                        Task { await attachToSession(session.name) }
                    },
                    onCreate: {
                        Task { await createSession() }
                    }
                )
            }
        }
        .navigationTitle("Terminal")
        .task {
            await loadSessions()
        }
    }

    private func createSession() async {
        guard let gateway = appModel.gatewaySession else { return }

        do {
            let params = ShellSessionCreateParams(
                name: "claude-\(Date().timeIntervalSince1970)",
                command: "clawdbot agent"
            )
            let result = try await gateway.request(
                method: "shell.create",
                paramsJSON: JSONEncoder().encode(params),
                timeoutSeconds: 10
            )
            await attachToSession(params.name)
        } catch {
            print("Failed to create session: \(error)")
        }
    }
}

struct TerminalView: View {
    let sessionId: String
    @State private var inputText: String = ""
    @State private var outputLines: [String] = []
    @Environment(NodeAppModel.self) private var appModel

    var body: some View {
        VStack(spacing: 0) {
            // Terminal output area
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 0) {
                        ForEach(outputLines.indices, id: \.self) { index in
                            Text(outputLines[index])
                                .font(.system(.body, design: .monospaced))
                                .textSelection(.enabled)
                                .id(index)
                        }
                    }
                    .padding()
                }
                .onChange(of: outputLines.count) { _, _ in
                    proxy.scrollTo(outputLines.count - 1, anchor: .bottom)
                }
            }
            .background(Color.black)

            // Input area
            HStack {
                TextField("Type command...", text: $inputText)
                    .font(.system(.body, design: .monospaced))
                    .textFieldStyle(.plain)
                    .onSubmit {
                        sendInput()
                    }

                Button("Send") {
                    sendInput()
                }
            }
            .padding()
            .background(Color(.systemGray6))
        }
        .task {
            await subscribeToOutput()
        }
    }

    private func sendInput() {
        guard !inputText.isEmpty else { return }
        Task {
            await send(inputText + "\n")
            inputText = ""
        }
    }

    private func send(_ data: String) async {
        guard let gateway = appModel.gatewaySession else { return }
        let params = ShellSessionInputParams(sessionId: sessionId, data: data)
        _ = try? await gateway.request(
            method: "shell.input",
            paramsJSON: JSONEncoder().encode(params),
            timeoutSeconds: 5
        )
    }

    private func subscribeToOutput() async {
        guard let gateway = appModel.gatewaySession else { return }

        // Subscribe to shell output events
        for await event in gateway.subscribeServerEvents() {
            if event.event == "shell.output",
               let payload = event.payload as? ShellOutputPayload,
               payload.sessionId == sessionId {
                await MainActor.run {
                    outputLines.append(payload.data)
                }
            }
        }
    }
}
```

---

## Phase 3: Termius/SSH Compatibility

### 3.1 SSH Server Setup Script

```bash
#!/bin/bash
# scripts/setup-mobile-ssh.sh

# Enable SSH on macOS
sudo systemsetup -setremotelogin on

# Install tmux if not present
if ! command -v tmux &> /dev/null; then
    brew install tmux
fi

# Configure tmux for mobile use
cat >> ~/.tmux.conf << 'EOF'
# Clawdbot mobile optimizations
set -g mouse on
set -g history-limit 50000
set -g status-interval 5
set -g status-right '#{?client_prefix,#[bg=red]PREFIX,} %H:%M'

# Better scrolling
set -g terminal-overrides 'xterm*:smcup@:rmcup@'

# Quick window switching (no prefix needed)
bind -n M-1 select-window -t 1
bind -n M-2 select-window -t 2
bind -n M-3 select-window -t 3
EOF

# Create clawdbot tmux session helper
cat > ~/.local/bin/clawdbot-tmux << 'EOF'
#!/bin/bash
SESSION_NAME="${1:-clawdbot}"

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
EOF
chmod +x ~/.local/bin/clawdbot-tmux

echo "SSH setup complete!"
echo "From Termius, connect and run: clawdbot-tmux"
```

### 3.2 Tailscale Integration

The gateway already supports Tailscale serve/funnel. Enhance with better discovery:

```typescript
// src/gateway/server-tailscale-enhanced.ts

export async function setupTailscaleForMobile(params: {
  port: number;
  enableSSH: boolean;
  enableGateway: boolean;
}) {
  const hostname = await getTailnetHostname();

  if (params.enableSSH) {
    // Enable Tailscale SSH (no need for local SSH config)
    await exec('tailscale', ['set', '--ssh']);
  }

  if (params.enableGateway) {
    // Expose gateway via Tailscale serve
    await enableTailscaleServe(params.port);
  }

  return {
    sshHost: `${hostname}`,
    gatewayWs: `wss://${hostname}`,
    gatewayHttp: `https://${hostname}`,
  };
}
```

### 3.3 CLI Command: `clawdbot mobile setup`

```typescript
// src/commands/mobile-setup.ts

import { Command } from 'commander';

export function mobileSetupCommand(program: Command) {
  program
    .command('mobile')
    .description('Configure Clawdbot for mobile access')
    .command('setup')
    .option('--ssh', 'Enable SSH access via Tailscale')
    .option('--gateway', 'Enable gateway via Tailscale serve')
    .option('--tmux', 'Configure tmux for mobile use')
    .action(async (opts) => {
      console.log('Setting up Clawdbot for mobile access...');

      if (opts.tmux) {
        await configureTmux();
      }

      if (opts.ssh || opts.gateway) {
        const result = await setupTailscaleForMobile({
          port: 18789,
          enableSSH: opts.ssh,
          enableGateway: opts.gateway,
        });

        console.log('\nMobile access configured:');
        if (opts.ssh) {
          console.log(`  SSH: ssh ${result.sshHost}`);
          console.log(`  Then run: clawdbot-tmux`);
        }
        if (opts.gateway) {
          console.log(`  Gateway: ${result.gatewayWs}`);
        }
      }

      console.log('\nNext steps:');
      console.log('  1. Install Tailscale on your phone');
      console.log('  2. Install Clawdbot iOS/Android app or Termius');
      console.log('  3. Connect to your Mac via Tailscale');
    });
}
```

---

## Phase 4: Mobile App Integration Points

### 4.1 App Tab Structure

**iOS/Android Main Tabs:**
1. **Chat** - Claude Code conversations (existing)
2. **Terminal** - PTY/tmux sessions (new)
3. **Solana** - Trading & wallet (new, from vibebot)
4. **Settings** - Gateway, wallet config (enhanced)

### 4.2 Deep Linking

```swift
// apps/ios/Sources/App/DeepLinkHandler.swift

enum ClawdbotDeepLink {
    case chat(sessionKey: String?)
    case terminal(sessionName: String?)
    case solana(action: SolanaAction?)

    enum SolanaAction {
        case trade(mint: String)
        case balance
        case launch
    }
}

func handleDeepLink(_ url: URL) {
    // clawdbot://chat?session=abc123
    // clawdbot://terminal?session=claude
    // clawdbot://solana/trade?mint=...
}
```

### 4.3 Notification Integration

```swift
// When Claude Code completes a task, notify mobile
struct TaskCompletionNotification {
    let sessionKey: String
    let summary: String
    let prUrl: String?
    let previewUrl: String?
}
```

---

## Phase 5: Solana App Kit Integration

For your custom Solana mobile app using Solana App Kit:

### 5.1 Shared Protocol Types

```typescript
// packages/shared/protocol/solana-messages.ts

export interface SolanaGatewayMessage {
  type: 'solana.request' | 'solana.response' | 'solana.event';
  id: string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code: number; message: string };
}

export interface WalletConnectRequest {
  type: 'solana.request';
  method: 'wallet.connect';
  params: {
    publicKey?: string;
    cluster: 'mainnet' | 'devnet';
  };
}

export interface SignTransactionRequest {
  type: 'solana.request';
  method: 'wallet.signTransaction';
  params: {
    transaction: string; // Base64 encoded
  };
}
```

### 5.2 Gateway Bridge for Solana App Kit

```typescript
// src/gateway/solana-appkit-bridge.ts

export class SolanaAppKitBridge {
  constructor(private gateway: GatewayServer) {
    // Register Solana-specific WebSocket handlers
    gateway.registerMethod('solana.wallet.connect', this.handleConnect.bind(this));
    gateway.registerMethod('solana.wallet.sign', this.handleSign.bind(this));
    gateway.registerMethod('solana.tx.send', this.handleSendTx.bind(this));
  }

  private async handleConnect(params: WalletConnectParams, ctx: RequestContext) {
    // Store wallet address for this connection
    const nodeId = ctx.nodeId;
    await this.setWalletAddress(nodeId, params.publicKey);

    return {
      connected: true,
      publicKey: params.publicKey,
    };
  }

  private async handleSign(params: SignParams, ctx: RequestContext) {
    // Forward sign request to mobile app
    // Mobile app has the private key, gateway just routes
    const mobileNode = this.findMobileNodeForUser(ctx.userId);
    if (!mobileNode) {
      throw new Error('No mobile wallet connected');
    }

    return this.gateway.invokeNode(mobileNode.nodeId, 'wallet.sign', params);
  }
}
```

---

## Implementation Priority

### Week 1: Foundation
- [ ] Add `node-pty` dependency
- [ ] Implement `PTYManager` class
- [ ] Add shell session gateway methods
- [ ] Basic tmux integration

### Week 2: iOS Terminal
- [ ] Create `TerminalTabView`
- [ ] Implement PTY output streaming
- [ ] Add session management UI
- [ ] Test with Claude Code agent

### Week 3: Solana Gateway
- [ ] Move vibebot core to `src/solana/`
- [ ] Add Solana gateway methods
- [ ] Implement wallet connection flow
- [ ] Add trading confirmation flow

### Week 4: iOS Solana Tab
- [ ] Create `SolanaTabView`
- [ ] Implement wallet UI
- [ ] Add trading interface
- [ ] Integrate with gateway methods

### Week 5: Termius/SSH
- [ ] Create setup script
- [ ] Add `clawdbot mobile setup` command
- [ ] Document Termius configuration
- [ ] Test end-to-end SSH flow

### Week 6: Polish
- [ ] Deep linking
- [ ] Push notifications
- [ ] Error handling
- [ ] Documentation

---

## Config Schema Additions

```yaml
# ~/.clawdbot/config.yaml

# New mobile section
mobile:
  enabled: true
  ssh:
    enabled: true
    tailscale: true  # Use Tailscale SSH instead of local
  terminal:
    defaultSession: "clawdbot"
    autoCreate: true
    tmuxConfig: "~/.tmux.conf"

# New solana section
solana:
  enabled: true
  network: "mainnet"  # or "devnet"
  rpcUrl: "${RPC_URL}"
  defaultSlippage: 0.5
  commission:
    wallet: "${COMMISSION_WALLET}"
    percentage: 0.005
```

---

## Security Considerations

1. **Private keys never touch the gateway** - Signing happens on mobile device
2. **Transaction confirmation required** - All trades need explicit approval
3. **Tailscale for network security** - No port exposure to public internet
4. **Token-based gateway auth** - Existing auth flow extended
5. **PTY session isolation** - Each user gets their own tmux session

---

## Dependencies to Add

```json
{
  "dependencies": {
    "node-pty": "^1.0.0",
    "@solana/web3.js": "^1.95.0",
    "@solana/spl-token": "^0.4.0"
  }
}
```

For iOS:
```swift
// Package.swift
dependencies: [
    .package(url: "https://github.com/nicklockwood/SwiftFormat", from: "0.54.0"),
    // Existing deps...
]
```
