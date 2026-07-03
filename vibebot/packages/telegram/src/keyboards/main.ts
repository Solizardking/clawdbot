/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Telegram Keyboards                                                   ║
 * ║  Inline keyboard definitions for navigation and actions                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { InlineKeyboard, Keyboard } from 'grammy';

// ═══════════════════════════════════════════════════════════════════════════════
// Main Menu Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getMainMenuKeyboard(isConnected: boolean): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  if (isConnected) {
    keyboard
      .text('💰 Wallet', 'menu:wallet')
      .text('📊 Trade', 'menu:trade')
      .row()
      .text('🚀 Launch Token', 'menu:launch')
      .text('🎨 NFTs', 'menu:nft')
      .row()
      .text('🤖 AI Agent', 'menu:ai')
      .text('⚙️ Settings', 'menu:settings')
      .row()
      .text('📖 Help', 'menu:help');
  } else {
    keyboard
      .text('🔗 Connect Wallet', 'wallet:connect')
      .row()
      .text('📖 Help', 'menu:help')
      .text('ℹ️ About', 'menu:about');
  }

  return keyboard;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Wallet Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getWalletKeyboard(isConnected: boolean): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  if (isConnected) {
    keyboard
      .text('💵 Balance', 'wallet:balance')
      .text('📤 Send', 'wallet:send')
      .row()
      .text('📥 Receive', 'wallet:receive')
      .text('📜 History', 'wallet:history')
      .row()
      .text('🔌 Disconnect', 'wallet:disconnect')
      .row()
      .text('◀️ Back', 'menu:main');
  } else {
    keyboard
      .text('🔗 Connect Wallet', 'wallet:connect')
      .row()
      .text('◀️ Back', 'menu:main');
  }

  return keyboard;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Trading Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getTradingKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('🟢 Buy', 'trade:buy')
    .text('🔴 Sell', 'trade:sell')
    .row()
    .text('📊 Quote', 'trade:quote')
    .text('📈 Charts', 'trade:charts')
    .row()
    .text('🔍 Search Token', 'trade:search')
    .row()
    .text('◀️ Back', 'menu:main');
}

export function getSwapConfirmKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('✅ Confirm Swap', 'swap:confirm')
    .text('❌ Cancel', 'swap:cancel')
    .row()
    .text('⚙️ Change Slippage', 'swap:slippage')
    .row()
    .text('🔄 Refresh Quote', 'swap:refresh');
}

export function getSlippageKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('0.1%', 'slippage:0.1')
    .text('0.5%', 'slippage:0.5')
    .text('1%', 'slippage:1')
    .row()
    .text('2%', 'slippage:2')
    .text('5%', 'slippage:5')
    .text('Custom', 'slippage:custom')
    .row()
    .text('◀️ Back', 'trade:back');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Token Launch Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getLaunchKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('🆕 New Token', 'launch:new')
    .text('📋 My Tokens', 'launch:mytokens')
    .row()
    .text('📈 Bonding Curve', 'launch:curve')
    .text('💧 Add Liquidity', 'launch:liquidity')
    .row()
    .text('◀️ Back', 'menu:main');
}

export function getLaunchConfirmKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('✅ Launch Token', 'launch:confirm')
    .text('❌ Cancel', 'launch:cancel')
    .row()
    .text('✏️ Edit Details', 'launch:edit');
}

// ═══════════════════════════════════════════════════════════════════════════════
// NFT Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getNFTKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('📦 Deploy Collection', 'nft:deploy')
    .text('🎨 Mint NFT', 'nft:mint')
    .row()
    .text('📋 My Collections', 'nft:collections')
    .text('🖼️ My NFTs', 'nft:mynfts')
    .row()
    .text('◀️ Back', 'menu:main');
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI Agent Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getAIKeyboard(isEnabled: boolean): InlineKeyboard {
  return new InlineKeyboard()
    .text(isEnabled ? '⏸️ Pause AI' : '▶️ Enable AI', 'ai:toggle')
    .row()
    .text('🧹 Clear History', 'ai:clear')
    .text('💡 Examples', 'ai:examples')
    .row()
    .text('◀️ Back', 'menu:main');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Settings Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getSettingsKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('⚡ Slippage', 'settings:slippage')
    .text('🌐 Network', 'settings:network')
    .row()
    .text('🔔 Notifications', 'settings:notifications')
    .text('🌍 Language', 'settings:language')
    .row()
    .text('◀️ Back', 'menu:main');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Confirmation Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getConfirmKeyboard(action: string): InlineKeyboard {
  return new InlineKeyboard()
    .text('✅ Confirm', `confirm:${action}`)
    .text('❌ Cancel', 'cancel');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Navigation Keyboard
// ═══════════════════════════════════════════════════════════════════════════════

export function getBackKeyboard(destination: string = 'menu:main'): InlineKeyboard {
  return new InlineKeyboard().text('◀️ Back', destination);
}
