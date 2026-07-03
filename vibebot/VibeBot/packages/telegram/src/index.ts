/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Telegram Bot                                                         ║
 * ║  Main entry point for the Telegram interface                                  ║
 * ║                                                                               ║
 * ║  🎵 Your Solana Trading & Launch Companion                                    ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Bot, session, GrammyError, HttpError } from 'grammy';
import { conversations, createConversation } from '@grammyjs/conversations';
import { hydrate } from '@grammyjs/hydrate';
import { run, sequentialize } from '@grammyjs/runner';
import type { VibeBotContext, SessionData } from './types.js';
import { createDefaultSession } from './types.js';
import {
  startHandler,
  walletHandler,
  tradeHandler,
  launchHandler,
  nftHandler,
  settingsHandler,
  aiHandler,
} from './handlers/index.js';

// ═══════════════════════════════════════════════════════════════════════════════
// Environment Configuration
// ═══════════════════════════════════════════════════════════════════════════════

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBHOOK_URL = process.env.WEBHOOK_URL;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

if (!BOT_TOKEN) {
  throw new Error('TELEGRAM_BOT_TOKEN environment variable is required');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Bot Initialization
// ═══════════════════════════════════════════════════════════════════════════════

const bot = new Bot<VibeBotContext>(BOT_TOKEN);

// Session storage (in-memory for development, use Redis/DB for production)
function getSessionKey(ctx: VibeBotContext): string | undefined {
  return ctx.from?.id.toString();
}

// ═══════════════════════════════════════════════════════════════════════════════
// Middleware Setup
// ═══════════════════════════════════════════════════════════════════════════════

// Sequentialize updates from the same user
bot.use(sequentialize(getSessionKey));

// Session middleware
bot.use(
  session({
    initial: createDefaultSession,
    getSessionKey,
  })
);

// Hydrate context for easier message editing
bot.use(hydrate());

// Conversations middleware (for multi-step flows)
bot.use(conversations());

// ═══════════════════════════════════════════════════════════════════════════════
// Register Handlers
// ═══════════════════════════════════════════════════════════════════════════════

// Core navigation and start
bot.use(startHandler);

// Wallet management
bot.use(walletHandler);

// Trading operations
bot.use(tradeHandler);

// Token launching
bot.use(launchHandler);

// NFT operations
bot.use(nftHandler);

// Settings and preferences
bot.use(settingsHandler);

// AI assistant (should be last to catch unhandled messages)
bot.use(aiHandler);

// ═══════════════════════════════════════════════════════════════════════════════
// Error Handling
// ═══════════════════════════════════════════════════════════════════════════════

bot.catch((err) => {
  const ctx = err.ctx;
  console.error(`Error while handling update ${ctx.update.update_id}:`);

  const e = err.error;

  if (e instanceof GrammyError) {
    console.error('Error in request:', e.description);
  } else if (e instanceof HttpError) {
    console.error('Could not contact Telegram:', e);
  } else {
    console.error('Unknown error:', e);
  }

  // Try to notify user of error
  ctx.reply('❌ An error occurred. Please try again.').catch(console.error);
});

// ═══════════════════════════════════════════════════════════════════════════════
// Bot Startup
// ═══════════════════════════════════════════════════════════════════════════════

async function start() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  🎵 VibeBot Telegram Bot Starting...                         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');

  // Set bot commands
  await bot.api.setMyCommands([
    { command: 'start', description: 'Start or restart the bot' },
    { command: 'menu', description: 'Show main menu' },
    { command: 'wallet', description: 'Wallet options' },
    { command: 'balance', description: 'Check your balance' },
    { command: 'trade', description: 'Open trading menu' },
    { command: 'launch', description: 'Token launch wizard' },
    { command: 'nft', description: 'NFT menu' },
    { command: 'ai', description: 'Toggle AI assistant' },
    { command: 'settings', description: 'Bot settings' },
    { command: 'help', description: 'Show help message' },
    { command: 'about', description: 'About VibeBot' },
  ]);

  if (WEBHOOK_URL) {
    // Webhook mode (for production)
    console.log(`📡 Setting up webhook: ${WEBHOOK_URL}`);
    await bot.api.setWebhook(WEBHOOK_URL, {
      secret_token: WEBHOOK_SECRET,
    });
    console.log('✅ Webhook set successfully');
  } else {
    // Long polling mode (for development)
    console.log('🔄 Starting in long polling mode...');

    // Use runner for better performance
    const runner = run(bot);

    // Graceful shutdown
    const stopRunner = () => {
      console.log('\n🛑 Shutting down VibeBot...');
      runner.stop();
      process.exit(0);
    };

    process.on('SIGINT', stopRunner);
    process.on('SIGTERM', stopRunner);

    console.log('✅ VibeBot is running!');
    console.log('💡 Send /start to begin');
  }
}

// Export for webhook usage
export { bot };

// Start if running directly
start().catch((error) => {
  console.error('Failed to start bot:', error);
  process.exit(1);
});
