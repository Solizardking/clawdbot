/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Launch Handler                                                       ║
 * ║  Handles token launch wizard and bonding curve operations                     ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext, PendingLaunch } from '../types.js';
import { getLaunchKeyboard, getLaunchConfirmKeyboard, getBackKeyboard } from '../keyboards/main.js';

const composer = new Composer<VibeBotContext>();

// ═══════════════════════════════════════════════════════════════════════════════
// Launch Menu
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('launch', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.reply('❌ Please connect your wallet first to launch tokens.', {
      reply_markup: getBackKeyboard(),
    });
    return;
  }

  await ctx.reply(
    `🚀 *Token Launch Center*

Launch your own token with custom bonding curves!

*Available Platforms:*
• PumpSwap - Simple bonding curve launch
• TokenMill - Advanced market creation with fees
• Meteora DBC - Dynamic bonding curves

What would you like to do?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getLaunchKeyboard(),
    }
  );
});

composer.callbackQuery('menu:launch', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.answerCallbackQuery('Please connect your wallet first!');
    return;
  }

  await ctx.editMessageText(
    `🚀 *Token Launch Center*

Launch your own token with custom bonding curves!

*Available Platforms:*
• PumpSwap - Simple bonding curve launch
• TokenMill - Advanced market creation with fees
• Meteora DBC - Dynamic bonding curves

What would you like to do?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getLaunchKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Launch Wizard - Step by Step
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('launch:new', async (ctx) => {
  // Initialize pending launch
  ctx.session.pendingLaunch = {
    name: '',
    symbol: '',
    totalSupply: 1_000_000_000, // Default 1B
    step: 'name',
  };

  await ctx.editMessageText(
    `🆕 *New Token Launch*

Let's create your token! First, what's the *name* of your token?

Example: "Vibe Token"

Reply with your token name:`,
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:launch'),
    }
  );
  await ctx.answerCallbackQuery();
});

