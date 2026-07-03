/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Interactive Mode                                                     ║
 * ║  REPL-style interface for terminal users                                      ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { select, input, confirm } from '@inquirer/prompts';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { shortenAddress } from '@vibebot/core';

// ═══════════════════════════════════════════════════════════════════════════════
// Session State
// ═══════════════════════════════════════════════════════════════════════════════

interface CLISession {
  walletConnected: boolean;
  walletAddress?: string;
  network: 'mainnet' | 'devnet';
  slippage: number;
  aiEnabled: boolean;
}

let session: CLISession = {
  walletConnected: false,
  network: 'mainnet',
  slippage: 0.5,
  aiEnabled: true,
};

// ═══════════════════════════════════════════════════════════════════════════════
// Menu Definitions
// ═══════════════════════════════════════════════════════════════════════════════

type MenuChoice = {
  name: string;
  value: string;
  description?: string;
};

const MAIN_MENU_CONNECTED: MenuChoice[] = [
  { name: '💰 Wallet', value: 'wallet', description: 'Manage your wallet' },
  { name: '📊 Trade', value: 'trade', description: 'Swap tokens' },
  { name: '🚀 Launch Token', value: 'launch', description: 'Create new tokens' },
  { name: '🎨 NFTs', value: 'nft', description: 'Manage NFT collections' },
  { name: '🤖 AI Agent', value: 'ai', description: 'Chat with AI assistant' },
  { name: '⚙️  Settings', value: 'settings', description: 'Configure preferences' },
  { name: '❌ Exit', value: 'exit', description: 'Exit VibeBot' },
];

const MAIN_MENU_DISCONNECTED: MenuChoice[] = [
  { name: '🔗 Connect Wallet', value: 'connect', description: 'Connect your wallet' },
  { name: '🤖 AI Agent', value: 'ai', description: 'Chat with AI assistant' },
  { name: '⚙️  Settings', value: 'settings', description: 'Configure preferences' },
  { name: '❓ Help', value: 'help', description: 'Show help information' },
  { name: '❌ Exit', value: 'exit', description: 'Exit VibeBot' },
];

// ═══════════════════════════════════════════════════════════════════════════════
// Interactive Mode Entry Point
// ═══════════════════════════════════════════════════════════════════════════════

