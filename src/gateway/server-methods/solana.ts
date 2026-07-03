/**
 * Solana Gateway Methods
 *
 * Exposes Solana operations to mobile clients via the gateway protocol.
 * Integrates with VibeBot core services for wallet, trading, and token operations.
 *
 * Security: Private keys never touch the gateway. Transaction signing
 * is delegated to the mobile app which holds the wallet.
 */

import { Type, type Static } from "@sinclair/typebox";

type CurveType = "linear" | "exponential" | "constant";
type VibeBotLike = {
  getWalletBalance(address: string): Promise<WalletBalanceResponse>;
  getSwapQuote(params: {
    inputMint: string;
    outputMint: string;
    inputAmount: number;
    slippage?: number;
  }): Promise<SwapQuoteResponse>;
  getNetworkStatus(): Promise<{
    slot: number;
    blockHeight: number;
    version: string;
  }>;
  getConfig(): { network?: "mainnet" | "devnet" };
  searchPools(tokenMint: string): Promise<
    Array<{
      address: string;
      baseMint: string;
      quoteMint: string;
      volume24h?: number;
      source?: string;
      tvl?: number;
    }>
  >;
};

type GatewayMethodContext = {
  connId: string;
  userAddress?: string;
  broadcastToNode?: (connId: string, event: string, payload: unknown) => void;
};

// ═══════════════════════════════════════════════════════════════════════════════
// Schema Definitions
// ═══════════════════════════════════════════════════════════════════════════════

export const SolanaBalanceParamsSchema = Type.Object({
  address: Type.String({ minLength: 32, maxLength: 64 }),
});
export type SolanaBalanceParams = Static<typeof SolanaBalanceParamsSchema>;

export const SolanaQuoteParamsSchema = Type.Object({
  inputMint: Type.String(),
  outputMint: Type.String(),
  inputAmount: Type.Number({ minimum: 0 }),
  slippage: Type.Optional(Type.Number({ minimum: 0, maximum: 50 })),
});
export type SolanaQuoteParams = Static<typeof SolanaQuoteParamsSchema>;

export const SolanaSwapParamsSchema = Type.Object({
  inputMint: Type.String(),
  outputMint: Type.String(),
  inputAmount: Type.Number({ minimum: 0 }),
  slippage: Type.Optional(Type.Number({ minimum: 0, maximum: 50 })),
  // Transaction will be returned for signing by mobile wallet
});
export type SolanaSwapParams = Static<typeof SolanaSwapParamsSchema>;

export const SolanaLaunchParamsSchema = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 32 }),
  symbol: Type.String({ minLength: 1, maxLength: 10 }),
  description: Type.Optional(Type.String({ maxLength: 1000 })),
  imageUrl: Type.Optional(Type.String()),
  initialSupply: Type.Number({ minimum: 1 }),
  decimals: Type.Optional(Type.Number({ minimum: 0, maximum: 9 })),
  // Bonding curve params
  curveType: Type.Optional(
    Type.Unsafe<CurveType>({ type: "string", enum: ["linear", "exponential", "constant"] }),
  ),
});
export type SolanaLaunchParams = Static<typeof SolanaLaunchParamsSchema>;

export const SolanaNetworkParamsSchema = Type.Object({});
export type SolanaNetworkParams = Static<typeof SolanaNetworkParamsSchema>;

export const SolanaPoolsParamsSchema = Type.Object({
  tokenMint: Type.String(),
});
export type SolanaPoolsParams = Static<typeof SolanaPoolsParamsSchema>;

export const SolanaSignRequestParamsSchema = Type.Object({
  transaction: Type.String(), // Base64 encoded serialized transaction
  message: Type.Optional(Type.String()), // Optional message describing what this tx does
});
export type SolanaSignRequestParams = Static<typeof SolanaSignRequestParamsSchema>;

// ═══════════════════════════════════════════════════════════════════════════════
// Response Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface TokenBalance {
  mint: string;
  balance: number;
  decimals: number;
  symbol?: string;
  name?: string;
}

export interface WalletBalanceResponse {
  sol: number;
  tokens: TokenBalance[];
}

export interface SwapQuoteResponse {
  inputAmount: number;
  outputAmount: number;
  minOutputAmount: number;
  priceImpact: number;
  fee: number;
  route: string;
}

export interface SwapTransactionResponse {
  transaction: string; // Base64 encoded, needs signing
  quote: SwapQuoteResponse;
  expiresAt: number;
}

export interface LaunchTransactionResponse {
  transaction: string; // Base64 encoded, needs signing
  tokenMint: string; // Predicted mint address
  marketAddress: string; // Predicted market address
}

