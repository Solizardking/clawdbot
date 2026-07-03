/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot CLI - NFT Commands                                                   ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { input, confirm } from '@inquirer/prompts';

export const nftCommands = new Command('nft')
  .description('NFT commands');

nftCommands
  .command('deploy')
  .description('Deploy a new NFT collection')
  .option('-n, --name <name>', 'Collection name')
  .option('-s, --symbol <symbol>', 'Collection symbol')
  .option('-u, --uri <uri>', 'Collection metadata URI')
  .option('-r, --royalty <percent>', 'Royalty percentage', '5')
  .option('-i, --interactive', 'Use interactive mode')
  .action(async (options) => {
    let name = options.name;
    let symbol = options.symbol;
    let uri = options.uri;
    let royalty = options.royalty;

    if (options.interactive || !name || !symbol) {
      console.log(chalk.cyan('\n📦 Deploy NFT Collection\n'));

      if (!name) {
        name = await input({
          message: 'Collection name:',
          validate: (v) => (v.length > 0 && v.length <= 32 ? true : 'Must be 1-32 chars'),
        });
      }

      if (!symbol) {
        symbol = await input({
          message: 'Collection symbol:',
          validate: (v) => (v.length > 0 && v.length <= 10 ? true : 'Must be 1-10 chars'),
        });
      }

      if (!uri) {
        uri = await input({
          message: 'Metadata URI (optional):',
        });
      }

      if (!options.royalty) {
        royalty = await input({
          message: 'Royalty percentage (0-100):',
          default: '5',
          validate: (v) => {
            const n = parseFloat(v);
            return !isNaN(n) && n >= 0 && n <= 100 ? true : 'Must be 0-100';
          },
        });
      }
    }

    console.log(chalk.cyan('\n📦 Collection Summary\n'));

    const table = new Table({
      colWidths: [15, 35],
    });

    table.push(
      [chalk.gray('Name'), name],
      [chalk.gray('Symbol'), symbol.toUpperCase()],
      [chalk.gray('URI'), uri || 'Not set'],
      [chalk.gray('Royalty'), `${royalty}%`],
      [chalk.gray('Est. Cost'), '~0.01 SOL']
    );

    console.log(table.toString());
    console.log();

    const confirmed = await confirm({
      message: 'Deploy collection?',
    });

    if (!confirmed) {
      console.log(chalk.yellow('Deployment cancelled\n'));
      return;
    }

    const spinner = ora('Deploying collection...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 2500));

      const mockAddress = 'Col' + Math.random().toString(36).substring(2, 10);

      spinner.succeed(chalk.green('Collection deployed!'));
      console.log();
      console.log(`${chalk.gray('Collection Address:')} ${mockAddress}`);
      console.log(`${chalk.gray('Explorer:')} https://solscan.io/token/${mockAddress}`);
      console.log();
    } catch (error) {
      spinner.fail('Deployment failed');
      console.error(chalk.red(error));
    }
  });

nftCommands
  .command('mint')
  .description('Mint an NFT to a collection')
  .argument('<collection>', 'Collection address')
  .option('-n, --name <name>', 'NFT name')
  .option('-u, --uri <uri>', 'NFT metadata URI')
  .option('-r, --recipient <address>', 'Recipient address (defaults to self)')
  .action(async (collection, options) => {
    console.log(chalk.cyan('\n🎨 Mint NFT\n'));

    let name = options.name;
    let uri = options.uri;

    if (!name) {
      name = await input({
        message: 'NFT name:',
        validate: (v) => (v.length > 0 ? true : 'Required'),
      });
    }

    if (!uri) {
      uri = await input({
        message: 'Metadata URI:',
        validate: (v) => (v.startsWith('http') || v.startsWith('ipfs://') ? true : 'Invalid URI'),
      });
    }

    const table = new Table({
      colWidths: [15, 40],
    });

    table.push(
      [chalk.gray('Collection'), collection],
      [chalk.gray('Name'), name],
      [chalk.gray('URI'), uri],
      [chalk.gray('Recipient'), options.recipient || 'Self']
    );

    console.log(table.toString());
    console.log();

    const confirmed = await confirm({
      message: 'Mint NFT?',
    });

    if (!confirmed) {
      console.log(chalk.yellow('Mint cancelled\n'));
      return;
    }

    const spinner = ora('Minting NFT...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const mockMint = 'NFT' + Math.random().toString(36).substring(2, 10);

      spinner.succeed(chalk.green('NFT minted!'));
      console.log();
      console.log(`${chalk.gray('NFT Address:')} ${mockMint}`);
      console.log(`${chalk.gray('Explorer:')} https://solscan.io/token/${mockMint}`);
      console.log();
    } catch (error) {
      spinner.fail('Mint failed');
      console.error(chalk.red(error));
    }
  });

nftCommands
  .command('collections')
  .alias('ls')
  .description('List your NFT collections')
  .action(async () => {
    const spinner = ora('Fetching collections...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const table = new Table({
        head: [
          chalk.cyan('Name'),
          chalk.cyan('Symbol'),
          chalk.cyan('Items'),
          chalk.cyan('Address'),
        ],
        colWidths: [20, 10, 10, 20],
      });

      // Mock data
      table.push(
        ['Vibe Punks', 'VPUNK', '100', 'Col1...xyz'],
        ['Test Collection', 'TEST', '10', 'Col2...abc']
      );

      spinner.stop();
      console.log(chalk.cyan('\n📋 Your Collections\n'));
      console.log(table.toString());
      console.log();
    } catch (error) {
      spinner.fail('Failed to fetch');
      console.error(chalk.red(error));
    }
  });

nftCommands
  .command('owned')
  .description('List NFTs you own')
  .option('-c, --collection <address>', 'Filter by collection')
  .action(async (options) => {
    const spinner = ora('Fetching NFTs...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const table = new Table({
        head: [
          chalk.cyan('Name'),
          chalk.cyan('Collection'),
          chalk.cyan('Address'),
        ],
        colWidths: [25, 15, 20],
      });

      // Mock data
      table.push(
        ['Vibe Punk #42', 'VPUNK', 'NFT1...xyz'],
        ['Vibe Punk #99', 'VPUNK', 'NFT2...abc'],
        ['Test NFT #1', 'TEST', 'NFT3...def']
      );

      spinner.stop();
      console.log(chalk.cyan('\n🖼️ Your NFTs\n'));
      console.log(table.toString());
      console.log();
    } catch (error) {
      spinner.fail('Failed to fetch');
      console.error(chalk.red(error));
    }
  });

nftCommands
  .command('info')
  .description('Get NFT details')
  .argument('<address>', 'NFT address')
  .action(async (address) => {
    const spinner = ora('Fetching info...').start();

    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      spinner.stop();

      console.log(chalk.cyan('\n🖼️ NFT Details\n'));

      const table = new Table({
        colWidths: [15, 40],
      });

      table.push(
        [chalk.gray('Name'), 'Vibe Punk #42'],
        [chalk.gray('Collection'), 'Vibe Punks'],
        [chalk.gray('Address'), address],
        [chalk.gray('Owner'), 'Owner...xyz'],
        [chalk.gray('Royalty'), '5%'],
        [chalk.gray('Attributes'), 'Background: Blue, Eyes: Laser']
      );

      console.log(table.toString());
      console.log();
    } catch (error) {
      spinner.fail('Failed to fetch');
      console.error(chalk.red(error));
    }
  });
