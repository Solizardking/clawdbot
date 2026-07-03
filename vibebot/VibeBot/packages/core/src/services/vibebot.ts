/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Core Service                                                         ║
 * ║  Unified interface for all Solana operations                                  ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Connection, PublicKey, Transaction } from '@solana/web3.js';
import { getConnection, getBlockhashWithFallback, lamportsToSol } from '../utils/connection.js';
import type {
  UserSession,
  SwapParams,
  SwapQuote,
  SwapResult,
  TokenLaunchParams,
  TokenLaunchResult,
  NFTCollectionParams,
  MintNFTParams,
  NFTResult,
  PoolInfo,
  MarketInfo,
  WalletBalance,
  TokenBalance,
  APIResponse,
  createSuccessResponse,
  createErrorResponse,
} from '../types/index.js';

// ═══════════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════════

export interface VibeBotConfig {
  rpcUrl?: string;
  network?: 'mainnet' | 'devnet';
  defaultSlippage?: number;
  commissionWallet?: string;
  commissionPercentage?: number;
}

const DEFAULT_CONFIG: Required<VibeBotConfig> = {
  rpcUrl: process.env.RPC_URL || 'https://api.mainnet-beta.solana.com',
  network: 'mainnet',
  defaultSlippage: 0.5,
  commissionWallet: process.env.COMMISSION_WALLET || '',
  commissionPercentage: parseFloat(process.env.COMMISSION_PERCENTAGE || '0.005'),
};

// ═══════════════════════════════════════════════════════════════════════════════
// VibeBot Service
// ═══════════════════════════════════════════════════════════════════════════════

export class VibeBot {
  private connection: Connection;
  private config: Required<VibeBotConfig>;
  private sessions: Map<string, UserSession> = new Map();

