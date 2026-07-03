/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Core Types                                                           ║
 * ║  Shared type definitions across all interfaces                                ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { z } from 'zod';

// ═══════════════════════════════════════════════════════════════════════════════
// User & Session Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface UserSession {
  id: string;
  platform: 'telegram' | 'cli' | 'mobile' | 'web';
  walletAddress?: string;
  createdAt: number;
  lastActivity: number;
  preferences: UserPreferences;
}

export interface UserPreferences {
  slippage: number; // in percentage (e.g., 0.5 = 0.5%)
  defaultNetwork: 'mainnet' | 'devnet';
  notifications: boolean;
  language: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Trading Types
// ═══════════════════════════════════════════════════════════════════════════════

export const SwapDirectionSchema = z.enum(['buy', 'sell']);
export type SwapDirection = z.infer<typeof SwapDirectionSchema>;

export const SwapParamsSchema = z.object({
  poolAddress: z.string(),
  inputAmount: z.number().positive(),
  inputToken: z.string(),
  outputToken: z.string(),
  slippage: z.number().min(0).max(100).default(0.5),
  direction: SwapDirectionSchema,
  userWallet: z.string(),
});
export type SwapParams = z.infer<typeof SwapParamsSchema>;

export interface SwapQuote {
  inputAmount: number;
  outputAmount: number;
  minOutputAmount: number;
  priceImpact: number;
  fee: number;
  route: string;
}

export interface SwapResult {
  success: boolean;
  signature?: string;
  inputAmount?: number;
  outputAmount?: number;
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Token Launch Types
// ═══════════════════════════════════════════════════════════════════════════════

export const TokenLaunchParamsSchema = z.object({
  name: z.string().min(1).max(32),
  symbol: z.string().min(1).max(10),
  uri: z.string().url(),
  totalSupply: z.number().positive(),
  decimals: z.number().int().min(0).max(9).default(6),
  creatorFeeShare: z.number().min(0).max(100).default(0),
  stakingFeeShare: z.number().min(0).max(100).default(0),
  userWallet: z.string(),
});
export type TokenLaunchParams = z.infer<typeof TokenLaunchParamsSchema>;

export interface TokenLaunchResult {
  success: boolean;
  signature?: string;
  marketAddress?: string;
  tokenMint?: string;
  error?: string;
}

export const BondingCurveParamsSchema = z.object({
  askPrices: z.array(z.number()).length(11),
  bidPrices: z.array(z.number()).length(11),
  marketAddress: z.string(),
  userWallet: z.string(),
});
export type BondingCurveParams = z.infer<typeof BondingCurveParamsSchema>;

// ═══════════════════════════════════════════════════════════════════════════════
// NFT Types
// ═══════════════════════════════════════════════════════════════════════════════

export const NFTCollectionParamsSchema = z.object({
  name: z.string().min(1).max(32),
  uri: z.string().url(),
  royaltyBasisPoints: z.number().int().min(0).max(10000).default(500),
  creators: z.array(z.object({
    address: z.string(),
    share: z.number().int().min(0).max(100),
  })).optional(),
  userWallet: z.string(),
});
export type NFTCollectionParams = z.infer<typeof NFTCollectionParamsSchema>;

export const MintNFTParamsSchema = z.object({
  collectionAddress: z.string(),
  name: z.string().min(1).max(32),
  uri: z.string().url(),
  recipient: z.string().optional(),
  userWallet: z.string(),
});
export type MintNFTParams = z.infer<typeof MintNFTParamsSchema>;

export interface NFTResult {
  success: boolean;
  signature?: string;
  address?: string;
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI Agent Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface AgentMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface AgentResponse {
  message: string;
  codeExecuted?: {
    code: string;
    language: string;
    result: CodeExecutionResult;
  }[];
  filesCreated?: string[];
  toolsUsed?: string[];
}

export interface CodeExecutionResult {
  success: boolean;
  logs: {
    stdout: string[];
    stderr: string[];
  };
  results: ExecutionOutput[];
  error?: {
    name: string;
    value: string;
    traceback: string;
  };
  executionTime: number;
}

export interface ExecutionOutput {
  type: 'text' | 'image' | 'html' | 'json' | 'table';
  data: string;
  mimeType?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Pool & Market Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface PoolInfo {
  address: string;
  baseMint: string;
  quoteMint: string;
  baseReserve: number;
  quoteReserve: number;
  lpMint?: string;
  price: number;
  volume24h?: number;
  tvl?: number;
  source: 'pumpswap' | 'tokenmill' | 'meteora';
}

export interface MarketInfo {
  address: string;
  name: string;
  symbol: string;
  baseTokenMint: string;
  quoteTokenMint: string;
  totalSupply: number;
  circulatingSupply: number;
  marketCap: number;
  graduated: boolean;
  graduationProgress: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Transaction Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface TransactionRequest {
  serializedTransaction: string;
  requiresUserSignature: boolean;
  description: string;
}

export interface TransactionResult {
  success: boolean;
  signature?: string;
  slot?: number;
  confirmations?: number;
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Wallet Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface WalletBalance {
  sol: number;
  tokens: TokenBalance[];
}

export interface TokenBalance {
  mint: string;
  symbol?: string;
  name?: string;
  balance: number;
  decimals: number;
  usdValue?: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Command Types (for CLI/Telegram)
// ═══════════════════════════════════════════════════════════════════════════════

export type CommandCategory =
  | 'wallet'
  | 'trading'
  | 'launch'
  | 'nft'
  | 'ai'
  | 'settings'
  | 'info';

export interface Command {
  name: string;
  aliases: string[];
  description: string;
  usage: string;
  category: CommandCategory;
  examples: string[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// Response Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

export function createSuccessResponse<T>(data: T): APIResponse<T> {
  return {
    success: true,
    data,
    timestamp: Date.now(),
  };
}

export function createErrorResponse(error: string): APIResponse {
  return {
    success: false,
    error,
    timestamp: Date.now(),
  };
}
