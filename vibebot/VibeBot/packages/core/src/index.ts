/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Core Package                                                         ║
 * ║  Exports all core services, types, and utilities                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

// Services
export { VibeBot, getVibeBot, resetVibeBot, type VibeBotConfig } from './services/vibebot.js';
export { VibeBotAgent, getVibeBotAgent, type AgentConfig, type SandboxExecutor } from './services/ai-agent.js';
export { E2BSandboxManager, getE2BSandboxManager } from './services/e2b-sandbox.js';

// Types
export * from './types/index.js';

// Utilities
export * from './utils/connection.js';
