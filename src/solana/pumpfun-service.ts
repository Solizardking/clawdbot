/**
 * Pump.fun Protocol Service
 *
 * Implements bonding curve token creation, trading, and migration to PumpSwap AMM.
 * Based on official Pump.fun protocol documentation.
 */

import BN from "bn.js";
import * as fs from "fs";
import * as path from "path";

import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
  NATIVE_MINT,
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
} from "@solana/spl-token";
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  sendAndConfirmTransaction,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  VersionedTransaction,
} from "@solana/web3.js";

// Pump.fun API endpoints
const IPFS_UPLOAD_URL = "https://pump.fun/api/ipfs";
const PUMPPORTAL_API = "https://pumpportal.fun/api/trade-local";

// ============================================================================
// PROGRAM IDs AND ADDRESSES
// ============================================================================

export const PUMP_PROGRAM_ID = new PublicKey("6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P");
export const PUMP_SWAP_PROGRAM_ID = new PublicKey("pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA");
export const PUMP_FEES_PROGRAM_ID = new PublicKey("pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ");
export const MAYHEM_PROGRAM_ID = new PublicKey("MAyhSmzXzV1pTf7LsNkrNwkWKTo4ougAJ1PPg47MD4e");

// Global State PDAs
export const PUMP_GLOBAL = new PublicKey("4wTV1YmiEkRvAtNtsSGPtUrqRYQMe5SKy2uB4Jjaxnjf");
export const PUMP_SWAP_GLOBAL_CONFIG = new PublicKey(
  "ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw",
);
export const MAYHEM_GLOBAL_PARAMS = new PublicKey("13ec7XdrjF3h3YcqBTFDSReRcUFwbCnJaAQspM4j6DDJ");
export const MAYHEM_SOL_VAULT = new PublicKey("BwWK17cbHxwWBKZkUYvzxLcNQ1YVyaFezduWbtm2de6s");

// Standard Fee Recipients (use any one randomly for better TX throughput)
export const FEE_RECIPIENTS = [
  new PublicKey("62qc2CNXwrYqQScmEdiZFFAnJR262PxWEuNQtxfafNgV"),
  new PublicKey("7VtfL8fvgNfhz17qKRMjzQEXgbdpnHHHQRh54R9jP2RJ"),
  new PublicKey("7hTckgnGnLQR6sdH7YkqFTAA7VwTfYFaZ6EhEsU3saCX"),
  new PublicKey("9rPYyANsfQZw3DnDmKE3YCQF5E8oD89UXoHn9JFEhJUz"),
  new PublicKey("AVmoTthdrX6tKt4nDjco2D775W2YK3sDhxPcMmzUAmTY"),
  new PublicKey("CebN5WGQ4jvEPvsVU4EoHEpgzq1VV7AbicfhtW4xC9iM"),
  new PublicKey("FWsW1xNtWscwNmKv6wVsU1iTzRN6wmmk3MjxRP5tT7hz"),
  new PublicKey("G5UZAVbAf46s7cKWoyKu8kYTip9DGTpbLZ2qa9Aq69dP"),
];

// Mayhem Fee Recipients (for is_mayhem_mode = true coins)
export const MAYHEM_FEE_RECIPIENTS = [
  new PublicKey("GesfTA3X2arioaHp8bbKdjG9vJtskViWACZoYvxp4twS"),
  new PublicKey("4budycTjhs9fD6xw62VBducVTNgMgJJ5BgtKq7mAZwn6"),
  new PublicKey("8SBKzEQU4nLSzcwF4a74F2iaUDQyTfjGndn6qUWBnrpR"),
  new PublicKey("4UQeTP1T39KZ9Sfxzo3WR5skgsaP6NZa87BAkuazLEKH"),
];

export const BUYBACK_FEE_RECIPIENTS = [
  new PublicKey("5YxQFdt3Tr9zJLvkFccqXVUwhdTWJQc1fFg2YPbxvxeD"),
  new PublicKey("9M4giFFMxmFGXtc3feFzRai56WbBqehoSeRE5GK7gf7"),
  new PublicKey("GXPFM2caqTtQYC2cJ5yJRi9VDkpsYZXzYdwYpGnLmtDL"),
  new PublicKey("3BpXnfJaUTiwXnJNe7Ej1rcbzqTTQUvLShZaWazebsVR"),
  new PublicKey("5cjcW9wExnJJiqgLjq7DEG75Pm6JBgE1hNv4B2vHXUW6"),
  new PublicKey("EHAAiTxcdDwQ3U4bU6YcMsQGaekdzLS3B5SmYo46kJtL"),
  new PublicKey("5eHhjP8JaYkz83CWwvGU2uMUXefd3AazWGx4gpcuEEYD"),
  new PublicKey("A7hAgCzFw14fejgCp387JUJRMNyz4j89JKnhtKU8piqW"),
];

// ============================================================================
// BONDING CURVE CONSTANTS
// ============================================================================

