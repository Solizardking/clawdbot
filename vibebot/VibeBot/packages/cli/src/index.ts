#!/usr/bin/env node
/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot CLI                                                                  ║
 * ║  Terminal interface for Solana trading and token operations                  ║
 * ║                                                                               ║
 * ║  Designed for use with Termius, SSH, and tmux                                ║
 * ║  🎵 Your Solana Trading & Launch Companion                                    ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Command } from 'commander';
import chalk from 'chalk';
import figlet from 'figlet';
import { config } from 'dotenv';
import { startInteractiveMode } from './interactive.js';
import { walletCommands } from './commands/wallet.js';
import { tradeCommands } from './commands/trade.js';
import { launchCommands } from './commands/launch.js';
import { nftCommands } from './commands/nft.js';
import { aiCommands } from './commands/ai.js';

// Load environment variables
config();

// ═══════════════════════════════════════════════════════════════════════════════
// ASCII Banner
// ═══════════════════════════════════════════════════════════════════════════════

function displayBanner(): void {
  console.log(
    chalk.cyan(
      figlet.textSync('VibeBot', {
        font: 'Standard',
        horizontalLayout: 'default',
        verticalLayout: 'default',
      })
    )
  );
  console.log(chalk.gray('═'.repeat(60)));
  console.log(chalk.cyan('  🎵 Solana Trading & Launch Companion'));
  console.log(chalk.gray('  Terminal Interface for Termius/SSH/tmux'));
  console.log(chalk.gray('═'.repeat(60)));
  console.log();
}

// ═══════════════════════════════════════════════════════════════════════════════
// CLI Program Setup
// ═══════════════════════════════════════════════════════════════════════════════

const program = new Command();

program
  .name('vibebot')
  .description('VibeBot CLI - Solana Trading & Launch Companion')
  .version('1.0.0')
  .option('-i, --interactive', 'Start interactive mode')
  .option('-q, --quiet', 'Suppress banner output');

// Register command groups
program.addCommand(walletCommands);
program.addCommand(tradeCommands);
program.addCommand(launchCommands);
program.addCommand(nftCommands);
program.addCommand(aiCommands);

// Interactive mode (default if no command)
program
  .command('interactive', { isDefault: true })
  .description('Start interactive terminal mode')
  .action(async () => {
    displayBanner();
    await startInteractiveMode();
  });

// Status command
program
  .command('status')
  .description('Show current VibeBot status')
  .action(async () => {
    displayBanner();
    console.log(chalk.yellow('📊 VibeBot Status'));
    console.log(chalk.gray('─'.repeat(40)));
    console.log(`${chalk.gray('Network:')} ${chalk.green('Mainnet')}`);
    console.log(`${chalk.gray('Wallet:')} ${chalk.red('Not connected')}`);
    console.log(`${chalk.gray('AI Agent:')} ${chalk.green('Ready')}`);
    console.log();
  });

// ═══════════════════════════════════════════════════════════════════════════════
// Main Entry Point
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

main();
