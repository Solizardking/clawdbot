# 🎵 VibeBot

**Your Solana Trading & Launch Companion**

VibeBot is a multi-interface Solana assistant that lets you trade tokens, launch new projects, mint NFTs, and chat with an AI agent – all from Telegram, your terminal, or a mobile app.

## ✨ Features

### 💰 Token Trading
- Swap tokens on PumpSwap, Meteora DBC, and TokenMill
- Real-time price quotes and price impact analysis
- Customizable slippage tolerance
- Multi-DEX routing for best prices

### 🚀 Token Launching
- Create tokens with bonding curves
- Automatic graduation to DEX
- Creator fees and staking rewards
- Market cap tracking

### 🎨 NFT Operations
- Deploy NFT collections using Metaplex Core
- Mint NFTs with rich metadata
- Royalty management
- Collection tracking

### 🤖 AI Agent
- Claude-powered assistant
- Code execution in E2B sandbox
- On-chain data queries
- Solana development help

## 📦 Package Structure

```
vibebot/
├── packages/
│   ├── core/          # Shared services and utilities
│   ├── telegram/      # Telegram bot (grammY)
│   ├── cli/           # Terminal interface
│   └── mobile/        # React Native app (Expo)
├── package.json
└── pnpm-workspace.yaml
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- pnpm 8+
- A Solana wallet (for transactions)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/vibebot.git
cd vibebot

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env
# Edit .env with your API keys
```

### Environment Variables

```env
# Solana
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
WALLET_PRIVATE_KEY=your_private_key_base58

# Telegram Bot
TELEGRAM_BOT_TOKEN=your_bot_token

# AI Agent
ANTHROPIC_API_KEY=your_anthropic_key
E2B_API_KEY=your_e2b_key
```

## 📱 Interfaces

### Telegram Bot

```bash
# Development
cd packages/telegram
pnpm dev

# Production
pnpm build
pnpm start
```

**Commands:**
- `/start` - Start the bot
- `/wallet` - Wallet options
- `/trade` - Trading menu
- `/launch` - Token launch wizard
- `/nft` - NFT operations
- `/ai` - AI assistant

### CLI (Terminal / Termius)

```bash
# Development
cd packages/cli
pnpm dev

# Install globally
pnpm build
npm link

# Run
vibebot interactive
vibebot wallet balance
vibebot trade buy BONK 1
vibebot ai ask "How do bonding curves work?"
```

### Mobile App

```bash
# Development
cd packages/mobile
pnpm start

# iOS
pnpm ios

# Android
pnpm android
```

## 🏗️ Architecture

### Core Package

The core package provides shared services used by all interfaces:

```typescript
import { VibeBot, VibeBotAgent, getConnection } from '@vibebot/core';

// Initialize VibeBot
const vibebot = new VibeBot({
  rpcUrl: process.env.SOLANA_RPC_URL,
});

// Use AI agent
const agent = new VibeBotAgent();
const response = await agent.chat(sessionId, "What's SOL price?");
```

### Session Management

VibeBot tracks user sessions across all platforms:

```typescript
interface UserSession {
  id: string;
  platform: 'telegram' | 'cli' | 'mobile';
  walletAddress?: string;
  settings: {
    slippage: number;
    notifications: boolean;
  };
}
```

### Trading Services

Integrated DEX services:

- **PumpSwap** - Simple token swaps
- **Meteora DBC** - Dynamic bonding curves
- **TokenMill** - Token market creation

## 🔒 Security

- Private keys are never logged or transmitted
- Transactions require explicit user confirmation
- AI sandbox is isolated from sensitive operations
- Session data is encrypted

## 📖 API Reference

### VibeBot Class

```typescript
class VibeBot {
  // Session management
  createSession(platform: string, userId: string): UserSession;
  getSession(sessionId: string): UserSession | undefined;

  // Wallet operations
  getBalance(address: string): Promise<number>;
  getTokenBalances(address: string): Promise<TokenBalance[]>;

  // Trading
  getSwapQuote(params: SwapParams): Promise<SwapQuote>;
  executeSwap(sessionId: string, params: SwapParams): Promise<TransactionResult>;

  // Token launch
  launchToken(sessionId: string, params: TokenLaunchParams): Promise<TokenLaunchResult>;

  // NFT operations
  deployCollection(sessionId: string, params: NFTCollectionParams): Promise<DeployResult>;
  mintNFT(sessionId: string, params: MintNFTParams): Promise<MintResult>;
}
```

### VibeBotAgent Class

```typescript
class VibeBotAgent {
  // Chat with the AI
  chat(sessionId: string, message: string): Promise<AgentResponse>;

  // History management
  clearHistory(sessionId: string): void;
  getHistory(sessionId: string): Message[];

  // Sandbox integration
  setSandboxExecutor(executor: SandboxExecutor): void;
}
```

## 🛠️ Development

### Building

```bash
# Build all packages
pnpm build

# Build specific package
pnpm --filter @vibebot/core build
```

### Testing

```bash
# Run all tests
pnpm test

# Run with coverage
pnpm test:coverage
```

### Linting

```bash
pnpm lint
pnpm lint:fix
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing`)
5. Open a Pull Request

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- [Solana](https://solana.com) - Blockchain platform
- [grammY](https://grammy.dev) - Telegram bot framework
- [Anthropic](https://anthropic.com) - Claude AI
- [E2B](https://e2b.dev) - Code sandbox
- [Metaplex](https://metaplex.com) - NFT standard

---

Built with ❤️ by 8bit
