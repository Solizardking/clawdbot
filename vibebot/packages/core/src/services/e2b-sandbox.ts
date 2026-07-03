/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot E2B Sandbox Integration                                              ║
 * ║  Code execution sandbox using E2B                                             ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import type { SandboxExecutor } from './ai-agent.js';
import type { CodeExecutionResult } from '../types/index.js';

// ═══════════════════════════════════════════════════════════════════════════════
// E2B Sandbox Manager
// ═══════════════════════════════════════════════════════════════════════════════

export class E2BSandboxManager implements SandboxExecutor {
  private sandboxes: Map<string, E2BSandbox> = new Map();
  private sandboxTimeout: number;

  constructor(options: { sandboxTimeout?: number } = {}) {
    this.sandboxTimeout = options.sandboxTimeout || 30 * 60 * 1000; // 30 minutes default
    console.log('[E2BSandbox] Manager initialized');
  }

  /**
   * Get or create a sandbox for a session
   */
  private async getSandbox(sessionId: string): Promise<E2BSandbox> {
    let sandbox = this.sandboxes.get(sessionId);

    if (!sandbox || sandbox.isExpired()) {
      // Clean up expired sandbox
      if (sandbox) {
        await sandbox.close();
        this.sandboxes.delete(sessionId);
      }

      // Create new sandbox
      sandbox = new E2BSandbox(sessionId, this.sandboxTimeout);
      await sandbox.initialize();
      this.sandboxes.set(sessionId, sandbox);
    }

    return sandbox;
  }

  /**
   * Execute code in the sandbox
   */
  async executeCode(
    sessionId: string,
    code: string,
    language: 'python' | 'javascript'
  ): Promise<CodeExecutionResult> {
    const sandbox = await this.getSandbox(sessionId);
    return sandbox.executeCode(code, language);
  }

  /**
   * Execute a shell command
   */
  async executeCommand(
    sessionId: string,
    command: string
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const sandbox = await this.getSandbox(sessionId);
    return sandbox.executeCommand(command);
  }

  /**
   * Write a file in the sandbox
   */
  async writeFile(
    sessionId: string,
    path: string,
    content: string
  ): Promise<{ success: boolean; path: string }> {
    const sandbox = await this.getSandbox(sessionId);
    return sandbox.writeFile(path, content);
  }

  /**
   * Read a file from the sandbox
   */
  async readFile(sessionId: string, path: string): Promise<string> {
    const sandbox = await this.getSandbox(sessionId);
    return sandbox.readFile(path);
  }

  /**
   * List files in the sandbox
   */
  async listFiles(
    sessionId: string,
    path?: string
  ): Promise<{ name: string; path: string; isDir: boolean }[]> {
    const sandbox = await this.getSandbox(sessionId);
    return sandbox.listFiles(path);
  }

  /**
   * Close a specific session's sandbox
   */
  async closeSandbox(sessionId: string): Promise<void> {
    const sandbox = this.sandboxes.get(sessionId);
    if (sandbox) {
      await sandbox.close();
      this.sandboxes.delete(sessionId);
    }
  }

  /**
   * Close all sandboxes
   */
  async closeAll(): Promise<void> {
    for (const [sessionId, sandbox] of this.sandboxes) {
      await sandbox.close();
      this.sandboxes.delete(sessionId);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// E2B Sandbox Instance
// ═══════════════════════════════════════════════════════════════════════════════

class E2BSandbox {
  private sessionId: string;
  private timeout: number;
  private createdAt: number;
  private sandbox: any; // E2B Sandbox instance

  constructor(sessionId: string, timeout: number) {
    this.sessionId = sessionId;
    this.timeout = timeout;
    this.createdAt = Date.now();
  }

  async initialize(): Promise<void> {
    // TODO: Integrate with actual E2B SDK
    // import { Sandbox } from '@e2b/code-interpreter';
    // this.sandbox = await Sandbox.create();

    console.log(`[E2BSandbox] Created sandbox for session: ${this.sessionId}`);
  }

  isExpired(): boolean {
    return Date.now() - this.createdAt > this.timeout;
  }

  async executeCode(code: string, language: 'python' | 'javascript'): Promise<CodeExecutionResult> {
    console.log(`[E2BSandbox] Executing ${language} code in session ${this.sessionId}`);

    try {
      // TODO: Use actual E2B execution
      // const result = language === 'python'
      //   ? await this.sandbox.runPython(code)
      //   : await this.sandbox.runJavaScript(code);

      // Simulated execution for now
      return {
        success: true,
        stdout: `// Executed ${language} code\n// (E2B integration pending)`,
        stderr: '',
        executionTime: 100,
        language,
      };
    } catch (error) {
      return {
        success: false,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Unknown error',
        executionTime: 0,
        language,
      };
    }
  }

  async executeCommand(command: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    console.log(`[E2BSandbox] Executing command: ${command}`);

    try {
      // TODO: Use actual E2B execution
      // const result = await this.sandbox.commands.run(command);

      return {
        stdout: `$ ${command}\n(Command execution pending E2B integration)`,
        stderr: '',
        exitCode: 0,
      };
    } catch (error) {
      return {
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Unknown error',
        exitCode: 1,
      };
    }
  }

  async writeFile(path: string, content: string): Promise<{ success: boolean; path: string }> {
    console.log(`[E2BSandbox] Writing file: ${path}`);

    try {
      // TODO: Use actual E2B file operations
      // await this.sandbox.filesystem.write(path, content);

      return { success: true, path };
    } catch (error) {
      return { success: false, path };
    }
  }

  async readFile(path: string): Promise<string> {
    console.log(`[E2BSandbox] Reading file: ${path}`);

    try {
      // TODO: Use actual E2B file operations
      // return await this.sandbox.filesystem.read(path);

      return `// File contents of ${path}\n// (E2B integration pending)`;
    } catch (error) {
      throw new Error(`Failed to read file: ${path}`);
    }
  }

  async listFiles(path: string = '/'): Promise<{ name: string; path: string; isDir: boolean }[]> {
    console.log(`[E2BSandbox] Listing files: ${path}`);

    try {
      // TODO: Use actual E2B file operations
      // return await this.sandbox.filesystem.list(path);

      return [
        { name: 'main.py', path: '/main.py', isDir: false },
        { name: 'output', path: '/output', isDir: true },
      ];
    } catch (error) {
      return [];
    }
  }

  async close(): Promise<void> {
    console.log(`[E2BSandbox] Closing sandbox for session: ${this.sessionId}`);

    try {
      // TODO: Use actual E2B cleanup
      // await this.sandbox.close();
    } catch (error) {
      console.error(`[E2BSandbox] Error closing sandbox:`, error);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Singleton Instance
// ═══════════════════════════════════════════════════════════════════════════════

let sandboxManager: E2BSandboxManager | null = null;

export function getE2BSandboxManager(options?: { sandboxTimeout?: number }): E2BSandboxManager {
  if (!sandboxManager) {
    sandboxManager = new E2BSandboxManager(options);
  }
  return sandboxManager;
}

export default E2BSandboxManager;
