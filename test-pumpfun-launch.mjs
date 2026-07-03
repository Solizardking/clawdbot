#!/usr/bin/env node
/**
 * Quick test script for pump.fun token launch
 * Usage: node test-pumpfun-launch.mjs
 */

import { Keypair, Connection, LAMPORTS_PER_SOL } from '@solana/web3.js';
import fs from 'fs';
import path from 'path';

// Load .env
import { config } from 'dotenv';
config({ path: '.env' });

const IPFS_UPLOAD_URL = "https://pump.fun/api/ipfs";

async function main() {
  console.log("🚀 Pump.fun Token Launch Test\n");

  // Load wallet
  const privateKey = process.env.SOLANA_PRIVATE_KEY || process.env.WALLET_PRIVATE_KEY;
  let keypair;

  if (privateKey) {
    const bs58 = await import('bs58');
    const secretKey = bs58.default.decode(privateKey);
    keypair = Keypair.fromSecretKey(secretKey);
    console.log(`✅ Loaded wallet from env: ${keypair.publicKey.toBase58()}`);
  } else {
    const walletPath = process.env.HOME + '/.config/solana/id.json';
    if (fs.existsSync(walletPath)) {
      const walletData = JSON.parse(fs.readFileSync(walletPath, 'utf-8'));
      keypair = Keypair.fromSecretKey(Uint8Array.from(walletData));
      console.log(`✅ Loaded wallet from file: ${keypair.publicKey.toBase58()}`);
    } else {
      console.error("❌ No wallet found");
      process.exit(1);
    }
  }

  // Check RPC
  const rpcUrl = process.env.HELIUS_RPC_URL || process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  console.log(`📡 RPC: ${rpcUrl.substring(0, 50)}...`);

  const connection = new Connection(rpcUrl, 'confirmed');
  const balance = await connection.getBalance(keypair.publicKey);
  console.log(`💰 Balance: ${balance / LAMPORTS_PER_SOL} SOL\n`);

  if (balance < 0.1 * LAMPORTS_PER_SOL) {
    console.error("❌ Insufficient balance (need at least 0.1 SOL)");
    process.exit(1);
  }

  // Test metadata upload
  console.log("📤 Testing metadata upload...");

  const testMetadata = {
    name: "Test Token",
    symbol: "TEST",
    description: "Test token for pump.fun integration",
    image: "https://pub-9af07bef0b9a404f9d37dd58eb5dd90a.r2.dev/pdfs/token.png",
  };

  try {
    const response = await fetch(IPFS_UPLOAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testMetadata),
    });

    if (response.ok) {
      const result = await response.json();
      console.log(`✅ Metadata upload works!`);
      console.log(`   URI: ${result.metadataUri || result.uri}`);
    } else {
      console.log(`⚠️  Metadata upload returned: ${response.status} ${response.statusText}`);
      const text = await response.text();
      console.log(`   Response: ${text.substring(0, 200)}`);
    }
  } catch (e) {
    console.error(`❌ Metadata upload failed: ${e.message}`);
  }

  console.log("\n✅ Test complete! Wallet and RPC are configured correctly.");
  console.log("\nTo launch a real token, use the pumpfun_launch tool in the bot or run:");
  console.log(`  node --import tsx extensions/pumpfun/src/launch-cli.ts`);
}

main().catch(console.error);
