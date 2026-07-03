/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Settings Handler                                                     ║
 * ║  Handles user preferences and bot settings                                    ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext } from '../types.js';
import { getSettingsKeyboard, getSlippageKeyboard, getBackKeyboard } from '../keyboards/main.js';
import { InlineKeyboard } from 'grammy';

const composer = new Composer<VibeBotContext>();

// ═══════════════════════════════════════════════════════════════════════════════
// Settings Menu
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('settings', async (ctx) => {
  const session = ctx.session;

  await ctx.reply(
    `⚙️ *Settings*

*Current Configuration:*
• Slippage: ${session.slippage}%
• Notifications: ${session.notifications ? '🔔 On' : '🔕 Off'}
• Language: ${session.language.toUpperCase()}
• AI Assistant: ${session.aiEnabled ? '🤖 Enabled' : '⏸️ Paused'}

What would you like to configure?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getSettingsKeyboard(),
    }
  );
});

composer.callbackQuery('menu:settings', async (ctx) => {
  const session = ctx.session;

  await ctx.editMessageText(
    `⚙️ *Settings*

*Current Configuration:*
• Slippage: ${session.slippage}%
• Notifications: ${session.notifications ? '🔔 On' : '🔕 Off'}
• Language: ${session.language.toUpperCase()}
• AI Assistant: ${session.aiEnabled ? '🤖 Enabled' : '⏸️ Paused'}

What would you like to configure?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getSettingsKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Slippage Settings
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('slippage', async (ctx) => {
  const args = ctx.message.text.split(' ').slice(1);

  if (args.length > 0) {
    const value = parseFloat(args[0]);
    if (!isNaN(value) && value >= 0.1 && value <= 50) {
      ctx.session.slippage = value;
      await ctx.reply(`✅ Slippage set to ${value}%`);
      return;
    }
  }

  await ctx.reply(
    `⚡ *Slippage Settings*

Current slippage: *${ctx.session.slippage}%*

Slippage tolerance determines how much price movement you'll accept during a swap.

*Recommendations:*
• 0.1-0.5%: Stable pairs (USDC/USDT)
• 0.5-1%: Major tokens (SOL, BTC, ETH)
• 1-5%: Regular tokens
• 5%+: Low liquidity or volatile tokens

Select a preset or enter a custom value:`,
    {
      parse_mode: 'Markdown',
      reply_markup: getSlippageKeyboard(),
    }
  );
});

composer.callbackQuery('settings:slippage', async (ctx) => {
  await ctx.editMessageText(
    `⚡ *Slippage Settings*

Current slippage: *${ctx.session.slippage}%*

Slippage tolerance determines how much price movement you'll accept during a swap.

*Recommendations:*
• 0.1-0.5%: Stable pairs (USDC/USDT)
• 0.5-1%: Major tokens (SOL, BTC, ETH)
• 1-5%: Regular tokens
• 5%+: Low liquidity or volatile tokens

Select a preset or enter a custom value:`,
    {
      parse_mode: 'Markdown',
      reply_markup: getSlippageKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

// Slippage preset handlers
const slippagePresets = ['0.1', '0.5', '1', '2', '5'];

for (const preset of slippagePresets) {
  composer.callbackQuery(`slippage:${preset}`, async (ctx) => {
    ctx.session.slippage = parseFloat(preset);
    await ctx.editMessageText(
      `✅ Slippage set to *${preset}%*`,
      {
        parse_mode: 'Markdown',
        reply_markup: getSettingsKeyboard(),
      }
    );
    await ctx.answerCallbackQuery(`Slippage set to ${preset}%`);
  });
}

composer.callbackQuery('slippage:custom', async (ctx) => {
  await ctx.editMessageText(
    `⚡ *Custom Slippage*

Enter a custom slippage percentage (0.1 - 50):

Use the command: \`/slippage <value>\`

Example: \`/slippage 2.5\``,
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('settings:slippage'),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('trade:back', async (ctx) => {
  await ctx.editMessageText(
    `⚙️ *Settings*

*Current Configuration:*
• Slippage: ${ctx.session.slippage}%

What would you like to configure?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getSettingsKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Network Settings
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('settings:network', async (ctx) => {
  const networkKeyboard = new InlineKeyboard()
    .text('🌐 Mainnet', 'network:mainnet')
    .text('🧪 Devnet', 'network:devnet')
    .row()
    .text('◀️ Back', 'menu:settings');

  await ctx.editMessageText(
    `🌐 *Network Settings*

Current network: *Mainnet*

⚠️ *Warning:* Changing networks will affect all operations.

• Mainnet: Real transactions, real SOL
• Devnet: Test transactions, free test SOL`,
    {
      parse_mode: 'Markdown',
      reply_markup: networkKeyboard,
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery(/^network:/, async (ctx) => {
  const network = ctx.callbackQuery.data.split(':')[1];
  // TODO: Implement network switching
  await ctx.answerCallbackQuery(`Network: ${network} (coming soon)`);
});

// ═══════════════════════════════════════════════════════════════════════════════
// Notification Settings
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('settings:notifications', async (ctx) => {
  const notifKeyboard = new InlineKeyboard()
    .text(ctx.session.notifications ? '🔕 Turn Off' : '🔔 Turn On', 'notif:toggle')
    .row()
    .text('◀️ Back', 'menu:settings');

  await ctx.editMessageText(
    `🔔 *Notification Settings*

Notifications: *${ctx.session.notifications ? 'On' : 'Off'}*

When enabled, you'll receive notifications for:
• Swap completions
• Token launches
• Price alerts
• Graduation events`,
    {
      parse_mode: 'Markdown',
      reply_markup: notifKeyboard,
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('notif:toggle', async (ctx) => {
  ctx.session.notifications = !ctx.session.notifications;

  const notifKeyboard = new InlineKeyboard()
    .text(ctx.session.notifications ? '🔕 Turn Off' : '🔔 Turn On', 'notif:toggle')
    .row()
    .text('◀️ Back', 'menu:settings');

  await ctx.editMessageText(
    `🔔 *Notification Settings*

Notifications: *${ctx.session.notifications ? 'On' : 'Off'}*

When enabled, you'll receive notifications for:
• Swap completions
• Token launches
• Price alerts
• Graduation events`,
    {
      parse_mode: 'Markdown',
      reply_markup: notifKeyboard,
    }
  );
  await ctx.answerCallbackQuery(ctx.session.notifications ? 'Notifications enabled' : 'Notifications disabled');
});

// ═══════════════════════════════════════════════════════════════════════════════
// Language Settings
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('settings:language', async (ctx) => {
  const langKeyboard = new InlineKeyboard()
    .text('🇺🇸 English', 'lang:en')
    .text('🇪🇸 Español', 'lang:es')
    .row()
    .text('🇨🇳 中文', 'lang:zh')
    .text('🇯🇵 日本語', 'lang:ja')
    .row()
    .text('🇷🇺 Русский', 'lang:ru')
    .text('🇰🇷 한국어', 'lang:ko')
    .row()
    .text('◀️ Back', 'menu:settings');

  await ctx.editMessageText(
    `🌍 *Language Settings*

Current language: *${ctx.session.language.toUpperCase()}*

Select your preferred language:`,
    {
      parse_mode: 'Markdown',
      reply_markup: langKeyboard,
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery(/^lang:/, async (ctx) => {
  const lang = ctx.callbackQuery.data.split(':')[1];
  ctx.session.language = lang;

  const langNames: Record<string, string> = {
    en: 'English',
    es: 'Español',
    zh: '中文',
    ja: '日本語',
    ru: 'Русский',
    ko: '한국어',
  };

  await ctx.answerCallbackQuery(`Language set to ${langNames[lang] || lang}`);

  // Return to settings
  await ctx.editMessageText(
    `⚙️ *Settings*

*Current Configuration:*
• Slippage: ${ctx.session.slippage}%
• Notifications: ${ctx.session.notifications ? '🔔 On' : '🔕 Off'}
• Language: ${ctx.session.language.toUpperCase()}
• AI Assistant: ${ctx.session.aiEnabled ? '🤖 Enabled' : '⏸️ Paused'}

What would you like to configure?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getSettingsKeyboard(),
    }
  );
});

export default composer;