export interface NetworkStatusResponse {
  slot: number;
  blockHeight: number;
  version: string;
  network: "mainnet" | "devnet";
}

export interface PoolInfo {
  address: string;
  type: "pump" | "meteora" | "raydium" | "orca";
  baseMint: string;
  quoteMint: string;
  liquidity: number;
  volume24h?: number;
}

export interface SignRequestResponse {
  requestId: string;
  status: "pending" | "signed" | "rejected" | "expired";
}

// ═══════════════════════════════════════════════════════════════════════════════
// VibeBot Integration (Lazy Load)
// ═══════════════════════════════════════════════════════════════════════════════

let vibeBotFactory: (() => VibeBotLike) | null = null;

async function loadVibeBot(): Promise<VibeBotLike> {
  if (!vibeBotFactory) {
    try {
      const modulePath = new URL(
        "../../../vibebot/packages/core/src/services/vibebot.js",
        import.meta.url,
      ).href;
      const mod = (await import(modulePath)) as { getVibeBot?: () => VibeBotLike };
      if (typeof mod.getVibeBot !== "function") {
        throw new Error("VibeBot core is missing getVibeBot()");
      }
      vibeBotFactory = mod.getVibeBot;
    } catch {
      throw new Error("Solana functionality not available. VibeBot core not found.");
    }
  }
  return vibeBotFactory();
}

// ═══════════════════════════════════════════════════════════════════════════════
// Method Handlers
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get wallet balance (SOL + tokens)
 */
export async function handleSolanaBalance(
  params: SolanaBalanceParams,
  _ctx: GatewayMethodContext,
): Promise<WalletBalanceResponse> {
  const vibeBot = await loadVibeBot();
  return vibeBot.getWalletBalance(params.address);
}

/**
 * Get swap quote
 */
export async function handleSolanaQuote(
  params: SolanaQuoteParams,
  _ctx: GatewayMethodContext,
): Promise<SwapQuoteResponse> {
  const vibeBot = await loadVibeBot();
  return vibeBot.getSwapQuote({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    inputAmount: params.inputAmount,
    slippage: params.slippage,
  });
}

/**
 * Build swap transaction (returns unsigned tx for mobile wallet signing)
 */
export async function handleSolanaSwap(
  params: SolanaSwapParams,
  ctx: GatewayMethodContext,
): Promise<SwapTransactionResponse> {
  const vibeBot = await loadVibeBot();

  // Get quote first
  const quote = await vibeBot.getSwapQuote({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    inputAmount: params.inputAmount,
    slippage: params.slippage,
  });

  // Build unsigned transaction
  // The mobile wallet will sign and submit
  const transaction = await buildSwapTransaction({
    vibeBot,
    params,
    quote,
    userAddress: ctx.userAddress, // From connected wallet
  });

  return {
    transaction,
    quote,
    expiresAt: Date.now() + 60_000, // 1 minute expiry
  };
}

/**
 * Build token launch transaction
 */
export async function handleSolanaLaunch(
  params: SolanaLaunchParams,
  ctx: GatewayMethodContext,
): Promise<LaunchTransactionResponse> {
  const vibeBot = await loadVibeBot();

  // Build unsigned transaction for token launch
  const result = await buildLaunchTransaction({
    vibeBot,
    params,
    userAddress: ctx.userAddress,
  });

  return result;
}

/**
 * Get network status
 */
export async function handleSolanaNetwork(
  _params: SolanaNetworkParams,
  _ctx: GatewayMethodContext,
): Promise<NetworkStatusResponse> {
  const vibeBot = await loadVibeBot();
  const status = await vibeBot.getNetworkStatus();
  const config = vibeBot.getConfig();

  return {
    ...status,
    network: config.network ?? "mainnet",
  };
}

/**
 * Search for pools by token
 */
export async function handleSolanaPools(
  params: SolanaPoolsParams,
  _ctx: GatewayMethodContext,
): Promise<PoolInfo[]> {
  const vibeBot = await loadVibeBot();
  const pools = await vibeBot.searchPools(params.tokenMint);
  return pools.map((pool) => ({
    address: pool.address,
    type: normalizePoolType(pool.source),
    baseMint: pool.baseMint,
    quoteMint: pool.quoteMint,
    liquidity: pool.tvl ?? 0,
    volume24h: pool.volume24h,
  }));
}

/**
 * Request transaction signing from mobile wallet
 * This creates a pending sign request that the mobile app will handle
 */