export const BONDING_CURVE_CONSTANTS = {
  INITIAL_VIRTUAL_TOKEN_RESERVES: new BN("1073000000000000"),
  INITIAL_VIRTUAL_SOL_RESERVES: new BN("30000000000"), // 30 SOL
  INITIAL_REAL_TOKEN_RESERVES: new BN("793100000000000"),
  TOKEN_TOTAL_SUPPLY: new BN("1000000000000000"),
  FEE_BASIS_POINTS: 100, // 1%
};

// ============================================================================
// TYPES
// ============================================================================

export interface BondingCurveData {
  virtualTokenReserves: BN;
  virtualQuoteReserves: BN;
  realTokenReserves: BN;
  realQuoteReserves: BN;
  tokenTotalSupply: BN;
  complete: boolean;
  creator: PublicKey;
  isMayhemMode: boolean;
  isCashbackCoin: boolean;
  quoteMint: PublicKey;
}

export interface TokenLaunchParams {
  name: string;
  symbol: string;
  uri: string; // Metadata URI (IPFS or similar)
  creator: PublicKey;
  isMayhemMode?: boolean;
}

export interface BuyParams {
  mint: PublicKey;
  user: PublicKey;
  amount: BN;
  maxQuoteCost: BN;
}

export interface SellParams {
  mint: PublicKey;
  user: PublicKey;
  amount: BN;
  minQuoteOut: BN;
}

export interface SwapQuote {
  inputAmount: BN;
  outputAmount: BN;
  priceImpact: number;
  fee: BN;
}

export interface PumpFunConfig {
  rpcUrl: string;
  commitment?: "confirmed" | "finalized";
}

export interface TokenMetadata {
  name: string;
  symbol: string;
  description: string;
  image?: string;
  twitter?: string;
  telegram?: string;
  website?: string;
}

export interface TokenLaunchResult {
  mint: PublicKey;
  bondingCurve: PublicKey;
  signature: string;
  tokenUrl: string;
  metadataUri: string;
}

// ============================================================================
// PDA DERIVATION
// ============================================================================

export function getMintAuthority(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("mint-authority")], PUMP_PROGRAM_ID);
}

export function getBondingCurvePDA(mint: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("bonding-curve"), mint.toBuffer()],
    PUMP_PROGRAM_ID,
  );
}

export function getCreatorVaultPDA(creator: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("creator-vault"), creator.toBuffer()],
    PUMP_PROGRAM_ID,
  );
}

export function getSharingConfigPDA(mint: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("sharing-config"), mint.toBuffer()],
    PUMP_FEES_PROGRAM_ID,
  );
}

export function getGlobalVolumeAccumulatorPDA(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("global_volume_accumulator")],
    PUMP_PROGRAM_ID,
  );
}

export function getUserVolumeAccumulatorPDA(user: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("user_volume_accumulator"), user.toBuffer()],
    PUMP_PROGRAM_ID,
  );
}

export function getFeeConfigPDA(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("fee_config"), PUMP_PROGRAM_ID.toBuffer()],
    PUMP_FEES_PROGRAM_ID,
  );
}

export function getEventAuthorityPDA(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("__event_authority")], PUMP_PROGRAM_ID);
}

export function getPoolAuthorityPDA(baseMint: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("pool-authority"), baseMint.toBuffer()],
    PUMP_PROGRAM_ID,
  );
}

export function getMayhemStatePDA(mint: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("mayhem-state"), mint.toBuffer()],
    MAYHEM_PROGRAM_ID,
  );
}

// ============================================================================
// BONDING CURVE MATH
// ============================================================================

/**
 * Calculate tokens received for a given SOL input (buy)
 */
export function calculateBuyTokens(curve: BondingCurveData, solAmount: BN): SwapQuote {
  const fee = solAmount.mul(new BN(BONDING_CURVE_CONSTANTS.FEE_BASIS_POINTS)).div(new BN(10000));
  const solAfterFee = solAmount.sub(fee);

  // AMM formula: x * y = k
  // tokens_out = (sol_in * token_reserves) / (sol_reserves + sol_in)
  const tokensOut = solAfterFee
    .mul(curve.virtualTokenReserves)
    .div(curve.virtualQuoteReserves.add(solAfterFee));

  // Calculate price impact
  const priceImpact = calculatePriceImpact(
    solAfterFee,
    tokensOut,
    curve.virtualQuoteReserves,
    curve.virtualTokenReserves,
  );

  return {
    inputAmount: solAmount,
    outputAmount: tokensOut,
    priceImpact,
    fee,
  };
}

/**
 * Calculate SOL received for a given token input (sell)
 */
export function calculateSellTokens(curve: BondingCurveData, tokenAmount: BN): SwapQuote {
  // AMM formula: x * y = k
  // sol_out = (tokens_in * sol_reserves) / (token_reserves + tokens_in)
  const solOutBeforeFee = tokenAmount
    .mul(curve.virtualQuoteReserves)
    .div(curve.virtualTokenReserves.add(tokenAmount));

  const fee = solOutBeforeFee
    .mul(new BN(BONDING_CURVE_CONSTANTS.FEE_BASIS_POINTS))
    .div(new BN(10000));
  const solOut = solOutBeforeFee.sub(fee);

  const priceImpact = calculatePriceImpact(
    tokenAmount,
    solOut,
    curve.virtualTokenReserves,
    curve.virtualQuoteReserves,
  );

  return {
    inputAmount: tokenAmount,
    outputAmount: solOut,
    priceImpact,
    fee,
  };
}

