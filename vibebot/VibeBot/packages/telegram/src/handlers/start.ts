/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Start Handler                                                        ║
 * ║  Handles /start command and initial user setup                                ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext } from '../types.js';
import { getMainMenuKeyboard } from '../keyboards/main.js';
import { shortenAddress } from '@vibebot/core';

const composer = new Composer<VibeBotContext>();

// ═══════════════════════════════════════════════════════════════════════════════
// Welcome Messages
// ═══════════════════════════════════════════════════════════════════════════════

const WELCOME_CONNECTED = (address: string) => `
🎵 *Welcome back to VibeBot!*

Your wallet: \`${shortenAddress(address)}\`

What would you like to do today?

💰 Check balance or trade tokens
🚀 Launch a new token
🎨 Create or mint NFTs
🤖 Chat with our AI assistant
`;

const WELCOME_NEW = `
🎵 *Welcome to VibeBot!*

The ultimate Solana trading & launch companion.

*What I can do:*
• 💰 Trade tokens across PumpSwap, Meteora & more
• 🚀 Launch new tokens with bonding curves
• 🎨 Deploy NFT collections & mint NFTs
• 🤖 AI assistant for code & blockchain queries

*Get started by connecting your wallet!*
`;

const ABOUT_MESSAGE = `
*About VibeBot*

VibeBot is your all-in-one Solana companion for:

*Trading* 📊
• Swap tokens on PumpSwap, Meteora DBC, TokenMill
• Get real-time quotes and price impact analysis
• Track your trading history and P&L

*Token Launching* 🚀
• Create tokens with custom bonding curves
• Set creator fees and staking rewards
• Monitor graduation progress

*NFTs* 🎨
• Deploy collections using Metaplex Core
• Mint NFTs with rich metadata
• Manage royalties and creators

*AI Assistant* 🤖
• Execute Python & JavaScript in sandbox
• Analyze on-chain data
• Get help with Solana development

Built with ❤️ by 8bit
`;

// ═══════════════════════════════════════════════════════════════════════════════
// Command Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('start', async (ctx) => {
  const session = ctx.session;

  // Update last activity
  session.lastActivity = Date.now();

  // Check if wallet is connected
  if (session.isWalletConnected && session.walletAddress) {
    await ctx.reply(WELCOME_CONNECTED(session.walletAddress), {
      parse_mode: 'Markdown',
      reply_markup: getMainMenuKeyboard(true),
    });
  } else {
    // New user or disconnected wallet
    if (!session.joinedAt) {
      session.joinedAt = Date.now();
    }

    await ctx.reply(WELCOME_NEW, {
      parse_mode: 'Markdown',
      reply_markup: getMainMenuKeyboard(false),
    });
  }
});

composer.command('menu', async (ctx) => {
  await ctx.reply('*Main Menu*', {
    parse_mode: 'Markdown',
    reply_markup: getMainMenuKeyboard(ctx.session.isWalletConnected),
  });
});

composer.command('about', async (ctx) => {
  await ctx.reply(ABOUT_MESSAGE, {
    parse_mode: 'Markdown',
    reply_markup: getMainMenuKeyboard(ctx.session.isWalletConnected),
  });
});

composer.command('help', async (ctx) => {
  const helpMessage = `
*VibeBot Commands*

*General*
/start - Start or restart the bot
/menu - Show main menu
/help - Show this help message
/about - Learn about VibeBot

*Wallet*
/wallet - Wallet options
/balance - Check your balance

*Trading*
/trade - Open trading menu
/buy <token> <amount> - Quick buy
/sell <token> <amount> - Quick sell
/quote <token> - Get price quote

*Launch*
/launch - Token launch wizard
/mytokens - Your launched tokens

*NFT*
/nft - NFT menu
/collections - Your collections

*AI*
/ai - Toggle AI assistant
/ask <question> - Ask the AI

*Settings*
/settings - Bot settings
/slippage <value> - Set slippage %
`;

  await ctx.reply(helpMessage, {
    parse_mode: 'Markdown',
    reply_markup: getMainMenuKeyboard(ctx.session.isWalletConnected),
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Callback Handlers for Main Menu
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('menu:main', async (ctx) => {
  await ctx.editMessageText('*Main Menu*', {
    parse_mode: 'Markdown',
    reply_markup: getMainMenuKeyboard(ctx.session.isWalletConnected),
  });
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('menu:help', async (ctx) => {
  await ctx.answerCallbackQuery('Opening help...');
  await ctx.reply('Use /help to see all commands');
});

composer.callbackQuery('menu:about', async (ctx) => {
  await ctx.editMessageText(ABOUT_MESSAGE, {
    parse_mode: 'Markdown',
    reply_markup: getMainMenuKeyboard(ctx.session.isWalletConnected),
  });
  await ctx.answerCallbackQuery();
});

export default composer;
