/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot NFT Handler                                                          ║
 * ║  Handles NFT collection deployment and minting                                ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Composer } from 'grammy';
import type { VibeBotContext } from '../types.js';
import { getNFTKeyboard, getBackKeyboard, getConfirmKeyboard } from '../keyboards/main.js';

const composer = new Composer<VibeBotContext>();

// ═══════════════════════════════════════════════════════════════════════════════
// NFT Session State
// ═══════════════════════════════════════════════════════════════════════════════

interface NFTWizardState {
  type: 'collection' | 'mint';
  step: string;
  data: Record<string, any>;
}

const nftWizardStates = new Map<number, NFTWizardState>();

// ═══════════════════════════════════════════════════════════════════════════════
// NFT Menu
// ═══════════════════════════════════════════════════════════════════════════════

composer.command('nft', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.reply('❌ Please connect your wallet first to use NFT features.', {
      reply_markup: getBackKeyboard(),
    });
    return;
  }

  await ctx.reply(
    `🎨 *NFT Studio*

Create and manage your NFT collections!

*Features:*
• Deploy new collections using Metaplex Core
• Mint NFTs to existing collections
• View your collections and NFTs
• Set royalties and creators

What would you like to do?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getNFTKeyboard(),
    }
  );
});

composer.callbackQuery('menu:nft', async (ctx) => {
  if (!ctx.session.isWalletConnected) {
    await ctx.answerCallbackQuery('Please connect your wallet first!');
    return;
  }

  await ctx.editMessageText(
    `🎨 *NFT Studio*

Create and manage your NFT collections!

*Features:*
• Deploy new collections using Metaplex Core
• Mint NFTs to existing collections
• View your collections and NFTs
• Set royalties and creators

What would you like to do?`,
    {
      parse_mode: 'Markdown',
      reply_markup: getNFTKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Deploy Collection Wizard
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('nft:deploy', async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) return;

  nftWizardStates.set(userId, {
    type: 'collection',
    step: 'name',
    data: {},
  });

  await ctx.editMessageText(
    `📦 *Deploy New Collection*

Let's create your NFT collection using Metaplex Core!

*Step 1/4: Collection Name*

What's the name of your collection?

Example: "Vibe Punks"`,
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:nft'),
    }
  );
  await ctx.answerCallbackQuery();
});

// Handle collection wizard text input
composer.on('message:text', async (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId) return next();

  const state = nftWizardStates.get(userId);
  if (!state || state.type !== 'collection') return next();

  const text = ctx.message.text.trim();

  switch (state.step) {
    case 'name':
      if (text.length < 1 || text.length > 32) {
        await ctx.reply('❌ Collection name must be 1-32 characters. Try again:');
        return;
      }
      state.data.name = text;
      state.step = 'symbol';

      await ctx.reply(
        `✅ Collection Name: *${text}*

*Step 2/4: Symbol*

Enter a symbol for your collection (like a ticker).

Example: "VPUNKS"`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'symbol':
      const symbol = text.toUpperCase();
      if (symbol.length < 1 || symbol.length > 10) {
        await ctx.reply('❌ Symbol must be 1-10 characters. Try again:');
        return;
      }
      state.data.symbol = symbol;
      state.step = 'uri';

      await ctx.reply(
        `✅ Symbol: *${symbol}*

*Step 3/4: Metadata URI*

Enter the URI for your collection metadata (IPFS or HTTP).

This JSON should include:
• name
• description
• image
• external_url (optional)

Example: "https://arweave.net/..."

Or type "skip" to set later:`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'uri':
      if (text.toLowerCase() !== 'skip') {
        if (!text.startsWith('http') && !text.startsWith('ipfs://') && !text.startsWith('ar://')) {
          await ctx.reply('❌ Invalid URI. Must start with http, https, ipfs://, or ar://. Try again or type "skip":');
          return;
        }
        state.data.uri = text;
      }
      state.step = 'royalty';

      await ctx.reply(
        `✅ Metadata URI: *${state.data.uri || 'Not set'}*

*Step 4/4: Royalty Percentage*

What royalty percentage do you want on secondary sales?

Enter a number from 0 to 100 (e.g., "5" for 5%):`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'royalty':
      const royalty = parseFloat(text);
      if (isNaN(royalty) || royalty < 0 || royalty > 100) {
        await ctx.reply('❌ Royalty must be 0-100. Try again:');
        return;
      }
      state.data.royalty = royalty;
      state.step = 'confirm';

      await ctx.reply(
        `📦 *Collection Summary*

*Name:* ${state.data.name}
*Symbol:* ${state.data.symbol}
*Metadata:* ${state.data.uri || 'Not set'}
*Royalty:* ${state.data.royalty}%

*Estimated Costs:*
• Creation fee: ~0.01 SOL
• Rent: ~0.002 SOL

Ready to deploy?`,
        {
          parse_mode: 'Markdown',
          reply_markup: getConfirmKeyboard('nft:deploy'),
        }
      );
      break;

    default:
      return next();
  }
});

composer.callbackQuery('confirm:nft:deploy', async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) return;

  const state = nftWizardStates.get(userId);
  if (!state || state.type !== 'collection' || state.step !== 'confirm') {
    await ctx.answerCallbackQuery('No pending collection!');
    return;
  }

  await ctx.editMessageText(
    `⏳ *Deploying Collection...*

Creating ${state.data.name}...

Please wait while we deploy your collection.`,
    { parse_mode: 'Markdown' }
  );

  try {
    // TODO: Integrate with actual deployment service
    // const result = await vibebot.deployNFTCollection({
    //   name: state.data.name,
    //   symbol: state.data.symbol,
    //   uri: state.data.uri,
    //   royaltyBasisPoints: state.data.royalty * 100,
    // });

    // Simulate deployment
    await new Promise(resolve => setTimeout(resolve, 2000));

    const mockAddress = 'Col' + Math.random().toString(36).substring(2, 10) + 'Address';

    nftWizardStates.delete(userId);

    await ctx.editMessageText(
      `✅ *Collection Deployed!*

*${state.data.name}* (${state.data.symbol})

📍 Collection Address:
\`${mockAddress}\`

🔗 [View on Solscan](https://solscan.io/token/${mockAddress})

You can now mint NFTs to this collection!`,
      {
        parse_mode: 'Markdown',
        reply_markup: getNFTKeyboard(),
      }
    );
  } catch (error) {
    await ctx.editMessageText(
      `❌ *Deployment Failed*

${error instanceof Error ? error.message : 'Unknown error'}

Please try again.`,
      {
        parse_mode: 'Markdown',
        reply_markup: getNFTKeyboard(),
      }
    );
  }

  await ctx.answerCallbackQuery();
});