export async function startInteractiveMode(): Promise<void> {
  console.log(chalk.green('Welcome to VibeBot Interactive Mode!'));
  console.log(chalk.gray('Use arrow keys to navigate, Enter to select, Ctrl+C to exit\n'));

  let running = true;

  while (running) {
    try {
      const menu = session.walletConnected ? MAIN_MENU_CONNECTED : MAIN_MENU_DISCONNECTED;

      const choice = await select({
        message: chalk.cyan('What would you like to do?'),
        choices: menu,
      });

      switch (choice) {
        case 'connect':
          await handleConnect();
          break;
        case 'wallet':
          await handleWallet();
          break;
        case 'trade':
          await handleTrade();
          break;
        case 'launch':
          await handleLaunch();
          break;
        case 'nft':
          await handleNFT();
          break;
        case 'ai':
          await handleAI();
          break;
        case 'settings':
          await handleSettings();
          break;
        case 'help':
          displayHelp();
          break;
        case 'exit':
          running = await confirmExit();
          break;
      }
    } catch (error) {
      // Handle Ctrl+C gracefully
      if ((error as any)?.name === 'ExitPromptError') {
        running = false;
        console.log(chalk.yellow('\n👋 Goodbye!'));
      } else {
        console.error(chalk.red('Error:'), error);
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Handler Functions
// ═══════════════════════════════════════════════════════════════════════════════

async function handleConnect(): Promise<void> {
  console.log(chalk.cyan('\n🔗 Connect Wallet\n'));

  const method = await select({
    message: 'Choose connection method:',
    choices: [
      { name: '🔑 Import Private Key', value: 'privatekey' },
      { name: '📝 Import Seed Phrase', value: 'seedphrase' },
      { name: '📲 Generate New Wallet', value: 'generate' },
      { name: '◀️  Back', value: 'back' },
    ],
  });

  if (method === 'back') return;

  const spinner = ora('Connecting wallet...').start();

  try {
    // Simulate wallet connection
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Mock connected wallet
    session.walletConnected = true;
    session.walletAddress = 'ViBe' + Math.random().toString(36).substring(2, 10) + 'Wallet';

    spinner.succeed(chalk.green(`Wallet connected: ${shortenAddress(session.walletAddress)}`));
  } catch (error) {
    spinner.fail(chalk.red('Failed to connect wallet'));
    console.error(error);
  }
}

async function handleWallet(): Promise<void> {
  const action = await select({
    message: chalk.cyan('💰 Wallet Options'),
    choices: [
      { name: '💵 Check Balance', value: 'balance' },
      { name: '📤 Send SOL', value: 'send' },
      { name: '📥 Receive (Show Address)', value: 'receive' },
      { name: '📜 Transaction History', value: 'history' },
      { name: '🔌 Disconnect', value: 'disconnect' },
      { name: '◀️  Back', value: 'back' },
    ],
  });

  switch (action) {
    case 'balance':
      await showBalance();
      break;
    case 'send':
      await sendSOL();
      break;
    case 'receive':
      showReceiveAddress();
      break;
    case 'history':
      await showHistory();
      break;
    case 'disconnect':
      await disconnect();
      break;
  }
}

async function showBalance(): Promise<void> {
  const spinner = ora('Fetching balance...').start();
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Mock balance data
  const table = new Table({
    head: [chalk.cyan('Token'), chalk.cyan('Balance'), chalk.cyan('USD Value')],
    colWidths: [15, 20, 15],
  });

  table.push(
    ['SOL', '12.5 SOL', '$2,125.00'],
    ['USDC', '500.00 USDC', '$500.00'],
    ['BONK', '1,000,000 BONK', '$25.00']
  );

  spinner.stop();
  console.log(chalk.green('\n💵 Wallet Balance\n'));
  console.log(table.toString());
  console.log(chalk.gray(`\nTotal: $2,650.00\n`));
}

async function sendSOL(): Promise<void> {
  const recipient = await input({
    message: 'Recipient address:',
    validate: (value) => (value.length >= 32 ? true : 'Invalid address'),
  });

  const amount = await input({
    message: 'Amount (SOL):',
    validate: (value) => (!isNaN(parseFloat(value)) && parseFloat(value) > 0 ? true : 'Invalid amount'),
  });

  const confirmed = await confirm({
    message: `Send ${amount} SOL to ${shortenAddress(recipient)}?`,
  });

  if (confirmed) {
    const spinner = ora('Sending transaction...').start();
    await new Promise((resolve) => setTimeout(resolve, 2000));
    spinner.succeed(chalk.green('Transaction sent successfully!'));
    console.log(chalk.gray('TX: 5xyz...abc\n'));
  }
}

function showReceiveAddress(): void {
  console.log(chalk.cyan('\n📥 Your Wallet Address\n'));
  console.log(chalk.white(session.walletAddress));
  console.log(chalk.gray('\nShare this address to receive SOL or tokens\n'));
}

async function showHistory(): Promise<void> {
  const spinner = ora('Fetching history...').start();
  await new Promise((resolve) => setTimeout(resolve, 1000));

  const table = new Table({
    head: [chalk.cyan('Type'), chalk.cyan('Amount'), chalk.cyan('Time')],
    colWidths: [15, 25, 20],
  });

  table.push(
    [chalk.green('Received'), '+2.5 SOL', '2 hours ago'],
    [chalk.red('Sent'), '-1.0 SOL', '1 day ago'],
    [chalk.blue('Swap'), 'SOL → BONK', '2 days ago']
  );

  spinner.stop();
  console.log(chalk.green('\n📜 Recent Transactions\n'));
  console.log(table.toString());
  console.log();
}

async function disconnect(): Promise<void> {
  const confirmed = await confirm({
    message: 'Disconnect wallet?',
  });

  if (confirmed) {
    session.walletConnected = false;
    session.walletAddress = undefined;
    console.log(chalk.yellow('🔌 Wallet disconnected\n'));
  }
}

async function handleTrade(): Promise<void> {
  const action = await select({
    message: chalk.cyan('📊 Trading'),
    choices: [
      { name: '🟢 Buy Token', value: 'buy' },
      { name: '🔴 Sell Token', value: 'sell' },
      { name: '📊 Get Quote', value: 'quote' },
      { name: '📈 View Charts', value: 'charts' },
      { name: '◀️  Back', value: 'back' },
    ],
  });

  if (action === 'back') return;

  if (action === 'buy' || action === 'sell') {
    const token = await input({
      message: 'Token address or symbol:',
    });

    const amount = await input({
      message: `Amount to ${action}:`,
      validate: (value) => (!isNaN(parseFloat(value)) ? true : 'Invalid amount'),
    });

    const spinner = ora('Fetching quote...').start();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    spinner.stop();

    console.log(chalk.cyan('\n📊 Swap Quote\n'));
    console.log(`${chalk.gray('Input:')} ${amount} ${action === 'buy' ? 'SOL' : token}`);
    console.log(`${chalk.gray('Output:')} ~${(parseFloat(amount) * 1000).toFixed(2)} ${action === 'buy' ? token : 'SOL'}`);
    console.log(`${chalk.gray('Price Impact:')} 0.15%`);
    console.log(`${chalk.gray('Slippage:')} ${session.slippage}%\n`);

    const confirmed = await confirm({
      message: 'Execute swap?',
    });

    if (confirmed) {
      const swapSpinner = ora('Executing swap...').start();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      swapSpinner.succeed(chalk.green('Swap completed!'));
    }
  }
}

async function handleLaunch(): Promise<void> {
  const action = await select({
    message: chalk.cyan('🚀 Token Launch'),
    choices: [
      { name: '🆕 Launch New Token', value: 'new' },
      { name: '📋 My Tokens', value: 'mytokens' },
      { name: '📈 Bonding Curve Info', value: 'info' },
      { name: '◀️  Back', value: 'back' },
    ],
  });

  if (action === 'back') return;

  if (action === 'new') {
    const name = await input({
      message: 'Token name:',
      validate: (v) => (v.length > 0 && v.length <= 32 ? true : 'Name must be 1-32 characters'),
    });

    const symbol = await input({
      message: 'Token symbol:',
      validate: (v) => (v.length > 0 && v.length <= 10 ? true : 'Symbol must be 1-10 characters'),
    });

    const supply = await input({
      message: 'Total supply:',
      default: '1000000000',
      validate: (v) => (!isNaN(parseFloat(v)) && parseFloat(v) > 0 ? true : 'Invalid supply'),
    });

    console.log(chalk.cyan('\n🚀 Token Launch Summary\n'));
    console.log(`${chalk.gray('Name:')} ${name}`);
    console.log(`${chalk.gray('Symbol:')} $${symbol.toUpperCase()}`);
    console.log(`${chalk.gray('Supply:')} ${parseFloat(supply).toLocaleString()}\n`);

    const confirmed = await confirm({
      message: 'Launch token?',
    });

    if (confirmed) {
      const spinner = ora('Launching token...').start();
      await new Promise((resolve) => setTimeout(resolve, 3000));
      spinner.succeed(chalk.green('Token launched successfully!'));
      console.log(chalk.gray('Token Address: ViBeTokenMint...xyz\n'));
    }
  }
}

async function handleNFT(): Promise<void> {
  const action = await select({
    message: chalk.cyan('🎨 NFT Studio'),
    choices: [
      { name: '📦 Deploy Collection', value: 'deploy' },
      { name: '🎨 Mint NFT', value: 'mint' },
      { name: '📋 My Collections', value: 'collections' },
      { name: '◀️  Back', value: 'back' },
    ],
  });

  if (action === 'back') return;

  console.log(chalk.yellow(`\n${action} - Coming soon!\n`));
}

async function handleAI(): Promise<void> {
  console.log(chalk.cyan('\n🤖 AI Agent\n'));
  console.log(chalk.gray('Type your message or question. Type "exit" to return to menu.\n'));

  let chatting = true;

  while (chatting) {
    const message = await input({
      message: chalk.cyan('You:'),
    });

    if (message.toLowerCase() === 'exit') {
      chatting = false;
      continue;
    }

    const spinner = ora('Thinking...').start();
    await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 1000));
    spinner.stop();

    // Mock AI response
    const responses = [
      "I can help you with Solana development, trading strategies, and code execution!",
      "That's an interesting question. Let me think about that...",
      "I can execute Python or JavaScript code in a sandbox. Would you like me to demonstrate?",
      "I can query on-chain data for you. What would you like to know?",
    ];
    const response = responses[Math.floor(Math.random() * responses.length)];

    console.log(chalk.green(`\nAI: ${response}\n`));
  }
}

async function handleSettings(): Promise<void> {
  const action = await select({
    message: chalk.cyan('⚙️ Settings'),
    choices: [
      { name: `⚡ Slippage (${session.slippage}%)`, value: 'slippage' },
      { name: `🌐 Network (${session.network})`, value: 'network' },
      { name: `🤖 AI (${session.aiEnabled ? 'Enabled' : 'Disabled'})`, value: 'ai' },
      { name: '◀️  Back', value: 'back' },
    ],
  });

  switch (action) {
    case 'slippage':
      const newSlippage = await input({
        message: 'Enter slippage percentage (0.1-50):',
        default: session.slippage.toString(),
        validate: (v) => {
          const n = parseFloat(v);
          return !isNaN(n) && n >= 0.1 && n <= 50 ? true : 'Must be 0.1-50';
        },
      });
      session.slippage = parseFloat(newSlippage);
      console.log(chalk.green(`✅ Slippage set to ${session.slippage}%\n`));
      break;

    case 'network':
      session.network = session.network === 'mainnet' ? 'devnet' : 'mainnet';
      console.log(chalk.green(`✅ Network switched to ${session.network}\n`));
      break;

    case 'ai':
      session.aiEnabled = !session.aiEnabled;
      console.log(chalk.green(`✅ AI ${session.aiEnabled ? 'enabled' : 'disabled'}\n`));
      break;
  }
}

function displayHelp(): void {
  console.log(chalk.cyan('\n❓ VibeBot Help\n'));
  console.log(chalk.white('VibeBot is your Solana trading and launch companion.\n'));
  console.log(chalk.yellow('Features:'));
  console.log('  💰 Wallet - Connect and manage your Solana wallet');
  console.log('  📊 Trade - Swap tokens across DEXs');
  console.log('  🚀 Launch - Create tokens with bonding curves');
  console.log('  🎨 NFTs - Deploy collections and mint NFTs');
  console.log('  🤖 AI - Chat with an AI assistant for help');
  console.log();
  console.log(chalk.yellow('CLI Commands:'));
  console.log('  vibebot wallet balance    - Check wallet balance');
  console.log('  vibebot trade buy <token> - Quick buy token');
  console.log('  vibebot ai ask "<query>"  - Ask the AI');
  console.log('  vibebot --help            - Show all commands');
  console.log();
}

async function confirmExit(): Promise<boolean> {
  const confirmed = await confirm({
    message: 'Exit VibeBot?',
    default: false,
  });

  if (confirmed) {
    console.log(chalk.yellow('\n👋 Goodbye! Happy vibing! 🎵\n'));
    return false;
  }
  return true;
}
