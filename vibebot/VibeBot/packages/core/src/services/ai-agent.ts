/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot AI Agent Service                                                     ║
 * ║  Claude-powered AI assistant with E2B sandbox execution                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import Anthropic from '@anthropic-ai/sdk';
import type { AgentResponse, CodeExecutionResult, ExecutionOutput } from '../types/index.js';

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface AgentConfig {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
  sandboxEnabled?: boolean;
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string | Anthropic.ContentBlock[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// System Prompt
// ═══════════════════════════════════════════════════════════════════════════════

const VIBEBOT_SYSTEM_PROMPT = `You are VibeBot AI - a helpful Solana blockchain assistant with coding capabilities.

You can help users with:
1. **Trading**: Explain swap mechanics, analyze pools, calculate price impacts
2. **Token Launches**: Guide through token creation, bonding curves, market setup
3. **NFTs**: Assist with collection deployment, minting strategies, metadata
4. **Code Execution**: Write and run Python/JavaScript in a secure sandbox
5. **Blockchain Analysis**: Fetch on-chain data, analyze transactions

When writing code:
- Use clear, well-documented code
- Execute code to verify it works
- Debug and fix errors proactively
- Explain your solutions clearly

Available tools for code execution:
- execute_python: Run Python code
- execute_javascript: Run JavaScript/Node.js code
- run_command: Run shell commands
- write_file: Create or update files
- read_file: Read file contents
- list_files: List directory contents
- install_packages: Install pip/npm packages

For Solana-specific queries, you can help users understand:
- Wallet management and balances
- Transaction structure and signing
- Program interactions
- Token economics and DeFi protocols

Be friendly, concise, and proactive. Use code examples when helpful.`;

// ═══════════════════════════════════════════════════════════════════════════════
// Tool Definitions
// ═══════════════════════════════════════════════════════════════════════════════

const AI_TOOLS: Anthropic.Tool[] = [
  {
    name: 'execute_python',
    description: 'Execute Python code in an isolated sandbox. Great for data analysis, calculations, and blockchain interactions.',
    input_schema: {
      type: 'object' as const,
      properties: {
        code: {
          type: 'string',
          description: 'The Python code to execute',
        },
      },
      required: ['code'],
    },
  },
  {
    name: 'execute_javascript',
    description: 'Execute JavaScript/Node.js code in an isolated sandbox.',
    input_schema: {
      type: 'object' as const,
      properties: {
        code: {
          type: 'string',
          description: 'The JavaScript code to execute',
        },
      },
      required: ['code'],
    },
  },
  {
    name: 'run_command',
    description: 'Run a shell command in the sandbox.',
    input_schema: {
      type: 'object' as const,
      properties: {
        command: {
          type: 'string',
          description: 'The shell command to run',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'write_file',
    description: 'Write content to a file in the sandbox.',
    input_schema: {
      type: 'object' as const,
      properties: {
        path: {
          type: 'string',
          description: 'The file path',
        },
        content: {
          type: 'string',
          description: 'The content to write',
        },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'read_file',
    description: 'Read a file from the sandbox.',
    input_schema: {
      type: 'object' as const,
      properties: {
        path: {
          type: 'string',
          description: 'The file path to read',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'solana_query',
    description: 'Query Solana blockchain data like balances, transactions, and account info.',
    input_schema: {
      type: 'object' as const,
      properties: {
        queryType: {
          type: 'string',
          enum: ['balance', 'transaction', 'account', 'token_accounts'],
          description: 'Type of query to perform',
        },
        address: {
          type: 'string',
          description: 'Wallet or account address',
        },
        signature: {
          type: 'string',
          description: 'Transaction signature (for transaction queries)',
        },
      },
      required: ['queryType'],
    },
  },
];

// ═══════════════════════════════════════════════════════════════════════════════
// AI Agent Service
// ═══════════════════════════════════════════════════════════════════════════════

export class VibeBotAgent {
  private client: Anthropic;
  private config: Required<AgentConfig>;
  private conversations: Map<string, ConversationMessage[]> = new Map();
  private sandboxExecutor?: SandboxExecutor;

  constructor(config: AgentConfig = {}) {
    this.client = new Anthropic();
    this.config = {
      model: config.model || 'claude-sonnet-4-20250514',
      maxTokens: config.maxTokens || 4096,
      temperature: config.temperature || 0.7,
      systemPrompt: config.systemPrompt || VIBEBOT_SYSTEM_PROMPT,
      sandboxEnabled: config.sandboxEnabled ?? true,
    };

    console.log('[VibeBotAgent] Initialized with model:', this.config.model);
  }

  /**
   * Set the sandbox executor for code execution
   */
  setSandboxExecutor(executor: SandboxExecutor): void {
    this.sandboxExecutor = executor;
  }

  /**
   * Chat with the AI agent
   */
  async chat(sessionId: string, message: string): Promise<AgentResponse> {
    // Get or initialize conversation history
    let history = this.conversations.get(sessionId) || [];

    // Add user message
    history.push({ role: 'user', content: message });

    const codeExecutions: AgentResponse['codeExecuted'] = [];
    const toolsUsed: string[] = [];
    let finalMessage = '';

    try {
      // Initial API call
      let response = await this.client.messages.create({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        system: this.config.systemPrompt,
        messages: history as Anthropic.MessageParam[],
        tools: this.config.sandboxEnabled ? AI_TOOLS : undefined,
      });

      // Process tool calls in a loop
      while (response.stop_reason === 'tool_use') {
        const assistantContent = response.content;
        history.push({ role: 'assistant', content: assistantContent });

        const toolResults: Anthropic.ToolResultBlockParam[] = [];

        for (const block of assistantContent) {
          if (block.type === 'tool_use') {
            console.log(`[VibeBotAgent] Using tool: ${block.name}`);
            toolsUsed.push(block.name);

            const result = await this.executeTool(
              sessionId,
              block.name,
              block.input as Record<string, unknown>
            );

            // Track code executions
            if (block.name === 'execute_python' || block.name === 'execute_javascript') {
              codeExecutions.push({
                code: (block.input as { code: string }).code,
                language: block.name === 'execute_python' ? 'python' : 'javascript',
                result: result as CodeExecutionResult,
              });
            }

            toolResults.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
            });
          }
        }

        // Add tool results
        history.push({ role: 'user', content: toolResults as any });

        // Continue conversation
        response = await this.client.messages.create({
          model: this.config.model,
          max_tokens: this.config.maxTokens,
          system: this.config.systemPrompt,
          messages: history as Anthropic.MessageParam[],
          tools: AI_TOOLS,
        });
      }

      // Extract final text response
      for (const block of response.content) {
        if (block.type === 'text') {
          finalMessage += block.text;
        }
      }

      // Save conversation
      history.push({ role: 'assistant', content: response.content });
      this.conversations.set(sessionId, history);

      return {
        message: finalMessage,
        codeExecuted: codeExecutions.length > 0 ? codeExecutions : undefined,
        toolsUsed: toolsUsed.length > 0 ? toolsUsed : undefined,
      };
    } catch (error) {
      console.error('[VibeBotAgent] Error:', error);
      return {
        message: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Execute a tool
   */
  private async executeTool(
    sessionId: string,
    toolName: string,
    input: Record<string, unknown>
  ): Promise<unknown> {
    try {
      switch (toolName) {
        case 'execute_python':
        case 'execute_javascript':
          if (!this.sandboxExecutor) {
            return { error: 'Sandbox not available' };
          }
          return await this.sandboxExecutor.executeCode(
            sessionId,
            input.code as string,
            toolName === 'execute_python' ? 'python' : 'javascript'
          );

        case 'run_command':
          if (!this.sandboxExecutor) {
            return { error: 'Sandbox not available' };
          }
          return await this.sandboxExecutor.executeCommand(
            sessionId,
            input.command as string
          );

        case 'write_file':
          if (!this.sandboxExecutor) {
            return { error: 'Sandbox not available' };
          }
          return await this.sandboxExecutor.writeFile(
            sessionId,
            input.path as string,
            input.content as string
          );

        case 'read_file':
          if (!this.sandboxExecutor) {
            return { error: 'Sandbox not available' };
          }
          return await this.sandboxExecutor.readFile(
            sessionId,
            input.path as string
          );

        case 'solana_query':
          return await this.executeSolanaQuery(
            input.queryType as string,
            input as Record<string, string>
          );

        default:
          return { error: `Unknown tool: ${toolName}` };
      }
    } catch (error) {
      console.error(`[VibeBotAgent] Tool error:`, error);
      return { error: String(error) };
    }
  }

  /**
   * Execute Solana blockchain queries
   */
  private async executeSolanaQuery(
    queryType: string,
    params: Record<string, string>
  ): Promise<unknown> {
    // This would integrate with your VibeBot service
    // Placeholder implementation
    return {
      queryType,
      params,
      note: 'Solana query integration pending',
    };
  }

  /**
   * Clear conversation history
   */
  clearHistory(sessionId: string): void {
    this.conversations.delete(sessionId);
  }

  /**
   * Get conversation history
   */
  getHistory(sessionId: string): ConversationMessage[] {
    return this.conversations.get(sessionId) || [];
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Sandbox Executor Interface
// ═══════════════════════════════════════════════════════════════════════════════

export interface SandboxExecutor {
  executeCode(sessionId: string, code: string, language: 'python' | 'javascript'): Promise<CodeExecutionResult>;
  executeCommand(sessionId: string, command: string): Promise<{ stdout: string; stderr: string; exitCode: number }>;
  writeFile(sessionId: string, path: string, content: string): Promise<{ success: boolean; path: string }>;
  readFile(sessionId: string, path: string): Promise<string>;
  listFiles(sessionId: string, path?: string): Promise<{ name: string; path: string; isDir: boolean }[]>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Singleton Instance
// ═══════════════════════════════════════════════════════════════════════════════

let agentInstance: VibeBotAgent | null = null;

export function getVibeBotAgent(config?: AgentConfig): VibeBotAgent {
  if (!agentInstance) {
    agentInstance = new VibeBotAgent(config);
  }
  return agentInstance;
}

export default VibeBotAgent;
