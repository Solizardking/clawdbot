/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Home Screen                                                          ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWallet } from '../../providers/WalletProvider';

export default function HomeScreen() {
  const { connected, address, connect } = useWallet();

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>🎵 VibeBot</Text>
        <Text style={styles.subtitle}>Solana Trading & Launch Companion</Text>
      </View>

      {/* Wallet Status */}
      <View style={styles.walletCard}>
        {connected ? (
          <>
            <View style={styles.connectedRow}>
              <View style={styles.statusDot} />
              <Text style={styles.connectedText}>Connected</Text>
            </View>
            <Text style={styles.addressText}>{address?.slice(0, 8)}...{address?.slice(-8)}</Text>
          </>
        ) : (
          <TouchableOpacity style={styles.connectButton} onPress={connect}>
            <Ionicons name="wallet" size={24} color="#fff" />
            <Text style={styles.connectButtonText}>Connect Wallet</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        <Link href="/trade" asChild>
          <TouchableOpacity style={styles.actionCard}>
            <Ionicons name="swap-horizontal" size={32} color="#00d9ff" />
            <Text style={styles.actionTitle}>Trade</Text>
            <Text style={styles.actionSubtitle}>Swap tokens</Text>
          </TouchableOpacity>
        </Link>

        <Link href="/launch/new" asChild>
          <TouchableOpacity style={styles.actionCard}>
            <Ionicons name="rocket" size={32} color="#ff6b6b" />
            <Text style={styles.actionTitle}>Launch</Text>
            <Text style={styles.actionSubtitle}>Create tokens</Text>
          </TouchableOpacity>
        </Link>

        <Link href="/nft/deploy" asChild>
          <TouchableOpacity style={styles.actionCard}>
            <Ionicons name="images" size={32} color="#a855f7" />
            <Text style={styles.actionTitle}>NFTs</Text>
            <Text style={styles.actionSubtitle}>Mint & deploy</Text>
          </TouchableOpacity>
        </Link>

        <Link href="/ai/chat" asChild>
          <TouchableOpacity style={styles.actionCard}>
            <Ionicons name="sparkles" size={32} color="#fbbf24" />
            <Text style={styles.actionTitle}>AI Agent</Text>
            <Text style={styles.actionSubtitle}>Get help</Text>
          </TouchableOpacity>
        </Link>
      </View>

      {/* Recent Activity */}
      <Text style={styles.sectionTitle}>Recent Activity</Text>
      <View style={styles.activityCard}>
        <Text style={styles.emptyText}>No recent activity</Text>
        <Text style={styles.emptySubtext}>Your trades and launches will appear here</Text>
      </View>

      {/* Market Overview */}
      <Text style={styles.sectionTitle}>Market</Text>
      <View style={styles.marketCard}>
        <View style={styles.marketRow}>
          <Text style={styles.tokenName}>SOL</Text>
          <Text style={styles.tokenPrice}>$170.00</Text>
          <Text style={[styles.change, styles.positive]}>+2.5%</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.marketRow}>
          <Text style={styles.tokenName}>BONK</Text>
          <Text style={styles.tokenPrice}>$0.000025</Text>
          <Text style={[styles.change, styles.positive]}>+5.2%</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#16213e',
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginVertical: 24,
  },
  logo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  walletCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  connectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
    marginRight: 8,
  },
  connectedText: {
    color: '#22c55e',
    fontSize: 14,
  },
  addressText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'monospace',
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00d9ff',
    borderRadius: 12,
    padding: 16,
  },
  connectButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  actionCard: {
    width: '48%',
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 12,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  activityCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
  },
  emptySubtext: {
    color: '#444',
    fontSize: 12,
    marginTop: 4,
  },
  marketCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  marketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#2a2a4e',
    marginVertical: 4,
  },
  tokenName: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  tokenPrice: {
    color: '#fff',
    fontSize: 16,
    marginRight: 12,
  },
  change: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  positive: {
    color: '#22c55e',
  },
  negative: {
    color: '#ef4444',
  },
});
