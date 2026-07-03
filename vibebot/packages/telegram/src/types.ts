/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Telegram Types                                                       ║
 * ║  Type definitions for the Telegram bot                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Context, SessionFlavor } from 'grammy';
import { ConversationFlavor } from '@grammyjs/conversations';
import { HydrateFlavor } from '@grammyjs/hydrate';

// ═══════════════════════════════════════════════════════════════════════════════
// Session Data
// ═══════════════════════════════════════════════════════════════════════════════

export interface SessionData {
  // User identification
  vibeBotSessionId?: string;
  walletAddress?: string;
  isWalletConnected: boolean;

  // Preferences
  slippage: number;
  notifications: boolean;
  language: string;

  // Trading state
  pendingSwap?: PendingSwap;
  pendingLaunch?: PendingLaunch;

  // AI conversation
  aiEnabled: boolean;
  aiContext: string[];

  // Stats
  totalTrades: number;
  totalVolume: number;
  joinedAt: number;
  lastActivity: number;
}

export interface PendingSwap {
  inputToken: string;
  outputToken: string;
  amount: number;
  slippage: number;
  quote?: {
    outputAmount: number;
    priceImpact: number;
    fee: number;
  };
  expiresAt: number;
}

export interface PendingLaunch {
  name: string;
  symbol: string;
  uri?: string;
  totalSupply: number;
  step: 'name' | 'symbol' | 'supply' | 'metadata' | 'confirm';
}

// ═══════════════════════════════════════════════════════════════════════════════
// Context Types
// ═══════════════════════════════════════════════════════════════════════════════

export type VibeBotContext = Context &
  SessionFlavor<SessionData> &
  ConversationFlavor &
  HydrateFlavor<Context>;

// ═══════════════════════════════════════════════════════════════════════════════
// Default Session
// ═══════════════════════════════════════════════════════════════════════════════

export function createDefaultSession(): SessionData {
  return {
    vibeBotSessionId: undefined,
    walletAddress: undefined,
    isWalletConnected: false,
    slippage: 0.5,
    notifications: true,
    language: 'en',
    pendingSwap: undefined,
    pendingLaunch: undefined,
    aiEnabled: true,
    aiContext: [],
    totalTrades: 0,
    totalVolume: 0,
    joinedAt: Date.now(),
    lastActivity: Date.now(),
  };
}