composer.callbackQuery('cancel', async (ctx) => {
  const userId = ctx.from?.id;
  if (userId) {
    nftWizardStates.delete(userId);
  }

  await ctx.editMessageText(
    '❌ Operation cancelled.',
    { reply_markup: getNFTKeyboard() }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Mint NFT
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('nft:mint', async (ctx) => {
  await ctx.editMessageText(
    `🎨 *Mint NFT*

To mint an NFT, you need:
1. A deployed collection address
2. NFT metadata URI

*Enter the collection address:*

Example: \`Co1L3ction...Address\``,
    {
      parse_mode: 'Markdown',
      reply_markup: getBackKeyboard('menu:nft'),
    }
  );

  const userId = ctx.from?.id;
  if (userId) {
    nftWizardStates.set(userId, {
      type: 'mint',
      step: 'collection',
      data: {},
    });
  }

  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════════
// View Collections
// ═══════════════════════════════════════════════════════════════════════════════

composer.callbackQuery('nft:collections', async (ctx) => {
  // TODO: Fetch user's collections
  await ctx.editMessageText(
    `📋 *Your Collections*

You haven't deployed any collections yet.

Deploy your first collection to see it here!`,
    {
      parse_mode: 'Markdown',
      reply_markup: getNFTKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

composer.callbackQuery('nft:mynfts', async (ctx) => {
  // TODO: Fetch user's NFTs
  await ctx.editMessageText(
    `🖼️ *Your NFTs*

You don't have any NFTs in your connected wallet.

Mint or purchase NFTs to see them here!`,
    {
      parse_mode: 'Markdown',
      reply_markup: getNFTKeyboard(),
    }
  );
  await ctx.answerCallbackQuery();
});

export default composer;
