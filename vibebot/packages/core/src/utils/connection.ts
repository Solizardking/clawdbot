/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Connection Utilities                                                 ║
 * ║  Solana connection management and helpers                                     ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import dotenv from 'dotenv';

dotenv.config();

// ═══════════════════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════════════════

export const NETWORKS = {
  mainnet: 'https://api.mainnet-beta.solana.com',
  devnet: 'https://api.devnet.solana.com',
  testnet: 'https://api.testnet.solana.com',
} as const;

export const KNOWN_TOKENS = {
  SOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
} as const;

export const PROGRAM_IDS = {
  PUMP_SWAP: 'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA',
  METEORA_DBC: 'DYEaRHEmGPNhHDg95cHJ1P6VTBCfVB4r5Rj2RqWFHGHq',
  METAPLEX_CORE: 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d',
  TOKEN_MILL: process.env.TOKEN_MILL_PROGRAMID || '',
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// Connection Management
// ═══════════════════════════════════════════════════════════════════════════════

let connectionInstance: Connection | null = null;

export function getConnection(network: keyof typeof NETWORKS = 'mainnet'): Connection {
  const rpcUrl = process.env.RPC_URL || NETWORKS[network];

  if (!connectionInstance) {
    console.log(`[Connection] Initializing with RPC: ${rpcUrl.substring(0, 50)}...`);
    connectionInstance = new Connection(rpcUrl, {
      commitment: 'confirmed',
      confirmTransactionInitialTimeout: 60000,
    });
  }

  return connectionInstance;
}

export function resetConnection(): void {
  connectionInstance = null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Transaction Helpers
// ═══════════════════════════════════════════════════════════════════════════════

export async function getBlockhashWithFallback(
  connection: Connection
): Promise<string> {
  try {
    const { blockhash } = await connection.getLatestBlockhash('confirmed');
    return blockhash;
  } catch (error) {
    console.warn('[Connection] Failed to get latest blockhash, retrying...');
    // Retry once with finalized commitment
    const { blockhash } = await connection.getLatestBlockhash('finalized');
    return blockhash;
  }
}

export async function confirmTransaction(
  connection: Connection,
  signature: string,
  maxRetries: number = 30
): Promise<boolean> {
  for (let i = 0; i < maxRetries; i++) {
    const status = await connection.getSignatureStatus(signature);

    if (status.value?.confirmationStatus === 'confirmed' ||
        status.value?.confirmationStatus === 'finalized') {
      return true;
    }

    if (status.value?.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(status.value.err)}`);
    }

    await sleep(1000);
  }

  throw new Error('Transaction confirmation timeout');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Utility Functions
// ═══════════════════════════════════════════════════════════════════════════════

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function lamportsToSol(lamports: number | bigint): number {
  return Number(lamports) / LAMPORTS_PER_SOL;
}

export function solToLamports(sol: number): number {
  return Math.floor(sol * LAMPORTS_PER_SOL);
}

export function shortenAddress(address: string, chars: number = 4): string {
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function isValidPublicKey(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

export function formatNumber(num: number, decimals: number = 2): string {
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(decimals)}B`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(decimals)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(decimals)}K`;
  }
  return num.toFixed(decimals);
}

export function formatUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatToken(amount: number, decimals: number = 6): string {
  const divisor = Math.pow(10, decimals);
  return formatNumber(amount / divisor);
}
