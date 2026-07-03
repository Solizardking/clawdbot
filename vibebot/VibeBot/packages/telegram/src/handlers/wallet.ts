/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Wallet Handler                                                       ║
 * ║  Handles wallet connection, balance, and transactions                         ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext } from '../types.js';
import { getWalletKeyboard, getMainMenuKeyboard, getBackKeyboard } from '../keyboards/main.js';
import { getVibeBot, shortenAddress, formatNumber, isValidPublicKey } from '@vibebot/core';

const composer = new Composer<VibeBotContext>();
const vibeBot = getVibeBot();

// ═══════════════════════════════════════════════════════════════════════════════
// Command Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('wallet', async (ctx) => {
  const session = ctx.session;

  if (session.isWalletConnected && session.walletAddress) {
    const message = `
💰 *Your Wallet*

Address: \`${session.walletAddress}\`
Short: \`${shortenAddress(session.walletAddress)}\`

What would you like to do?
`;
    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: getWalletKeyboard(true),
    });
  } else {
    await ctx.reply('*Wallet*\n\nConnect your wallet to get started!', {
      parse_mode: 'Markdown',
      reply_markup: getWalletKeyboard(false),
    });
  }
});

composer.command('balance', async (ctx) => {
  const session = ctx.session;

  if (!session.isWalletConnected || !session.walletAddress) {
    await ctx.reply('Please connect your wallet first using /wallet');
    return;
  }

  await ctx.reply('🔄 Fetching your balance...');

  try {
    const balance = await vibeBot.getWalletBalance(session.walletAddress);

    let message = `
💰 *Wallet Balance*

*SOL:* ${formatNumber(balance.sol, 4)} SOL
`;

    if (balance.tokens.length > 0) {
      message += '\n*Tokens:*\n';
      for (const token of balance.tokens.slice(0, 10)) {
        const amount = token.balance / Math.pow(10, token.decimals);
        message += `• ${token.symbol || shortenAddress(token.mint)}: ${formatNumber(amount)}\n`;
      }
      if (balance.tokens.length > 10) {
        message += `_...and ${balance.tokens.length - 10} more_\n`;
      }
    }

    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: getWalletKeyboard(true),
    });
  } catch (error) {
    console.error('[Wallet] Balance error:', error);
    await ctx.reply('Failed to fetch balance. Please try again later.');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// Callback Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('menu:wallet', async (ctx) => {
  const session = ctx.session;

  if (session.isWalletConnected && session.walletAddress) {
    await ctx.editMessageText(
      `💰 *Your Wallet*\n\nAddress: \`${shortenAddress(session.walletAddress)}\``,
      {
        parse_mode: 'Markdown',
        reply_markup: getWalletKeyboard(true),
      }
    );
  } else {
    await ctx.editMessageText('*Wallet*\n\nConnect your wallet to get started!', {
      parse_mode: 'Markdown',
      reply_markup: getWalletKeyboard(false),
    });
  }
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('wallet:connect', async (ctx) => {
  // For Telegram, we'll ask the user to paste their wallet address
  // In production, you'd integrate with a wallet adapter or deep link
  const message = `
🔗 *Connect Your Wallet*

Please send your Solana wallet address (public key).

Example: \`7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\`

⚠️ *Security Note:* Never share your private key! Only share your public wallet address.
`;

  await ctx.editMessageText(message, {
    parse_mode: 'Markdown',
    reply_markup: getBackKeyboard('menu:main'),
  });
  await ctx.answerCallbackQuery();

  // Set a flag to expect wallet address
  ctx.session.pendingSwap = undefined; // Clear any pending state
});

composer.callbackQuery('wallet:balance', async (ctx) => {
  const session = ctx.session;

  if (!session.walletAddress) {
    await ctx.answerCallbackQuery('No wallet connected');
    return;
  }

  await ctx.answerCallbackQuery('Fetching balance...');

  try {
    const balance = await vibeBot.getWalletBalance(session.walletAddress);

    let message = `💰 *Balance*\n\n*SOL:* ${formatNumber(balance.sol, 4)} SOL\n`;

    if (balance.tokens.length > 0) {
      message += '\n*Tokens:*\n';
      for (const token of balance.tokens.slice(0, 5)) {
        const amount = token.balance / Math.pow(10, token.decimals);
        message += `• ${shortenAddress(token.mint)}: ${formatNumber(amount)}\n`;
      }
    }

    await ctx.editMessageText(message, {
      parse_mode: 'Markdown',
      reply_markup: getWalletKeyboard(true),
    });
  } catch (error) {
    console.error('[Wallet] Balance fetch error:', error);
    await ctx.answerCallbackQuery('Failed to fetch balance');
  }
});

composer.callbackQuery('wallet:receive', async (ctx) => {
  const session = ctx.session;

  if (!session.walletAddress) {
    await ctx.answerCallbackQuery('No wallet connected');
    return;
  }

  const message = `
📥 *Receive*

Your wallet address:
\`${session.walletAddress}\`

_Tap to copy_
`;

  await ctx.editMessageText(message, {
    parse_mode: 'Markdown',
    reply_markup: getWalletKeyboard(true),
  });
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('wallet:send', async (ctx) => {
  await ctx.answerCallbackQuery('Send feature coming soon!');
});

composer.callbackQuery('wallet:history', async (ctx) => {
  await ctx.answerCallbackQuery('Transaction history coming soon!');
});

composer.callbackQuery('wallet:disconnect', async (ctx) => {
  ctx.session.walletAddress = undefined;
  ctx.session.isWalletConnected = false;
  ctx.session.vibeBotSessionId = undefined;

  await ctx.editMessageText('✅ Wallet disconnected successfully!', {
    reply_markup: getMainMenuKeyboard(false),
  });
  await ctx.answerCallbackQuery('Wallet disconnected');
});

// ═══════════════════════════════════════════════════════════════════════════════
// Text Handler for Wallet Address Input
// ═══════════════════════════════════════════════════════════════════════════════

composer.on('message:text', async (ctx, next) => {
  const text = ctx.message.text;

  // Check if this looks like a Solana address (base58, 32-44 chars)
  if (
    !ctx.session.isWalletConnected &&
    text.length >= 32 &&
    text.length <= 44 &&
    isValidPublicKey(text)
  ) {
    // Validate the address
    ctx.session.walletAddress = text;
    ctx.session.isWalletConnected = true;
    ctx.session.vibeBotSessionId = vibeBot.createSession('telegram', text).id;

    await ctx.reply(
      `✅ *Wallet Connected!*\n\nAddress: \`${shortenAddress(text)}\`\n\nYou can now trade, launch tokens, and more!`,
      {
        parse_mode: 'Markdown',
        reply_markup: getMainMenuKeyboard(true),
      }
    );
    return;
  }

  // Pass to next handler
  await next();
});

export default composer;