function calculatePriceImpact(
  inputAmount: BN,
  outputAmount: BN,
  inputReserve: BN,
  outputReserve: BN,
): number {
  const spotPrice = outputReserve.mul(new BN(1e9)).div(inputReserve);
  const executionPrice = outputAmount.mul(new BN(1e9)).div(inputAmount);
  const impact = spotPrice.sub(executionPrice).mul(new BN(10000)).div(spotPrice);
  return impact.toNumber() / 100; // Return as percentage
}

/**
 * Calculate bonding curve market cap
 */
export function calculateMarketCap(curve: BondingCurveData): BN {
  return curve.virtualQuoteReserves.mul(curve.tokenTotalSupply).div(curve.virtualTokenReserves);
}

// ============================================================================
// PUMP.FUN SERVICE
// ============================================================================

export class PumpFunService {
  private connection: Connection;
  private logger: any;

  constructor(config: PumpFunConfig, logger?: any) {
    this.connection = new Connection(config.rpcUrl, config.commitment || "confirmed");
    this.logger = logger || console;
  }

  /**
   * Get a random fee recipient for better TX throughput
   */
  getRandomFeeRecipient(isMayhemMode: boolean = false): PublicKey {
    const recipients = isMayhemMode ? MAYHEM_FEE_RECIPIENTS : FEE_RECIPIENTS;
    return recipients[Math.floor(Math.random() * recipients.length)];
  }

  getRandomBuybackFeeRecipient(): PublicKey {
    return BUYBACK_FEE_RECIPIENTS[Math.floor(Math.random() * BUYBACK_FEE_RECIPIENTS.length)];
  }

  private isNativeQuoteMint(mint: PublicKey): boolean {
    return mint.equals(NATIVE_MINT);
  }

  private getQuoteMint(curve: BondingCurveData): PublicKey {
    return curve.quoteMint.equals(PublicKey.default) ? NATIVE_MINT : curve.quoteMint;
  }

  private async resolveMintTokenProgram(mint: PublicKey): Promise<PublicKey> {
    if (mint.equals(NATIVE_MINT)) {
      return TOKEN_PROGRAM_ID;
    }

    const accountInfo = await this.connection.getAccountInfo(mint);
    if (!accountInfo) {
      throw new Error(`Mint account not found: ${mint.toBase58()}`);
    }
    if (accountInfo.owner.equals(TOKEN_2022_PROGRAM_ID)) {
      return TOKEN_2022_PROGRAM_ID;
    }
    if (accountInfo.owner.equals(TOKEN_PROGRAM_ID)) {
      return TOKEN_PROGRAM_ID;
    }

    throw new Error(
      `Unsupported token program for mint ${mint.toBase58()}: ${accountInfo.owner.toBase58()}`,
    );
  }

  /**
   * Fetch and parse bonding curve account data
   */
  async getBondingCurve(mint: PublicKey): Promise<BondingCurveData | null> {
    const [bondingCurvePDA] = getBondingCurvePDA(mint);

    try {
      const accountInfo = await this.connection.getAccountInfo(bondingCurvePDA);
      if (!accountInfo || accountInfo.data.length < 82) {
        return null;
      }

      const data = accountInfo.data;
      let offset = 8; // Skip discriminator

      const virtualTokenReserves = new BN(data.slice(offset, offset + 8), "le");
      offset += 8;
      const virtualQuoteReserves = new BN(data.slice(offset, offset + 8), "le");
      offset += 8;
      const realTokenReserves = new BN(data.slice(offset, offset + 8), "le");
      offset += 8;
      const realQuoteReserves = new BN(data.slice(offset, offset + 8), "le");
      offset += 8;
      const tokenTotalSupply = new BN(data.slice(offset, offset + 8), "le");
      offset += 8;
      const complete = data[offset] === 1;
      offset += 1;
      const creator = new PublicKey(data.slice(offset, offset + 32));
      offset += 32;
      const isMayhemMode = data.length > offset && data[offset] === 1;
      offset += 1;
      const isCashbackCoin = data.length > offset && data[offset] === 1;
      offset += 1;
      const quoteMint =
        data.length >= offset + 32
          ? new PublicKey(data.slice(offset, offset + 32))
          : PublicKey.default;

      return {
        virtualTokenReserves,
        virtualQuoteReserves,
        realTokenReserves,
        realQuoteReserves,
        tokenTotalSupply,
        complete,
        creator,
        isMayhemMode,
        isCashbackCoin,
        quoteMint,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`[PumpFun] Error fetching bonding curve: ${message}`);
      return null;
    }
  }

  /**
   * Get quote for buying tokens
   */
  async getBuyQuote(mint: PublicKey, solAmount: number): Promise<SwapQuote | null> {
    const curve = await this.getBondingCurve(mint);
    if (!curve || curve.complete) {
      return null;
    }

    const solLamports = new BN(solAmount * LAMPORTS_PER_SOL);
    return calculateBuyTokens(curve, solLamports);
  }

