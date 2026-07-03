/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Trade Handler                                                        ║
 * ║  Handles token trading, swaps, and quotes                                     ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext } from '../types.js';
import {
  getTradingKeyboard,
  getSwapConfirmKeyboard,
  getSlippageKeyboard,
  getBackKeyboard,
} from '../keyboards/main.js';
import { getVibeBot, shortenAddress, formatNumber, KNOWN_TOKENS } from '@vibebot/core';

const composer = new Composer<VibeBotContext>();
const vibeBot = getVibeBot();

// ═══════════════════════════════════════════════════════════════════════════════
// Command Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('trade', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.reply('Please connect your wallet first using /wallet');
    return;
  }

  await ctx.reply('*Trading*\n\nSwap tokens, check prices, and more!', {
    parse_mode: 'Markdown',
    reply_markup: getTradingKeyboard(),
  });
});

composer.command('buy', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.reply('Please connect your wallet first using /wallet');
    return;
  }

  const args = ctx.message.text.split(' ').slice(1);
  if (args.length < 2) {
    await ctx.reply(
      '*Buy Token*\n\nUsage: `/buy <token_address> <sol_amount>`\n\nExample: `/buy So11...112 1.5`',
      { parse_mode: 'Markdown' }
    );
    return;
  }

  const [tokenAddress, amountStr] = args;
  const amount = parseFloat(amountStr);

  if (isNaN(amount) || amount <= 0) {
    await ctx.reply('Invalid amount. Please enter a positive number.');
    return;
  }

  // Store pending swap
  ctx.session.pendingSwap = {
    inputToken: KNOWN_TOKENS.SOL,
    outputToken: tokenAddress,
    amount,
    slippage: ctx.session.slippage,
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
  };

  await ctx.reply('🔄 Getting quote...');

  try {
    const quote = await vibeBot.getSwapQuote({
      poolAddress: '', // Would be fetched based on token
      inputAmount: amount,
      inputToken: KNOWN_TOKENS.SOL,
      outputToken: tokenAddress,
      slippage: ctx.session.slippage,
      direction: 'buy',
      userWallet: ctx.session.walletAddress!,
    });

    ctx.session.pendingSwap.quote = {
      outputAmount: quote.outputAmount,
      priceImpact: quote.priceImpact,
      fee: quote.fee,
    };

    const message = `
🟢 *Buy Order*

*Spend:* ${formatNumber(amount, 4)} SOL
*Receive:* ~${formatNumber(quote.outputAmount)} tokens

*Price Impact:* ${quote.priceImpact.toFixed(2)}%
*Fee:* ${formatNumber(quote.fee, 6)} SOL
*Slippage:* ${ctx.session.slippage}%

⚠️ Quote expires in 5 minutes
`;

    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: getSwapConfirmKeyboard(),
    });
  } catch (error) {
    console.error('[Trade] Quote error:', error);
    await ctx.reply('Failed to get quote. Please try again.');
    ctx.session.pendingSwap = undefined;
  }
});

composer.command('sell', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.reply('Please connect your wallet first using /wallet');
    return;
  }

  const args = ctx.message.text.split(' ').slice(1);
  if (args.length < 2) {
    await ctx.reply(
      '*Sell Token*\n\nUsage: `/sell <token_address> <token_amount>`\n\nExample: `/sell 7xKX...gAsU 1000`',
      { parse_mode: 'Markdown' }
    );
    return;
  }

  const [tokenAddress, amountStr] = args;
  const amount = parseFloat(amountStr);

  if (isNaN(amount) || amount <= 0) {
    await ctx.reply('Invalid amount. Please enter a positive number.');
    return;
  }

  ctx.session.pendingSwap = {
    inputToken: tokenAddress,
    outputToken: KNOWN_TOKENS.SOL,
    amount,
    slippage: ctx.session.slippage,
    expiresAt: Date.now() + 5 * 60 * 1000,
  };

  await ctx.reply('🔄 Getting sell quote...');

  try {
    const quote = await vibeBot.getSwapQuote({
      poolAddress: '',
      inputAmount: amount,
      inputToken: tokenAddress,
      outputToken: KNOWN_TOKENS.SOL,
      slippage: ctx.session.slippage,
      direction: 'sell',
      userWallet: ctx.session.walletAddress!,
    });

    ctx.session.pendingSwap.quote = {
      outputAmount: quote.outputAmount,
      priceImpact: quote.priceImpact,
      fee: quote.fee,
    };

    const message = `
🔴 *Sell Order*

*Sell:* ${formatNumber(amount)} tokens
*Receive:* ~${formatNumber(quote.outputAmount, 4)} SOL

*Price Impact:* ${quote.priceImpact.toFixed(2)}%
*Fee:* ${formatNumber(quote.fee, 6)} SOL
*Slippage:* ${ctx.session.slippage}%
`;

    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: getSwapConfirmKeyboard(),
    });
  } catch (error) {
    console.error('[Trade] Sell quote error:', error);
    await ctx.reply('Failed to get quote. Please try again.');
    ctx.session.pendingSwap = undefined;
  }
});