  constructor(config: VibeBotConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.connection = getConnection(this.config.network);
    console.log('[VibeBot] Initialized with network:', this.config.network);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Session Management
  // ═══════════════════════════════════════════════════════════════════════════════

  createSession(
    platform: UserSession['platform'],
    walletAddress?: string
  ): UserSession {
    const session: UserSession = {
      id: `${platform}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      platform,
      walletAddress,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      preferences: {
        slippage: this.config.defaultSlippage,
        defaultNetwork: this.config.network,
        notifications: true,
        language: 'en',
      },
    };

    this.sessions.set(session.id, session);
    console.log(`[VibeBot] Created session: ${session.id}`);
    return session;
  }

  getSession(sessionId: string): UserSession | undefined {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActivity = Date.now();
    }
    return session;
  }

  updateSession(sessionId: string, updates: Partial<UserSession>): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    Object.assign(session, updates, { lastActivity: Date.now() });
    return true;
  }

  deleteSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Wallet Operations
  // ═══════════════════════════════════════════════════════════════════════════════

  async getWalletBalance(address: string): Promise<WalletBalance> {
    const publicKey = new PublicKey(address);

    // Get SOL balance
    const solBalance = await this.connection.getBalance(publicKey);

    // Get token accounts
    const tokenAccounts = await this.connection.getParsedTokenAccountsByOwner(
      publicKey,
      { programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA') }
    );

    const tokens: TokenBalance[] = tokenAccounts.value
      .map(account => {
        const info = account.account.data.parsed.info;
        return {
          mint: info.mint,
          balance: Number(info.tokenAmount.amount),
          decimals: info.tokenAmount.decimals,
        };
      })
      .filter(t => t.balance > 0);

    return {
      sol: lamportsToSol(solBalance),
      tokens,
    };
  }

  async getSolBalance(address: string): Promise<number> {
    const publicKey = new PublicKey(address);
    const balance = await this.connection.getBalance(publicKey);
    return lamportsToSol(balance);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Trading Operations
  // ═══════════════════════════════════════════════════════════════════════════════

  async getSwapQuote(params: SwapParams): Promise<SwapQuote> {
    // This would integrate with your existing swap services
    // For now, returning a placeholder structure
    console.log('[VibeBot] Getting swap quote:', params);

    // TODO: Integrate with PumpSwapClient, MeteoraDBCService, TokenMillClient
    // based on the pool/market type

    return {
      inputAmount: params.inputAmount,
      outputAmount: params.inputAmount * 0.995, // Placeholder
      minOutputAmount: params.inputAmount * 0.99,
      priceImpact: 0.1,
      fee: params.inputAmount * 0.003,
      route: 'direct',
    };
  }

  async executeSwap(params: SwapParams): Promise<SwapResult> {
    console.log('[VibeBot] Executing swap:', params);

    try {
      // TODO: Integrate with your swap services
      // This would call the appropriate service based on pool type

      return {
        success: true,
        signature: 'placeholder_signature',
        inputAmount: params.inputAmount,
        outputAmount: params.inputAmount * 0.995,
      };
    } catch (error) {
      console.error('[VibeBot] Swap error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown swap error',
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Token Launch Operations
  // ═══════════════════════════════════════════════════════════════════════════════

  async launchToken(params: TokenLaunchParams): Promise<TokenLaunchResult> {
    console.log('[VibeBot] Launching token:', params);

    try {
      // TODO: Integrate with TokenMillClient.buildCreateMarketTx
      // or MeteoraDBCService.createPoolAndBuy

      return {
        success: true,
        signature: 'placeholder_signature',
        marketAddress: 'placeholder_market',
        tokenMint: 'placeholder_mint',
      };
    } catch (error) {
      console.error('[VibeBot] Token launch error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown launch error',
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // NFT Operations
  // ═══════════════════════════════════════════════════════════════════════════════

  async deployNFTCollection(params: NFTCollectionParams): Promise<NFTResult> {
    console.log('[VibeBot] Deploying NFT collection:', params);

    try {
      // TODO: Integrate with your NFT service using Metaplex

      return {
        success: true,
        signature: 'placeholder_signature',
        address: 'placeholder_collection',
      };
    } catch (error) {
      console.error('[VibeBot] NFT collection error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown NFT error',
      };
    }
  }

  async mintNFT(params: MintNFTParams): Promise<NFTResult> {
    console.log('[VibeBot] Minting NFT:', params);

    try {
      // TODO: Integrate with your NFT minting service

      return {
        success: true,
        signature: 'placeholder_signature',
        address: 'placeholder_nft',
      };
    } catch (error) {
      console.error('[VibeBot] NFT mint error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown mint error',
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Pool & Market Information
  // ═══════════════════════════════════════════════════════════════════════════════

  async getPoolInfo(poolAddress: string): Promise<PoolInfo | null> {
    console.log('[VibeBot] Getting pool info:', poolAddress);

    try {
      // TODO: Integrate with your pool services

      return null;
    } catch (error) {
      console.error('[VibeBot] Pool info error:', error);
      return null;
    }
  }

  async searchPools(tokenMint: string): Promise<PoolInfo[]> {
    console.log('[VibeBot] Searching pools for token:', tokenMint);

    try {
      // TODO: Integrate with pool search across all DEXs

      return [];
    } catch (error) {
      console.error('[VibeBot] Pool search error:', error);
      return [];
    }
  }

  async getMarketInfo(marketAddress: string): Promise<MarketInfo | null> {
    console.log('[VibeBot] Getting market info:', marketAddress);

    try {
      // TODO: Integrate with TokenMill market data

      return null;
    } catch (error) {
      console.error('[VibeBot] Market info error:', error);
      return null;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Utility Methods
  // ═══════════════════════════════════════════════════════════════════════════════

  async getNetworkStatus(): Promise<{
    slot: number;
    blockHeight: number;
    version: string;
  }> {
    const [slot, version] = await Promise.all([
      this.connection.getSlot(),
      this.connection.getVersion(),
    ]);

    return {
      slot,
      blockHeight: await this.connection.getBlockHeight(),
      version: version['solana-core'],
    };
  }

  async getRecentBlockhash(): Promise<string> {
    return getBlockhashWithFallback(this.connection);
  }

  getConnection(): Connection {
    return this.connection;
  }

  getConfig(): Required<VibeBotConfig> {
    return { ...this.config };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Singleton Instance
// ═══════════════════════════════════════════════════════════════════════════════

let vibeBotInstance: VibeBot | null = null;

export function getVibeBot(config?: VibeBotConfig): VibeBot {
  if (!vibeBotInstance) {
    vibeBotInstance = new VibeBot(config);
  }
  return vibeBotInstance;
}

export function resetVibeBot(): void {
  vibeBotInstance = null;
}

export default VibeBot;