  /**
   * Get quote for selling tokens
   */
  async getSellQuote(mint: PublicKey, tokenAmount: BN): Promise<SwapQuote | null> {
    const curve = await this.getBondingCurve(mint);
    if (!curve || curve.complete) {
      return null;
    }

    return calculateSellTokens(curve, tokenAmount);
  }

  /**
   * Create token launch transaction (create_v2)
   */
  async createTokenLaunchTx(params: TokenLaunchParams, mintKeypair: Keypair): Promise<Transaction> {
    const [mintAuthority] = getMintAuthority();
    const [bondingCurve] = getBondingCurvePDA(mintKeypair.publicKey);

    // Get associated token account for bonding curve (Token2022)
    const associatedBondingCurve = await getAssociatedTokenAddress(
      mintKeypair.publicKey,
      bondingCurve,
      true,
      TOKEN_2022_PROGRAM_ID,
    );

    // Build instruction data
    const nameBuffer = Buffer.from(params.name.slice(0, 32).padEnd(32, "\0"));
    const symbolBuffer = Buffer.from(params.symbol.slice(0, 10).padEnd(10, "\0"));
    const uriBuffer = Buffer.from(params.uri);

    // Instruction discriminator for create_v2 (first 8 bytes of SHA256("global:create_v2"))
    const discriminator = Buffer.from([0x76, 0x6b, 0x33, 0xd3, 0x9d, 0x45, 0x7a, 0xa9]);

    const dataLength = 8 + 4 + nameBuffer.length + 4 + symbolBuffer.length + 4 + uriBuffer.length;
    const data = Buffer.alloc(dataLength);
    let offset = 0;

    discriminator.copy(data, offset);
    offset += 8;

    // Name (length-prefixed string)
    data.writeUInt32LE(params.name.length, offset);
    offset += 4;
    Buffer.from(params.name).copy(data, offset);
    offset += params.name.length;

    // Symbol (length-prefixed string)
    data.writeUInt32LE(params.symbol.length, offset);
    offset += 4;
    Buffer.from(params.symbol).copy(data, offset);
    offset += params.symbol.length;

    // URI (length-prefixed string)
    data.writeUInt32LE(params.uri.length, offset);
    offset += 4;
    Buffer.from(params.uri).copy(data, offset);

    const accounts: any[] = [
      { pubkey: mintKeypair.publicKey, isSigner: true, isWritable: true },
      { pubkey: mintAuthority, isSigner: false, isWritable: false },
      { pubkey: bondingCurve, isSigner: false, isWritable: true },
      { pubkey: associatedBondingCurve, isSigner: false, isWritable: true },
      { pubkey: PUMP_GLOBAL, isSigner: false, isWritable: false },
      { pubkey: params.creator, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_2022_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ];

    // Add Mayhem accounts if mayhem mode
    if (params.isMayhemMode) {
      const [mayhemState] = getMayhemStatePDA(mintKeypair.publicKey);
      accounts.push(
        { pubkey: MAYHEM_PROGRAM_ID, isSigner: false, isWritable: false },
        { pubkey: MAYHEM_GLOBAL_PARAMS, isSigner: false, isWritable: false },
        { pubkey: MAYHEM_SOL_VAULT, isSigner: false, isWritable: true },
        { pubkey: mayhemState, isSigner: false, isWritable: true },
      );
    }

    const createIx = new TransactionInstruction({
      keys: accounts,
      programId: PUMP_PROGRAM_ID,
      data: data.slice(0, offset + uriBuffer.length),
    });

    const tx = new Transaction();

    // Add compute budget for reliability
    tx.add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 100_000 }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }),
    );

    tx.add(createIx);

    return tx;
  }

  /**
   * Create buy transaction on bonding curve
   */
  async createBuyTx(params: BuyParams): Promise<Transaction> {
    const [bondingCurve] = getBondingCurvePDA(params.mint);
    const curve = await this.getBondingCurve(params.mint);
    if (!curve) {
      throw new Error("Bonding curve not found");
    }
    const quoteMint = this.getQuoteMint(curve);
    const baseTokenProgram = await this.resolveMintTokenProgram(params.mint);
    const quoteTokenProgram = await this.resolveMintTokenProgram(quoteMint);
    const feeRecipient = this.getRandomFeeRecipient(curve.isMayhemMode);
    const buybackFeeRecipient = this.getRandomBuybackFeeRecipient();
    const [creatorVault] = getCreatorVaultPDA(curve.creator);
    const [sharingConfig] = getSharingConfigPDA(params.mint);
    const [globalVolumeAccumulator] = getGlobalVolumeAccumulatorPDA();
    const [userVolumeAccumulator] = getUserVolumeAccumulatorPDA(params.user);
    const [feeConfig] = getFeeConfigPDA();
    const [eventAuthority] = getEventAuthorityPDA();

    const userBaseTokenAccount = await getAssociatedTokenAddress(
      params.mint,
      params.user,
      false,
      baseTokenProgram,
    );
    const userQuoteTokenAccount = await getAssociatedTokenAddress(
      quoteMint,
      params.user,
      false,
      quoteTokenProgram,
    );
    const bondingCurveBaseTokenAccount = await getAssociatedTokenAddress(
      params.mint,
      bondingCurve,
      true,
      baseTokenProgram,
    );
    const bondingCurveQuoteTokenAccount = await getAssociatedTokenAddress(
      quoteMint,
      bondingCurve,
      true,
      quoteTokenProgram,
    );
    const feeRecipientQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      feeRecipient,
      true,
      quoteTokenProgram,
    );
    const buybackFeeRecipientQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      buybackFeeRecipient,
      true,
      quoteTokenProgram,
    );
    const creatorVaultQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      creatorVault,
      true,
      quoteTokenProgram,
    );
    const userVolumeAccumulatorQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      userVolumeAccumulator,
      true,
      quoteTokenProgram,
    );

    // Instruction discriminator for buy_v2 from latest Pump IDL
    const discriminator = Buffer.from([184, 23, 238, 97, 103, 197, 211, 61]);

    const data = Buffer.alloc(8 + 8 + 8);
    discriminator.copy(data, 0);
    data.writeBigUInt64LE(BigInt(params.amount.toString()), 8);
    data.writeBigUInt64LE(BigInt(params.maxQuoteCost.toString()), 16);

    const accounts = [
      { pubkey: PUMP_GLOBAL, isSigner: false, isWritable: false },
      { pubkey: params.mint, isSigner: false, isWritable: false },
      { pubkey: quoteMint, isSigner: false, isWritable: false },
      { pubkey: baseTokenProgram, isSigner: false, isWritable: false },
      { pubkey: quoteTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: feeRecipient, isSigner: false, isWritable: true },
      { pubkey: feeRecipientQuoteAta, isSigner: false, isWritable: true },
      { pubkey: buybackFeeRecipient, isSigner: false, isWritable: true },
      { pubkey: buybackFeeRecipientQuoteAta, isSigner: false, isWritable: true },
      { pubkey: bondingCurve, isSigner: false, isWritable: true },
      { pubkey: bondingCurveBaseTokenAccount, isSigner: false, isWritable: true },
      { pubkey: bondingCurveQuoteTokenAccount, isSigner: false, isWritable: true },
      { pubkey: params.user, isSigner: true, isWritable: true },
      { pubkey: userBaseTokenAccount, isSigner: false, isWritable: true },
      { pubkey: userQuoteTokenAccount, isSigner: false, isWritable: true },
      { pubkey: creatorVault, isSigner: false, isWritable: true },
      { pubkey: creatorVaultQuoteAta, isSigner: false, isWritable: true },
      { pubkey: sharingConfig, isSigner: false, isWritable: false },
      { pubkey: globalVolumeAccumulator, isSigner: false, isWritable: false },
      { pubkey: userVolumeAccumulator, isSigner: false, isWritable: true },
      { pubkey: userVolumeAccumulatorQuoteAta, isSigner: false, isWritable: true },
      { pubkey: feeConfig, isSigner: false, isWritable: false },
      { pubkey: PUMP_FEES_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: eventAuthority, isSigner: false, isWritable: false },
      { pubkey: PUMP_PROGRAM_ID, isSigner: false, isWritable: false },
    ];

    const buyIx = new TransactionInstruction({
      keys: accounts,
      programId: PUMP_PROGRAM_ID,
      data,
    });

    const tx = new Transaction();

    // Add compute budget
    tx.add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }),
    );

    const userBaseAtaInfo = await this.connection.getAccountInfo(userBaseTokenAccount);
    if (!userBaseAtaInfo) {
      tx.add(
        createAssociatedTokenAccountInstruction(
          params.user,
          userBaseTokenAccount,
          params.user,
          params.mint,
          baseTokenProgram,
        ),
      );
    }

    if (!this.isNativeQuoteMint(quoteMint)) {
      const userQuoteAtaInfo = await this.connection.getAccountInfo(userQuoteTokenAccount);
      if (!userQuoteAtaInfo) {
        tx.add(
          createAssociatedTokenAccountInstruction(
            params.user,
            userQuoteTokenAccount,
            params.user,
            quoteMint,
            quoteTokenProgram,
          ),
        );
      }
    }

    tx.add(buyIx);

    return tx;
  }

  /**
   * Create sell transaction on bonding curve
   */
  async createSellTx(params: SellParams): Promise<Transaction> {
    const [bondingCurve] = getBondingCurvePDA(params.mint);
    const curve = await this.getBondingCurve(params.mint);
    if (!curve) {
      throw new Error("Bonding curve not found");
    }
    const quoteMint = this.getQuoteMint(curve);
    const baseTokenProgram = await this.resolveMintTokenProgram(params.mint);
    const quoteTokenProgram = await this.resolveMintTokenProgram(quoteMint);
    const feeRecipient = this.getRandomFeeRecipient(curve.isMayhemMode);
    const buybackFeeRecipient = this.getRandomBuybackFeeRecipient();
    const [creatorVault] = getCreatorVaultPDA(curve.creator);
    const [sharingConfig] = getSharingConfigPDA(params.mint);
    const [userVolumeAccumulator] = getUserVolumeAccumulatorPDA(params.user);
    const [feeConfig] = getFeeConfigPDA();
    const [eventAuthority] = getEventAuthorityPDA();

    const userBaseTokenAccount = await getAssociatedTokenAddress(
      params.mint,
      params.user,
      false,
      baseTokenProgram,
    );
    const userQuoteTokenAccount = await getAssociatedTokenAddress(
      quoteMint,
      params.user,
      false,
      quoteTokenProgram,
    );
    const bondingCurveBaseTokenAccount = await getAssociatedTokenAddress(
      params.mint,
      bondingCurve,
      true,
      baseTokenProgram,
    );
    const bondingCurveQuoteTokenAccount = await getAssociatedTokenAddress(
      quoteMint,
      bondingCurve,
      true,
      quoteTokenProgram,
    );
    const feeRecipientQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      feeRecipient,
      true,
      quoteTokenProgram,
    );
    const buybackFeeRecipientQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      buybackFeeRecipient,
      true,
      quoteTokenProgram,
    );
    const creatorVaultQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      creatorVault,
      true,
      quoteTokenProgram,
    );
    const userVolumeAccumulatorQuoteAta = await getAssociatedTokenAddress(
      quoteMint,
      userVolumeAccumulator,
      true,
      quoteTokenProgram,
    );

    // Instruction discriminator for sell_v2 from latest Pump IDL
    const discriminator = Buffer.from([93, 246, 130, 60, 231, 233, 64, 178]);

    const data = Buffer.alloc(8 + 8 + 8);
    discriminator.copy(data, 0);
    data.writeBigUInt64LE(BigInt(params.amount.toString()), 8);
    data.writeBigUInt64LE(BigInt(params.minQuoteOut.toString()), 16);

    const accounts = [
      { pubkey: PUMP_GLOBAL, isSigner: false, isWritable: false },
      { pubkey: params.mint, isSigner: false, isWritable: false },
      { pubkey: quoteMint, isSigner: false, isWritable: false },
      { pubkey: baseTokenProgram, isSigner: false, isWritable: false },
      { pubkey: quoteTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: feeRecipient, isSigner: false, isWritable: true },
      { pubkey: feeRecipientQuoteAta, isSigner: false, isWritable: true },
      { pubkey: buybackFeeRecipient, isSigner: false, isWritable: true },
      { pubkey: buybackFeeRecipientQuoteAta, isSigner: false, isWritable: true },
      { pubkey: bondingCurve, isSigner: false, isWritable: true },
      { pubkey: bondingCurveBaseTokenAccount, isSigner: false, isWritable: true },
      { pubkey: bondingCurveQuoteTokenAccount, isSigner: false, isWritable: true },
      { pubkey: params.user, isSigner: true, isWritable: true },
      { pubkey: userBaseTokenAccount, isSigner: false, isWritable: true },
      { pubkey: userQuoteTokenAccount, isSigner: false, isWritable: true },
      { pubkey: creatorVault, isSigner: false, isWritable: true },
      { pubkey: creatorVaultQuoteAta, isSigner: false, isWritable: true },
      { pubkey: sharingConfig, isSigner: false, isWritable: false },
      { pubkey: userVolumeAccumulator, isSigner: false, isWritable: true },
      { pubkey: userVolumeAccumulatorQuoteAta, isSigner: false, isWritable: true },
      { pubkey: feeConfig, isSigner: false, isWritable: false },
      { pubkey: PUMP_FEES_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: eventAuthority, isSigner: false, isWritable: false },
      { pubkey: PUMP_PROGRAM_ID, isSigner: false, isWritable: false },
    ];

    const sellIx = new TransactionInstruction({
      keys: accounts,
      programId: PUMP_PROGRAM_ID,
      data,
    });

    const tx = new Transaction();

    // Add compute budget
    tx.add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }),
    );

    if (!this.isNativeQuoteMint(quoteMint)) {
      const userQuoteAtaInfo = await this.connection.getAccountInfo(userQuoteTokenAccount);
      if (!userQuoteAtaInfo) {
        tx.add(
          createAssociatedTokenAccountInstruction(
            params.user,
            userQuoteTokenAccount,
            params.user,
            quoteMint,
            quoteTokenProgram,
          ),
        );
      }
    }

    tx.add(sellIx);

    return tx;
  }

  /**
   * Create collect creator fee transaction
   */
  async createCollectCreatorFeeTx(creator: PublicKey): Promise<Transaction> {
    const [creatorVault] = getCreatorVaultPDA(creator);

    // Instruction discriminator for collectCreatorFee
    const discriminator = Buffer.from([0x1c, 0x07, 0x17, 0xd4, 0x82, 0x63, 0x51, 0x9e]);

    const accounts = [
      { pubkey: creatorVault, isSigner: false, isWritable: true },
      { pubkey: creator, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ];

    const collectIx = new TransactionInstruction({
      keys: accounts,
      programId: PUMP_PROGRAM_ID,
      data: discriminator,
    });

    const tx = new Transaction();
    tx.add(collectIx);

    return tx;
  }

  /**
   * Check claimable creator fees
   */
  async getClaimableCreatorFees(creator: PublicKey): Promise<number> {
    const [creatorVault] = getCreatorVaultPDA(creator);

    try {
      const balance = await this.connection.getBalance(creatorVault);
      // Leave minimum rent-exempt balance
      const rentExempt = await this.connection.getMinimumBalanceForRentExemption(0);
      return Math.max(0, (balance - rentExempt) / LAMPORTS_PER_SOL);
    } catch {
      return 0;
    }
  }

  /**
   * Check if bonding curve is complete (ready for migration)
   */
  async isBondingCurveComplete(mint: PublicKey): Promise<boolean> {
    const curve = await this.getBondingCurve(mint);
    return curve?.complete || false;
  }

  /**
   * Get current token price from bonding curve
   */
  async getTokenPrice(mint: PublicKey): Promise<number | null> {
    const curve = await this.getBondingCurve(mint);
    if (!curve) return null;

    // Price = SOL reserves / Token reserves
    const price = curve.virtualQuoteReserves.mul(new BN(1e9)).div(curve.virtualTokenReserves);

    return price.toNumber() / 1e9 / LAMPORTS_PER_SOL;
  }

  /**
   * Get bonding curve progress (percentage to graduation)
   */
  async getBondingCurveProgress(mint: PublicKey): Promise<number | null> {
    const curve = await this.getBondingCurve(mint);
    if (!curve) return null;

    if (curve.complete) return 100;

    // Progress based on real SOL reserves vs target (~85 SOL to graduate)
    const targetSol = new BN(85 * LAMPORTS_PER_SOL);
    const progress = curve.realQuoteReserves.mul(new BN(100)).div(targetSol);

    return Math.min(100, progress.toNumber());
  }

  // ==========================================================================
  // IPFS UPLOAD METHODS
  // ==========================================================================

  /**
   * Upload an image file to pump.fun IPFS
   */
  async uploadImage(imagePath: string): Promise<string> {
    const fileBuffer = fs.readFileSync(imagePath);
    const fileName = path.basename(imagePath);
    const ext = path.extname(imagePath).toLowerCase();

    const mimeTypes: Record<string, string> = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
    };
    const mimeType = mimeTypes[ext] || "application/octet-stream";

    // Use native FormData (available in Node 22+)
    const formData = new FormData();
    const blob = new Blob([fileBuffer], { type: mimeType });
    formData.append("file", blob, fileName);

    const response = await fetch(IPFS_UPLOAD_URL, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Image upload failed: ${response.statusText}`);
    }

    const result = (await response.json()) as any;
    return result.imageUri || result.uri;
  }

  /**
   * Upload an image from URL to pump.fun IPFS
   */
  async uploadImageFromUrl(imageUrl: string): Promise<string> {
    // Fetch the image
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.statusText}`);
    }

    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
    const urlPath = new URL(imageUrl).pathname;
    const ext = path.extname(urlPath).toLowerCase() || ".png";
    const fileName = `token${ext}`;

    const mimeTypes: Record<string, string> = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
    };
    const mimeType = mimeTypes[ext] || "image/png";

    // Use native FormData (available in Node 22+)
    const formData = new FormData();
    const blob = new Blob([imageBuffer], { type: mimeType });
    formData.append("file", blob, fileName);

    const response = await fetch(IPFS_UPLOAD_URL, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Image upload failed: ${response.statusText}`);
    }

    const result = (await response.json()) as any;
    return result.imageUri || result.uri;
  }

  /**
   * Upload token metadata to pump.fun IPFS
   */
  async uploadMetadata(metadata: TokenMetadata): Promise<string> {
    const metadataJson: Record<string, string> = {
      name: metadata.name,
      symbol: metadata.symbol,
      description: metadata.description,
    };

    if (metadata.image) {
      metadataJson.image = metadata.image;
    }
    if (metadata.twitter) {
      metadataJson.twitter = metadata.twitter;
    }
    if (metadata.telegram) {
      metadataJson.telegram = metadata.telegram;
    }
    if (metadata.website) {
      metadataJson.website = metadata.website;
    }

    const response = await fetch(IPFS_UPLOAD_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(metadataJson),
    });

    if (!response.ok) {
      throw new Error(`Metadata upload failed: ${response.statusText}`);
    }

    const result = (await response.json()) as any;
    return result.metadataUri || result.uri;
  }

  // ==========================================================================
  // FULL TOKEN LAUNCH
  // ==========================================================================

  /**
   * Launch a new token on pump.fun with automatic metadata upload
   * Uses pumpportal.fun API for reliable transaction building
   */
  async launchToken(
    creator: Keypair,
    metadata: TokenMetadata,
    options?: {
      imageUrl?: string;
      imagePath?: string;
      initialBuySol?: number;
      isMayhemMode?: boolean;
    },
  ): Promise<TokenLaunchResult> {
    this.logger.info(`[PumpFun] Launching token: ${metadata.name} ($${metadata.symbol})`);

    // Step 1: Upload image if provided
    let imageUri: string | undefined;
    if (options?.imagePath) {
      this.logger.info(`[PumpFun] Uploading image from file: ${options.imagePath}`);
      imageUri = await this.uploadImage(options.imagePath);
      this.logger.info(`[PumpFun] Image uploaded: ${imageUri}`);
    } else if (options?.imageUrl) {
      this.logger.info(`[PumpFun] Uploading image from URL: ${options.imageUrl}`);
      imageUri = await this.uploadImageFromUrl(options.imageUrl);
      this.logger.info(`[PumpFun] Image uploaded: ${imageUri}`);
    }

    // Step 2: Upload metadata
    const metadataWithImage: TokenMetadata = {
      ...metadata,
      image: imageUri || metadata.image,
    };
    this.logger.info(`[PumpFun] Uploading metadata...`);
    let metadataUri: string;
    try {
      metadataUri = await this.uploadMetadata(metadataWithImage);
    } catch {
      // Fallback to image URI if metadata upload fails
      metadataUri = imageUri || metadata.image || "";
    }
    this.logger.info(`[PumpFun] Metadata URI: ${metadataUri}`);

    // Step 3: Generate mint keypair
    const mintKeypair = Keypair.generate();
    const [bondingCurve] = getBondingCurvePDA(mintKeypair.publicKey);

    this.logger.info(`[PumpFun] Mint address: ${mintKeypair.publicKey.toBase58()}`);
    this.logger.info(`[PumpFun] Bonding curve: ${bondingCurve.toBase58()}`);

    // Step 4: Get transaction from pumpportal API
    this.logger.info(`[PumpFun] Fetching transaction from API...`);
    const createResponse = await fetch(PUMPPORTAL_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicKey: creator.publicKey.toBase58(),
        action: "create",
        tokenMetadata: {
          name: metadata.name,
          symbol: metadata.symbol.toUpperCase().replace("$", ""),
          uri: metadataUri,
        },
        mint: mintKeypair.publicKey.toBase58(),
        denominatedInSol: "true",
        amount: options?.initialBuySol || 0,
        slippage: 10,
        priorityFee: 0.0005,
        pool: "pump",
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      throw new Error(`PumpPortal API error: ${createResponse.status} - ${errorText}`);
    }

    const txData = await createResponse.arrayBuffer();
    const tx = VersionedTransaction.deserialize(Buffer.from(txData));

    // Step 5: Sign and send
    this.logger.info(`[PumpFun] Signing and sending transaction...`);
    tx.sign([creator, mintKeypair]);

    const signature = await this.connection.sendTransaction(tx, {
      skipPreflight: false,
      preflightCommitment: "confirmed",
    });

    this.logger.info(`[PumpFun] Confirming transaction: ${signature}`);
    await this.connection.confirmTransaction(signature, "confirmed");

    this.logger.info(`[PumpFun] Transaction confirmed: ${signature}`);

    return {
      mint: mintKeypair.publicKey,
      bondingCurve,
      signature,
      tokenUrl: `https://pump.fun/${mintKeypair.publicKey.toBase58()}`,
      metadataUri,
    };
  }

  /**
   * Execute a buy on an existing token
   */
  async executeBuy(
    user: Keypair,
    mint: PublicKey,
    solAmount: number,
    slippageBps: number = 500,
  ): Promise<string> {
    const curve = await this.getBondingCurve(mint);
    if (!curve) {
      throw new Error("Bonding curve not found");
    }
    if (curve.complete) {
      throw new Error("Bonding curve is complete - use PumpSwap");
    }

    const solLamports = new BN(solAmount * LAMPORTS_PER_SOL);
    const quote = calculateBuyTokens(curve, solLamports);
    const maxQuoteCost = solLamports.mul(new BN(10000 + slippageBps)).div(new BN(10000));

    const tx = await this.createBuyTx({
      mint,
      user: user.publicKey,
      amount: quote.outputAmount,
      maxQuoteCost,
    });

    tx.recentBlockhash = (await this.connection.getLatestBlockhash()).blockhash;
    tx.feePayer = user.publicKey;

    const signature = await sendAndConfirmTransaction(this.connection, tx, [user], {
      commitment: "confirmed",
    });

    return signature;
  }

  /**
   * Execute a sell on an existing token
   */
  async executeSell(
    user: Keypair,
    mint: PublicKey,
    tokenAmount: BN,
    slippageBps: number = 500,
  ): Promise<string> {
    const curve = await this.getBondingCurve(mint);
    if (!curve) {
      throw new Error("Bonding curve not found");
    }
    if (curve.complete) {
      throw new Error("Bonding curve is complete - use PumpSwap");
    }

    const quote = calculateSellTokens(curve, tokenAmount);
    const minQuoteOut = quote.outputAmount.mul(new BN(10000 - slippageBps)).div(new BN(10000));

    const tx = await this.createSellTx({
      mint,
      user: user.publicKey,
      amount: tokenAmount,
      minQuoteOut,
    });

    tx.recentBlockhash = (await this.connection.getLatestBlockhash()).blockhash;
    tx.feePayer = user.publicKey;

    const signature = await sendAndConfirmTransaction(this.connection, tx, [user], {
      commitment: "confirmed",
    });

    return signature;
  }
}

export default PumpFunService;
