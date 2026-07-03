/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Launch Screen                                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWallet } from '../../providers/WalletProvider';

export default function LaunchScreen() {
  const { connected } = useWallet();

  // Mock user tokens
  const userTokens = [
    {
      name: 'Vibe Token',
      symbol: 'VIBE',
      marketCap: '$25,000',
      progress: 65,
      status: 'active',
    },
  ];

  if (!connected) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <Ionicons name="rocket-outline" size={64} color="#666" />
          <Text style={styles.emptyTitle}>Connect to Launch</Text>
          <Text style={styles.emptySubtext}>
            Connect your wallet to launch tokens
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Launch Card */}
      <View style={styles.launchCard}>
        <View style={styles.launchHeader}>
          <Ionicons name="rocket" size={32} color="#ff6b6b" />
          <View style={styles.launchInfo}>
            <Text style={styles.launchTitle}>Launch a Token</Text>
            <Text style={styles.launchSubtitle}>Create your own bonding curve token</Text>
          </View>
        </View>

        <Link href="/launch/new" asChild>
          <TouchableOpacity style={styles.launchButton}>
            <Ionicons name="add-circle" size={24} color="#fff" />
            <Text style={styles.launchButtonText}>Start Launch</Text>
          </TouchableOpacity>
        </Link>
      </View>

      {/* Info Section */}
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>How Bonding Curves Work</Text>
        <View style={styles.infoItem}>
          <View style={styles.infoNumber}>
            <Text style={styles.infoNumberText}>1</Text>
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoItemTitle}>Fair Launch</Text>
            <Text style={styles.infoItemText}>Everyone buys from the same curve</Text>
          </View>
        </View>
        <View style={styles.infoItem}>
          <View style={styles.infoNumber}>
            <Text style={styles.infoNumberText}>2</Text>
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoItemTitle}>Price Discovery</Text>
            <Text style={styles.infoItemText}>Price increases with each purchase</Text>
          </View>
        </View>
        <View style={styles.infoItem}>
          <View style={styles.infoNumber}>
            <Text style={styles.infoNumberText}>3</Text>
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoItemTitle}>Graduation</Text>
            <Text style={styles.infoItemText}>Automatic DEX listing at ~$69k MC</Text>
          </View>
        </View>
      </View>

      {/* Your Tokens */}
      <Text style={styles.sectionTitle}>Your Tokens</Text>
      {userTokens.length > 0 ? (
        userTokens.map((token) => (
          <TouchableOpacity key={token.symbol} style={styles.tokenCard}>
            <View style={styles.tokenHeader}>
              <View style={styles.tokenIcon}>
                <Text style={styles.tokenIconText}>{token.symbol[0]}</Text>
              </View>
              <View style={styles.tokenInfo}>
                <Text style={styles.tokenName}>{token.name}</Text>
                <Text style={styles.tokenSymbol}>${token.symbol}</Text>
              </View>
              <View style={styles.tokenStatus}>
                <View style={[styles.statusBadge, styles.activeBadge]}>
                  <Text style={styles.statusText}>Active</Text>
                </View>
              </View>
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Graduation Progress</Text>
                <Text style={styles.progressValue}>{token.progress}%</Text>
              </View>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${token.progress}%` }]} />
              </View>
              <View style={styles.marketCapRow}>
                <Text style={styles.marketCapLabel}>Market Cap</Text>
                <Text style={styles.marketCapValue}>{token.marketCap}</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No tokens launched yet</Text>
          <Text style={styles.emptySubtext}>Launch your first token above!</Text>
        </View>
      )}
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
  },
  launchCard: {
    backgroundColor: '#1a1a2e',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  launchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  launchInfo: {
    marginLeft: 16,
  },
  launchTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  launchSubtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  launchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ff6b6b',
    paddingVertical: 14,
    borderRadius: 12,
  },
  launchButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginLeft: 8,
  },
  infoCard: {
    backgroundColor: '#1a1a2e',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  infoNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2a2a4e',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#00d9ff',
  },
  infoContent: {
    flex: 1,
  },
  infoItemTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  infoItemText: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
  },
  tokenCard: {
    backgroundColor: '#1a1a2e',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  tokenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  tokenIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ff6b6b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tokenIconText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  tokenInfo: {
    flex: 1,
    marginLeft: 12,
  },
  tokenName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  tokenSymbol: {
    fontSize: 14,
    color: '#888',
  },
  tokenStatus: {},
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
  },
  statusText: {
    fontSize: 12,
    color: '#22c55e',
    fontWeight: '500',
  },
  progressSection: {},
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 12,
    color: '#888',
  },
  progressValue: {
    fontSize: 12,
    color: '#fff',
    fontWeight: 'bold',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#2a2a4e',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#22c55e',
    borderRadius: 4,
  },
  marketCapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  marketCapLabel: {
    fontSize: 12,
    color: '#888',
  },
  marketCapValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  emptyCard: {
    backgroundColor: '#1a1a2e',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
  },
});
