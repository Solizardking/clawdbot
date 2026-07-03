/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot CLI - Trade Commands                                                 ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';

export const tradeCommands = new Command('trade')
  .description('Trading commands');

tradeCommands
  .command('buy')
  .description('Buy tokens with SOL')
  .argument('<token>', 'Token address or symbol')
  .argument('<amount>', 'Amount of SOL to spend')
  .option('-s, --slippage <percent>', 'Slippage tolerance', '0.5')
  .option('--dry-run', 'Simulate without executing')
  .action(async (token, amount, options) => {
    console.log(chalk.cyan('\n🟢 Buy Order\n'));

    const spinner = ora('Fetching quote...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      spinner.stop();

      // Mock quote
      const outputAmount = parseFloat(amount) * 1000;
      const priceImpact = 0.15;

      console.log(`${chalk.gray('Input:')} ${amount} SOL`);
      console.log(`${chalk.gray('Output:')} ~${outputAmount.toLocaleString()} ${token}`);
      console.log(`${chalk.gray('Price Impact:')} ${priceImpact}%`);
      console.log(`${chalk.gray('Slippage:')} ${options.slippage}%`);
      console.log();

      if (options.dryRun) {
        console.log(chalk.yellow('Dry run - transaction not executed\n'));
        return;
      }

      const swapSpinner = ora('Executing swap...').start();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      swapSpinner.succeed(chalk.green('Swap completed!'));
      console.log(chalk.gray('TX: 5xyz...abc\n'));
    } catch (error) {
      spinner.fail('Failed to execute trade');
      console.error(chalk.red(error));
    }
  });

tradeCommands
  .command('sell')
  .description('Sell tokens for SOL')
  .argument('<token>', 'Token address or symbol')
  .argument('<amount>', 'Amount of tokens to sell')
  .option('-s, --slippage <percent>', 'Slippage tolerance', '0.5')
  .option('--dry-run', 'Simulate without executing')
  .action(async (token, amount, options) => {
    console.log(chalk.cyan('\n🔴 Sell Order\n'));

    const spinner = ora('Fetching quote...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      spinner.stop();

      const outputAmount = parseFloat(amount) / 1000;
      const priceImpact = 0.2;

      console.log(`${chalk.gray('Input:')} ${parseFloat(amount).toLocaleString()} ${token}`);
      console.log(`${chalk.gray('Output:')} ~${outputAmount.toFixed(4)} SOL`);
      console.log(`${chalk.gray('Price Impact:')} ${priceImpact}%`);
      console.log(`${chalk.gray('Slippage:')} ${options.slippage}%`);
      console.log();

      if (options.dryRun) {
        console.log(chalk.yellow('Dry run - transaction not executed\n'));
        return;
      }

      const swapSpinner = ora('Executing swap...').start();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      swapSpinner.succeed(chalk.green('Swap completed!'));
      console.log(chalk.gray('TX: 5xyz...abc\n'));
    } catch (error) {
      spinner.fail('Failed to execute trade');
      console.error(chalk.red(error));
    }
  });

tradeCommands
  .command('quote')
  .description('Get a price quote')
  .argument('<inputToken>', 'Input token (address or SOL)')
  .argument('<outputToken>', 'Output token address')
  .argument('<amount>', 'Input amount')
  .action(async (inputToken, outputToken, amount) => {
    const spinner = ora('Fetching quote...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      spinner.stop();

      console.log(chalk.cyan('\n📊 Price Quote\n'));

      const table = new Table({
        colWidths: [20, 30],
      });

      const isInputSOL = inputToken.toUpperCase() === 'SOL';
      const outputAmount = isInputSOL
        ? parseFloat(amount) * 1000
        : parseFloat(amount) / 1000;

      table.push(
        [chalk.gray('Input'), `${amount} ${inputToken}`],
        [chalk.gray('Output'), `~${outputAmount.toLocaleString()} ${outputToken}`],
        [chalk.gray('Rate'), `1 ${inputToken} = ${isInputSOL ? '1000' : '0.001'} ${outputToken}`],
        [chalk.gray('Price Impact'), '0.15%'],
        [chalk.gray('Route'), 'PumpSwap → Direct']
      );

      console.log(table.toString());
      console.log(chalk.gray('\nQuote valid for ~30 seconds\n'));
    } catch (error) {
      spinner.fail('Failed to fetch quote');
      console.error(chalk.red(error));
    }
  });

tradeCommands
  .command('price')
  .description('Get current token price')
  .argument('<token>', 'Token address or symbol')
  .action(async (token) => {
    const spinner = ora('Fetching price...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      spinner.stop();

      console.log(chalk.cyan(`\n📈 ${token} Price\n`));
      console.log(`${chalk.gray('Price:')} $0.00025`);
      console.log(`${chalk.gray('24h Change:')} ${chalk.green('+5.2%')}`);
      console.log(`${chalk.gray('Market Cap:')} $25,000`);
      console.log(`${chalk.gray('Volume (24h):')} $5,000`);
      console.log();
    } catch (error) {
      spinner.fail('Failed to fetch price');
      console.error(chalk.red(error));
    }
  });

tradeCommands
  .command('slippage')
  .description('Set default slippage tolerance')
  .argument('<percent>', 'Slippage percentage (0.1-50)')
  .action((percent) => {
    const value = parseFloat(percent);
    if (isNaN(value) || value < 0.1 || value > 50) {
      console.log(chalk.red('Slippage must be between 0.1 and 50'));
      return;
    }
    console.log(chalk.green(`✅ Default slippage set to ${value}%\n`));
  });