// Handle text input for launch wizard
composer.on('message:text', async (ctx, next) => {
  const pendingLaunch = ctx.session.pendingLaunch;

  if (!pendingLaunch) {
    return next();
  }

  const text = ctx.message.text.trim();

  switch (pendingLaunch.step) {
    case 'name':
      if (text.length < 1 || text.length > 32) {
        await ctx.reply('❌ Token name must be 1-32 characters. Try again:');
        return;
      }
      pendingLaunch.name = text;
      pendingLaunch.step = 'symbol';

      await ctx.reply(
        `✅ Token Name: *${text}*

Now enter the *symbol* (ticker) for your token.

Example: "VIBE"

Reply with your token symbol:`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'symbol':
      const symbol = text.toUpperCase();
      if (symbol.length < 1 || symbol.length > 10) {
        await ctx.reply('❌ Symbol must be 1-10 characters. Try again:');
        return;
      }
      pendingLaunch.symbol = symbol;
      pendingLaunch.step = 'supply';

      await ctx.reply(
        `✅ Symbol: *$${symbol}*

Now enter the *total supply* for your token.

Common supplies:
• 1,000,000 (1M)
• 1,000,000,000 (1B)
• 1,000,000,000,000 (1T)

Reply with a number:`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'supply':
      const supply = parseFloat(text.replace(/,/g, ''));
      if (isNaN(supply) || supply <= 0 || supply > 1e15) {
        await ctx.reply('❌ Invalid supply. Enter a positive number up to 1 quadrillion:');
        return;
      }
      pendingLaunch.totalSupply = supply;
      pendingLaunch.step = 'metadata';

      await ctx.reply(
        `✅ Total Supply: *${supply.toLocaleString()}*

Optional: Enter a *metadata URI* for your token (IPFS or HTTP link to JSON).

This should contain your token's image and description.

Reply with a URI or type "skip" to use default:`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'metadata':
      if (text.toLowerCase() !== 'skip') {
        if (!text.startsWith('http') && !text.startsWith('ipfs://')) {
          await ctx.reply('❌ Invalid URI. Must start with http, https, or ipfs://. Try again or type "skip":');
          return;
        }
        pendingLaunch.uri = text;
      }
      pendingLaunch.step = 'confirm';

      await ctx.reply(
        `🚀 *Token Launch Summary*

*Name:* ${pendingLaunch.name}
*Symbol:* $${pendingLaunch.symbol}
*Total Supply:* ${pendingLaunch.totalSupply.toLocaleString()}
*Metadata:* ${pendingLaunch.uri || 'Default'}

*Estimated Costs:*
• Creation fee: ~0.02 SOL
• Rent: ~0.003 SOL

Ready to launch?`,
        {
          parse_mode: 'Markdown',
          reply_markup: getLaunchConfirmKeyboard(),
        }
      );
      break;

    default:
      return next();
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// Launch Confirmation
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('launch:confirm', async (ctx) => {
  const pendingLaunch = ctx.session.pendingLaunch;

  if (!pendingLaunch || pendingLaunch.step !== 'confirm') {
    await ctx.answerCallbackQuery('No pending launch found!');
    return;
  }

  await ctx.editMessageText(
    `⏳ *Launching Token...*

Creating ${pendingLaunch.name} ($${pendingLaunch.symbol})...

Please wait while we deploy your token.`,
    { parse_mode: 'Markdown' }
  );

  try {
    // TODO: Integrate with actual launch service
    // const result = await vibebot.launchToken({
    //   name: pendingLaunch.name,
    //   symbol: pendingLaunch.symbol,
    //   totalSupply: pendingLaunch.totalSupply,
    //   uri: pendingLaunch.uri,
    // });

    // Simulate launch for now
    await new Promise(resolve => setTimeout(resolve, 2000));

    const mockMint = 'Fake' + Math.random().toString(36).substring(2, 10) + 'TokenMint';

    ctx.session.pendingLaunch = undefined;

    await ctx.editMessageText(
      `✅ *Token Launched Successfully!*

*${pendingLaunch.name}* ($${pendingLaunch.symbol})

📍 Token Address:
\`${mockMint}\`

🔗 [View on Solscan](https://solscan.io/token/${mockMint})

Your token is now live with a bonding curve!`,
      {
        parse_mode: 'Markdown',
        reply_markup: getLaunchKeyboard(),
      }
    );
  } catch (error) {
    await ctx.editMessageText(
      `❌ *Launch Failed*

${error instanceof Error ? error.message : 'Unknown error occurred'}

Please try again.`,
      {
        parse_mode: 'Markdown',
        reply_markup: getLaunchKeyboard(),
      }
    );
  }

  await ctx.answerCallbackQuery();
});

composer.callbackQuery('launch:cancel', async (ctx) => {
  ctx.session.pendingLaunch = undefined;

  await ctx.editMessageText(
    '❌ Launch cancelled.',
    { reply_markup: getLaunchKeyboard() }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('launch:edit', async (ctx) => {
  if (ctx.session.pendingLaunch) {
    ctx.session.pendingLaunch.step = 'name';
  }

  await ctx.editMessageText(
    `✏️ *Edit Token Details*

Let's start over. What's the *name* of your token?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:launch'),
    }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// My Tokens
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('launch:mytokens', async (ctx) => {
  // TODO: Fetch user's launched tokens
  await ctx.editMessageText(
    `📋 *Your Launched Tokens*

You haven't launched any tokens yet.

Launch your first token to see it here!`,
    {
      parse_mode: 'Markdown',
      reply_markup: getLaunchKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Bonding Curve Info
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('launch:curve', async (ctx) => {
  await ctx.editMessageText(
    `📈 *Bonding Curve Info*

A bonding curve is a mathematical function that determines token price based on supply.

*How it works:*
1. Initial buyers get tokens cheap
2. Price increases as more tokens are bought
3. When market cap reaches threshold, token "graduates"
4. Liquidity is added to a DEX

*Benefits:*
• Fair launch - everyone buys from the curve
• Built-in liquidity from day one
• No presales or insider allocations

*Graduation:*
When your token reaches ~$69k market cap, it graduates to a full DEX listing with locked liquidity!`,
    {
      parse_mode: 'Markdown',
      reply_markup: getLaunchKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('launch:liquidity', async (ctx) => {
  await ctx.editMessageText(
    `💧 *Add Liquidity*

Add liquidity to an existing token pool.

*Requirements:*
• You need both tokens in the pair
• Minimum amounts may apply
• LP tokens will be sent to your wallet

_Coming soon! Use PumpSwap or Meteora directly for now._`,
    {
      parse_mode: 'Markdown',
      reply_markup: getLaunchKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

export default composer;