export async function handleSolanaSignRequest(
  params: SolanaSignRequestParams,
  ctx: GatewayMethodContext,
): Promise<SignRequestResponse> {
  // Create a sign request that will be sent to the mobile wallet
  const requestId = `sign_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  // Store pending request (in practice, use a proper store)
  pendingSignRequests.set(requestId, {
    transaction: params.transaction,
    message: params.message,
    connId: ctx.connId,
    createdAt: Date.now(),
    status: "pending",
  });

  // Broadcast to mobile wallet
  if (ctx.broadcastToNode) {
    ctx.broadcastToNode(ctx.connId, "solana.signRequest", {
      requestId,
      transaction: params.transaction,
      message: params.message,
    });
  }

  return {
    requestId,
    status: "pending",
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Transaction Builders (Placeholders)
// ═══════════════════════════════════════════════════════════════════════════════

interface BuildSwapParams {
  vibeBot: VibeBotLike;
  params: SolanaSwapParams;
  quote: SwapQuoteResponse;
  userAddress?: string;
}

async function buildSwapTransaction(_opts: BuildSwapParams): Promise<string> {
  // TODO: Integrate with actual swap services (PumpSwap, Meteora, etc.)
  // Returns base64-encoded serialized transaction
  return "PLACEHOLDER_SWAP_TX";
}

interface BuildLaunchParams {
  vibeBot: VibeBotLike;
  params: SolanaLaunchParams;
  userAddress?: string;
}

async function buildLaunchTransaction(
  _opts: BuildLaunchParams,
): Promise<LaunchTransactionResponse> {
  // TODO: Integrate with TokenMill or Meteora DBC for token launches
  return {
    transaction: "PLACEHOLDER_LAUNCH_TX",
    tokenMint: "PLACEHOLDER_MINT",
    marketAddress: "PLACEHOLDER_MARKET",
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Sign Request Management
// ═══════════════════════════════════════════════════════════════════════════════

interface PendingSignRequest {
  transaction: string;
  message?: string;
  connId: string;
  createdAt: number;
  status: "pending" | "signed" | "rejected" | "expired";
  signature?: string;
}

const pendingSignRequests = new Map<string, PendingSignRequest>();

function normalizePoolType(source?: string): PoolInfo["type"] {
  if (source === "meteora") return "meteora";
  if (source === "raydium") return "raydium";
  if (source === "orca") return "orca";
  return "pump";
}

/**
 * Handle signed transaction from mobile wallet
 */
export function handleSignedTransaction(requestId: string, signature: string): boolean {
  const request = pendingSignRequests.get(requestId);
  if (!request || request.status !== "pending") {
    return false;
  }

  request.status = "signed";
  request.signature = signature;

  // Clean up after a delay
  setTimeout(() => {
    pendingSignRequests.delete(requestId);
  }, 60_000);

  return true;
}

/**
 * Handle rejected sign request from mobile wallet
 */
export function handleRejectedSignRequest(requestId: string): boolean {
  const request = pendingSignRequests.get(requestId);
  if (!request || request.status !== "pending") {
    return false;
  }

  request.status = "rejected";

  setTimeout(() => {
    pendingSignRequests.delete(requestId);
  }, 60_000);

  return true;
}

// Clean up expired requests periodically
setInterval(() => {
  const now = Date.now();
  const EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

  for (const [id, request] of pendingSignRequests) {
    if (request.status === "pending" && now - request.createdAt > EXPIRY_MS) {
      request.status = "expired";
      pendingSignRequests.delete(id);
    }
  }
}, 60_000);

// ═══════════════════════════════════════════════════════════════════════════════
// Method Registration
// ═══════════════════════════════════════════════════════════════════════════════

export const solanaMethodHandlers = {
  "solana.balance": handleSolanaBalance,
  "solana.quote": handleSolanaQuote,
  "solana.swap": handleSolanaSwap,
  "solana.launch": handleSolanaLaunch,
  "solana.network": handleSolanaNetwork,
  "solana.pools": handleSolanaPools,
  "solana.signRequest": handleSolanaSignRequest,
};

export const solanaMethodSchemas = {
  "solana.balance": SolanaBalanceParamsSchema,
  "solana.quote": SolanaQuoteParamsSchema,
  "solana.swap": SolanaSwapParamsSchema,
  "solana.launch": SolanaLaunchParamsSchema,
  "solana.network": SolanaNetworkParamsSchema,
  "solana.pools": SolanaPoolsParamsSchema,
  "solana.signRequest": SolanaSignRequestParamsSchema,
};
