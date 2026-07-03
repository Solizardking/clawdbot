/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot AI Handler                                                           ║
 * ║  Handles AI assistant interactions                                            ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext } from '../types.js';
import { getAIKeyboard, getBackKeyboard } from '../keyboards/main.js';
import { getVibeBotAgent } from '@vibebot/core';

const composer = new Composer<VibeBotContext>();
const agent = getVibeBotAgent();

// ═══════════════════════════════════════════════════════════════════════════════
// AI Examples
// ═══════════════════════════════════════════════════════════════════════════════

const AI_EXAMPLES = `
*AI Assistant Examples*

*Blockchain Queries:*
• "What's the balance of wallet ABC...XYZ?"
• "Show me recent transactions for this address"
• "Explain how bonding curves work"

*Code Execution:*
• "Write a Python script to calculate token price"
• "Create a JavaScript function to format SOL amounts"
• "Run this code and show the output"

*Trading Analysis:*
• "What's the price impact of buying 10 SOL worth?"
• "Analyze the liquidity of this pool"
• "Compare fees across different DEXs"

*Development Help:*
• "How do I create a token on Solana?"
• "Explain PDAs and how to derive them"
• "Debug this Anchor error"

Just type your question or request!
`;

// ═══════════════════════════════════════════════════════════════════════════════
// Command Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('ai', async (ctx) => {
  const enabled = ctx.session.aiEnabled;

  await ctx.reply(
    `*🤖 AI Assistant*\n\nStatus: ${enabled ? '✅ Enabled' : '⏸️ Paused'}\n\nI can help you with code, blockchain queries, and Solana development!`,
    {
      parse_mode: 'Markdown',
      reply_markup: getAIKeyboard(enabled),
    }
  );
});

composer.command('ask', async (ctx) => {
  const question = ctx.message.text.replace('/ask', '').trim();

  if (!question) {
    await ctx.reply('Usage: `/ask <your question>`\n\nExample: `/ask How do bonding curves work?`', {
      parse_mode: 'Markdown',
    });
    return;
  }

  await handleAIQuery(ctx, question);
});

// ═══════════════════════════════════════════════════════════════════════════════
// Callback Handlers
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('menu:ai', async (ctx) => {
  await ctx.editMessageText(
    `*🤖 AI Assistant*\n\nStatus: ${ctx.session.aiEnabled ? '✅ Enabled' : '⏸️ Paused'}\n\nI can help you with code, blockchain queries, and Solana development!`,
    {
      parse_mode: 'Markdown',
      reply_markup: getAIKeyboard(ctx.session.aiEnabled),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('ai:toggle', async (ctx) => {
  ctx.session.aiEnabled = !ctx.session.aiEnabled;

  await ctx.editMessageText(
    `*🤖 AI Assistant*\n\nStatus: ${ctx.session.aiEnabled ? '✅ Enabled' : '⏸️ Paused'}`,
    {
      parse_mode: 'Markdown',
      reply_markup: getAIKeyboard(ctx.session.aiEnabled),
    }
  );
  await ctx.answerCallbackQuery(ctx.session.aiEnabled ? 'AI enabled' : 'AI paused');
});

composer.callbackQuery('ai:clear', async (ctx) => {
  const sessionId = `telegram_${ctx.from.id}`;
  agent.clearHistory(sessionId);
  ctx.session.aiContext = [];

  await ctx.answerCallbackQuery('Conversation history cleared');
  await ctx.editMessageText(
    '*🤖 AI Assistant*\n\n✅ History cleared! Start a fresh conversation.',
    {
      parse_mode: 'Markdown',
      reply_markup: getAIKeyboard(ctx.session.aiEnabled),
    }
  );
});

composer.callbackQuery('ai:examples', async (ctx) => {
  await ctx.editMessageText(AI_EXAMPLES, {
    parse_mode: 'Markdown',
    reply_markup: getBackKeyboard('menu:ai'),
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// AI Query Handler
// ═══════════════════════════════════════════════════════════════════════════════

async function handleAIQuery(ctx: VibeBotContext, query: string): Promise<void> {
  if (!ctx.session.aiEnabled) {
    await ctx.reply('AI is paused. Use /ai to enable it.');
    return;
  }

  const sessionId = `telegram_${ctx.from?.id || 'unknown'}`;

  // Send typing indicator
  await ctx.replyWithChatAction('typing');

  try {
    const response = await agent.chat(sessionId, query);

    // Format the response
    let message = response.message;

    // Add code execution info if any
    if (response.codeExecuted && response.codeExecuted.length > 0) {
      message += '\n\n📝 *Code Executed:*\n';
      for (const exec of response.codeExecuted) {
        message += `\n\`\`\`${exec.language}\n${exec.code.slice(0, 500)}${exec.code.length > 500 ? '...' : ''}\`\`\`\n`;

        if (exec.result.success) {
          const output = exec.result.logs.stdout.join('\n').slice(0, 1000);
          if (output) {
            message += `\n*Output:*\n\`\`\`\n${output}\`\`\``;
          }
        } else if (exec.result.error) {
          message += `\n❌ *Error:* ${exec.result.error.value}`;
        }
      }
    }

    // Add tools used info
    if (response.toolsUsed && response.toolsUsed.length > 0) {
      message += `\n\n🔧 _Used: ${response.toolsUsed.join(', ')}_`;
    }

    // Split long messages
    if (message.length > 4096) {
      const chunks = splitMessage(message, 4000);
      for (const chunk of chunks) {
        await ctx.reply(chunk, { parse_mode: 'Markdown' });
      }
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: getAIKeyboard(ctx.session.aiEnabled),
      });
    }
  } catch (error) {
    console.error('[AI] Error:', error);
    await ctx.reply(
      '❌ Sorry, I encountered an error. Please try again.',
      { reply_markup: getAIKeyboard(ctx.session.aiEnabled) }
    );
  }
}

function splitMessage(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    // Find a good break point
    let breakPoint = remaining.lastIndexOf('\n\n', maxLength);
    if (breakPoint === -1 || breakPoint < maxLength / 2) {
      breakPoint = remaining.lastIndexOf('\n', maxLength);
    }
    if (breakPoint === -1 || breakPoint < maxLength / 2) {
      breakPoint = remaining.lastIndexOf(' ', maxLength);
    }
    if (breakPoint === -1) {
      breakPoint = maxLength;
    }

    chunks.push(remaining.slice(0, breakPoint));
    remaining = remaining.slice(breakPoint).trimStart();
  }

  return chunks;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Text Handler for AI Queries
// ═══════════════════════════════════════════════════════════════════════════════

composer.on('message:text', async (ctx, next) => {
  const text = ctx.message.text;

  // Skip commands
  if (text.startsWith('/')) {
    return next();
  }

  // Skip if AI is disabled
  if (!ctx.session.aiEnabled) {
    return next();
  }

  // Check if this looks like a question or AI request
  const aiTriggers = [
    '?', // Questions
    'explain', 'what', 'how', 'why', 'when', 'where', 'who',
    'write', 'create', 'make', 'build', 'generate',
    'run', 'execute', 'code',
    'help', 'show', 'tell', 'calculate',
    'analyze', 'compare', 'debug',
  ];

  const lowerText = text.toLowerCase();
  const isAIQuery = aiTriggers.some(
    trigger => lowerText.includes(trigger)
  );

  if (isAIQuery) {
    await handleAIQuery(ctx, text);
    return;
  }

  // Pass to next handler
  await next();
});

export default composer;
