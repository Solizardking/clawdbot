/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Wallet Screen                                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useWallet } from '../../providers/WalletProvider';

interface TokenBalance {
  symbol: string;
  name: string;
  balance: string;
  usdValue: string;
  change: number;
}

export default function WalletScreen() {
  const { connected, address, balance, connect, disconnect } = useWallet();
  const [refreshing, setRefreshing] = React.useState(false);

  // Mock token balances
  const tokens: TokenBalance[] = [
    { symbol: 'SOL', name: 'Solana', balance: '12.5', usdValue: '$2,125.00', change: 2.5 },
    { symbol: 'USDC', name: 'USD Coin', balance: '500.00', usdValue: '$500.00', change: 0 },
    { symbol: 'BONK', name: 'Bonk', balance: '1,000,000', usdValue: '$25.00', change: 5.2 },
  ];

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    // TODO: Refresh balances
    await new Promise(resolve => setTimeout(resolve, 1000));
    setRefreshing(false);
  }, []);

  if (!connected) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <Ionicons name="wallet-outline" size={64} color="#666" />
          <Text style={styles.emptyTitle}>No Wallet Connected</Text>
          <Text style={styles.emptySubtext}>
            Connect your wallet to view balances and manage assets
          </Text>
          <TouchableOpacity style={styles.connectButton} onPress={connect}>
            <Ionicons name="wallet" size={24} color="#fff" />
            <Text style={styles.connectButtonText}>Connect Wallet</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Total Balance Card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.totalBalance}>$2,650.00</Text>
        <Text style={styles.changeText}>+$52.30 (2.01%) today</Text>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickAction}>
          <View style={styles.quickActionIcon}>
            <Ionicons name="arrow-up" size={24} color="#fff" />
          </View>
          <Text style={styles.quickActionText}>Send</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quickAction}>
          <View style={styles.quickActionIcon}>
            <Ionicons name="arrow-down" size={24} color="#fff" />
          </View>
          <Text style={styles.quickActionText}>Receive</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quickAction}>
          <View style={styles.quickActionIcon}>
            <Ionicons name="swap-horizontal" size={24} color="#fff" />
          </View>
          <Text style={styles.quickActionText}>Swap</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quickAction}>
          <View style={styles.quickActionIcon}>
            <Ionicons name="time" size={24} color="#fff" />
          </View>
          <Text style={styles.quickActionText}>History</Text>
        </TouchableOpacity>
      </View>

      {/* Token List */}
      <Text style={styles.sectionTitle}>Tokens</Text>
      {tokens.map((token, index) => (
        <TouchableOpacity key={token.symbol} style={styles.tokenRow}>
          <View style={styles.tokenIcon}>
            <Text style={styles.tokenIconText}>{token.symbol[0]}</Text>
          </View>
          <View style={styles.tokenInfo}>
            <Text style={styles.tokenSymbol}>{token.symbol}</Text>
            <Text style={styles.tokenName}>{token.name}</Text>
          </View>
          <View style={styles.tokenValues}>
            <Text style={styles.tokenBalance}>{token.balance}</Text>
            <Text style={styles.tokenUsd}>{token.usdValue}</Text>
          </View>
          <Text style={[
            styles.tokenChange,
            token.change > 0 ? styles.positive : token.change < 0 ? styles.negative : styles.neutral
          ]}>
            {token.change > 0 ? '+' : ''}{token.change}%
          </Text>
        </TouchableOpacity>
      ))}

      {/* Wallet Address */}
      <View style={styles.addressCard}>
        <Text style={styles.addressLabel}>Wallet Address</Text>
        <Text style={styles.addressText}>{address}</Text>
        <TouchableOpacity style={styles.copyButton}>
          <Ionicons name="copy-outline" size={20} color="#00d9ff" />
          <Text style={styles.copyText}>Copy</Text>
        </TouchableOpacity>
      </View>

      {/* Disconnect */}
      <TouchableOpacity style={styles.disconnectButton} onPress={disconnect}>
        <Ionicons name="log-out-outline" size={20} color="#ef4444" />
        <Text style={styles.disconnectText}>Disconnect Wallet</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#16213e',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00d9ff',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  connectButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  balanceCard: {
    backgroundColor: '#1a1a2e',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  balanceLabel: {
    fontSize: 14,
    color: '#888',
  },
  totalBalance: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginVertical: 8,
  },
  changeText: {
    fontSize: 14,
    color: '#22c55e',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    marginBottom: 24,
  },
  quickAction: {
    alignItems: 'center',
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2a2a4e',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickActionText: {
    fontSize: 12,
    color: '#888',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  tokenIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2a2a4e',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  tokenIconText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#00d9ff',
  },
  tokenInfo: {
    flex: 1,
  },
  tokenSymbol: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  tokenName: {
    fontSize: 12,
    color: '#888',
  },
  tokenValues: {
    alignItems: 'flex-end',
    marginRight: 12,
  },
  tokenBalance: {
    fontSize: 14,
    color: '#fff',
  },
  tokenUsd: {
    fontSize: 12,
    color: '#888',
  },
  tokenChange: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  positive: {
    color: '#22c55e',
  },
  negative: {
    color: '#ef4444',
  },
  neutral: {
    color: '#888',
  },
  addressCard: {
    backgroundColor: '#1a1a2e',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  addressLabel: {
    fontSize: 12,
    color: '#888',
    marginBottom: 8,
  },
  addressText: {
    fontSize: 14,
    color: '#fff',
    fontFamily: 'monospace',
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  copyText: {
    fontSize: 14,
    color: '#00d9ff',
    marginLeft: 4,
  },
  disconnectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginBottom: 32,
    paddingVertical: 12,
  },
  disconnectText: {
    fontSize: 14,
    color: '#ef4444',
    marginLeft: 8,
  },
});