composer.command('quote', async (ctx) => {
  const args = ctx.message.text.split(' ').slice(1);
  if (args.length < 1) {
    await ctx.reply(
      '*Get Quote*\n\nUsage: `/quote <token_address>`\n\nExample: `/quote 7xKX...gAsU`',
      { parse_mode: 'Markdown' }
    );
    return;
  }

  await ctx.reply('🔄 Fetching token info...');

  try {
    const pools = await vibeBot.searchPools(args[0]);

    if (pools.length === 0) {
      await ctx.reply('No pools found for this token.');
      return;
    }

    const pool = pools[0];
    const message = `
📊 *Token Quote*

*Token:* \`${shortenAddress(args[0])}\`
*Pool:* \`${shortenAddress(pool.address)}\`
*Price:* ${formatNumber(pool.price, 8)} SOL
*TVL:* ${pool.tvl ? formatNumber(pool.tvl) : 'N/A'}
*24h Volume:* ${pool.volume24h ? formatNumber(pool.volume24h) : 'N/A'}
`;

    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: getTradingKeyboard(),
    });
  } catch (error) {
    console.error('[Trade] Quote error:', error);
    await ctx.reply('Failed to fetch token info.');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// Callback Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('menu:trade', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.answerCallbackQuery('Please connect wallet first');
    return;
  }

  await ctx.editMessageText('*Trading*\n\nSwap tokens, check prices, and more!', {
    parse_mode: 'Markdown',
    reply_markup: getTradingKeyboard(),
  });
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('trade:buy', async (ctx) => {
  await ctx.editMessageText(
    '*Buy Token*\n\nSend the token address you want to buy:',
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:trade'),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('trade:sell', async (ctx) => {
  await ctx.editMessageText(
    '*Sell Token*\n\nSend the token address you want to sell:',
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:trade'),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('trade:quote', async (ctx) => {
  await ctx.editMessageText(
    '*Get Quote*\n\nSend a token address to get price info:',
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:trade'),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('swap:confirm', async (ctx) => {
  const swap = ctx.session.pendingSwap;

  if (!swap || Date.now() > swap.expiresAt) {
    await ctx.answerCallbackQuery('Quote expired. Please try again.');
    ctx.session.pendingSwap = undefined;
    return;
  }

  await ctx.answerCallbackQuery('Executing swap...');
  await ctx.editMessageText('🔄 *Executing swap...*', { parse_mode: 'Markdown' });

  try {
    const result = await vibeBot.executeSwap({
      poolAddress: '',
      inputAmount: swap.amount,
      inputToken: swap.inputToken,
      outputToken: swap.outputToken,
      slippage: swap.slippage,
      direction: swap.inputToken === KNOWN_TOKENS.SOL ? 'buy' : 'sell',
      userWallet: ctx.session.walletAddress!,
    });

    if (result.success) {
      ctx.session.totalTrades++;
      ctx.session.totalVolume += swap.amount;

      await ctx.editMessageText(
        `✅ *Swap Successful!*\n\n*Signature:* \`${result.signature}\`\n\n*Spent:* ${formatNumber(result.inputAmount || 0)}\n*Received:* ${formatNumber(result.outputAmount || 0)}`,
        {
          parse_mode: 'Markdown',
          reply_markup: getTradingKeyboard(),
        }
      );
    } else {
      await ctx.editMessageText(
        `❌ *Swap Failed*\n\n${result.error}`,
        {
          parse_mode: 'Markdown',
          reply_markup: getTradingKeyboard(),
        }
      );
    }
  } catch (error) {
    console.error('[Trade] Swap error:', error);
    await ctx.editMessageText('❌ Swap failed. Please try again.', {
      reply_markup: getTradingKeyboard(),
    });
  }

  ctx.session.pendingSwap = undefined;
});

composer.callbackQuery('swap:cancel', async (ctx) => {
  ctx.session.pendingSwap = undefined;
  await ctx.editMessageText('Swap cancelled.', {
    reply_markup: getTradingKeyboard(),
  });
  await ctx.answerCallbackQuery('Cancelled');
});

composer.callbackQuery('swap:slippage', async (ctx) => {
  await ctx.editMessageText('*Set Slippage*\n\nSelect your preferred slippage tolerance:', {
    parse_mode: 'Markdown',
    reply_markup: getSlippageKeyboard(),
  });
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('swap:refresh', async (ctx) => {
  const swap = ctx.session.pendingSwap;

  if (!swap) {
    await ctx.answerCallbackQuery('No pending swap');
    return;
  }

  await ctx.answerCallbackQuery('Refreshing quote...');

  // Re-fetch quote logic would go here
  await ctx.answerCallbackQuery('Quote refreshed');
});

composer.callbackQuery(/^slippage:(.+)$/, async (ctx) => {
  const value = ctx.match[1];

  if (value === 'custom') {
    await ctx.editMessageText('Send your custom slippage percentage (e.g., 1.5):');
    await ctx.answerCallbackQuery();
    return;
  }

  const slippage = parseFloat(value);
  ctx.session.slippage = slippage;

  if (ctx.session.pendingSwap) {
    ctx.session.pendingSwap.slippage = slippage;
  }

  await ctx.editMessageText(`✅ Slippage set to ${slippage}%`, {
    reply_markup: getTradingKeyboard(),
  });
  await ctx.answerCallbackQuery(`Slippage: ${slippage}%`);
});

export default composer;
