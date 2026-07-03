/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Wallet Provider                                                      ║
 * ║  Provides wallet connection and state management for the mobile app          ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';

interface WalletContextType {
  connected: boolean;
  connecting: boolean;
  address: string | null;
  balance: number;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signTransaction: (tx: any) => Promise<any>;
  signMessage: (message: string) => Promise<string>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

const WALLET_STORAGE_KEY = 'vibebot_wallet';

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);

  // Load saved wallet on mount
  useEffect(() => {
    loadSavedWallet();
  }, []);

  const loadSavedWallet = async () => {
    try {
      const savedWallet = await SecureStore.getItemAsync(WALLET_STORAGE_KEY);
      if (savedWallet) {
        const wallet = JSON.parse(savedWallet);
        setAddress(wallet.address);
        setConnected(true);
        // Fetch balance
        fetchBalance(wallet.address);
      }
    } catch (error) {
      console.error('Failed to load saved wallet:', error);
    }
  };

  const fetchBalance = async (walletAddress: string) => {
    try {
      // TODO: Integrate with actual Solana connection
      // Mock balance for now
      setBalance(12.5);
    } catch (error) {
      console.error('Failed to fetch balance:', error);
    }
  };

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      // TODO: Integrate with Solana Mobile Wallet Adapter
      // For now, simulate connection
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Generate mock address
      const mockAddress = 'ViBeBot' + Math.random().toString(36).substring(2, 10) + 'Wallet';

      // Save to secure storage
      await SecureStore.setItemAsync(WALLET_STORAGE_KEY, JSON.stringify({
        address: mockAddress,
        connectedAt: Date.now(),
      }));

      setAddress(mockAddress);
      setConnected(true);
      setBalance(12.5);
    } catch (error) {
      console.error('Failed to connect wallet:', error);
      throw error;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await SecureStore.deleteItemAsync(WALLET_STORAGE_KEY);
      setAddress(null);
      setConnected(false);
      setBalance(0);
    } catch (error) {
      console.error('Failed to disconnect wallet:', error);
      throw error;
    }
  }, []);

  const signTransaction = useCallback(async (tx: any) => {
    if (!connected) {
      throw new Error('Wallet not connected');
    }
    // TODO: Implement actual transaction signing
    return tx;
  }, [connected]);

  const signMessage = useCallback(async (message: string) => {
    if (!connected) {
      throw new Error('Wallet not connected');
    }
    // TODO: Implement actual message signing
    return 'mock_signature_' + Date.now();
  }, [connected]);

  return (
    <WalletContext.Provider
      value={{
        connected,
        connecting,
        address,
        balance,
        connect,
        disconnect,
        signTransaction,
        signMessage,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
