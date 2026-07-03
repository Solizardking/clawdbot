/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Trade Screen                                                         ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useWallet } from '../../providers/WalletProvider';

export default function TradeScreen() {
  const { connected } = useWallet();
  const [inputToken, setInputToken] = useState('SOL');
  const [outputToken, setOutputToken] = useState('');
  const [inputAmount, setInputAmount] = useState('');
  const [outputAmount, setOutputAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const swapTokens = () => {
    const temp = inputToken;
    setInputToken(outputToken);
    setOutputToken(temp);
    setInputAmount(outputAmount);
    setOutputAmount(inputAmount);
  };

  const getQuote = async () => {
    if (!inputAmount || !outputToken) return;

    setLoading(true);
    // TODO: Fetch actual quote
    await new Promise(resolve => setTimeout(resolve, 1000));
    setOutputAmount((parseFloat(inputAmount) * 1000).toString());
    setLoading(false);
  };

  if (!connected) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <Ionicons name="swap-horizontal-outline" size={64} color="#666" />
          <Text style={styles.emptyTitle}>Connect to Trade</Text>
          <Text style={styles.emptySubtext}>
            Connect your wallet to start trading tokens
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.tradeCard}>
        {/* Input Token */}
        <View style={styles.tokenSection}>
          <Text style={styles.label}>You Pay</Text>
          <View style={styles.tokenRow}>
            <TouchableOpacity style={styles.tokenSelector}>
              <Text style={styles.tokenSymbol}>{inputToken || 'Select'}</Text>
              <Ionicons name="chevron-down" size={16} color="#888" />
            </TouchableOpacity>
            <TextInput
              style={styles.amountInput}
              value={inputAmount}
              onChangeText={setInputAmount}
              placeholder="0.00"
              placeholderTextColor="#666"
              keyboardType="decimal-pad"
              onBlur={getQuote}
            />
          </View>
          <Text style={styles.balanceText}>Balance: 12.5 SOL</Text>
        </View>

        {/* Swap Button */}
        <TouchableOpacity style={styles.swapButton} onPress={swapTokens}>
          <Ionicons name="swap-vertical" size={24} color="#00d9ff" />
        </TouchableOpacity>

        {/* Output Token */}
        <View style={styles.tokenSection}>
          <Text style={styles.label}>You Receive</Text>
          <View style={styles.tokenRow}>
            <TouchableOpacity style={styles.tokenSelector}>
              <Text style={styles.tokenSymbol}>{outputToken || 'Select'}</Text>
              <Ionicons name="chevron-down" size={16} color="#888" />
            </TouchableOpacity>
            {loading ? (
              <ActivityIndicator color="#00d9ff" style={styles.loader} />
            ) : (
              <TextInput
                style={styles.amountInput}
                value={outputAmount}
                onChangeText={setOutputAmount}
                placeholder="0.00"
                placeholderTextColor="#666"
                keyboardType="decimal-pad"
                editable={false}
              />
            )}
          </View>
        </View>

        {/* Quote Details */}
        {outputAmount && (
          <View style={styles.quoteDetails}>
            <View style={styles.quoteRow}>
              <Text style={styles.quoteLabel}>Rate</Text>
              <Text style={styles.quoteValue}>1 SOL = 1,000 {outputToken}</Text>
            </View>
            <View style={styles.quoteRow}>
              <Text style={styles.quoteLabel}>Price Impact</Text>
              <Text style={styles.quoteValue}>0.15%</Text>
            </View>
            <View style={styles.quoteRow}>
              <Text style={styles.quoteLabel}>Slippage</Text>
              <Text style={styles.quoteValue}>0.5%</Text>
            </View>
            <View style={styles.quoteRow}>
              <Text style={styles.quoteLabel}>Route</Text>
              <Text style={styles.quoteValue}>PumpSwap</Text>
            </View>
          </View>
        )}

        {/* Swap Button */}
        <TouchableOpacity
          style={[
            styles.executeButton,
            (!inputAmount || !outputToken) && styles.disabledButton
          ]}
          disabled={!inputAmount || !outputToken}
        >
          <Text style={styles.executeButtonText}>
            {!outputToken ? 'Select Token' : !inputAmount ? 'Enter Amount' : 'Swap'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Popular Tokens */}
      <Text style={styles.sectionTitle}>Popular Tokens</Text>
      <View style={styles.popularTokens}>
        {['BONK', 'WIF', 'BOME', 'POPCAT'].map((token) => (
          <TouchableOpacity
            key={token}
            style={styles.popularToken}
            onPress={() => setOutputToken(token)}
          >
            <Text style={styles.popularTokenText}>{token}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Recent Trades */}
      <Text style={styles.sectionTitle}>Recent Trades</Text>
      <View style={styles.emptyCard}>
        <Text style={styles.emptyText}>No recent trades</Text>
      </View>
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
  tradeCard: {
    backgroundColor: '#1a1a2e',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  tokenSection: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    color: '#888',
    marginBottom: 8,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tokenSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a4e',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginRight: 12,
  },
  tokenSymbol: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginRight: 4,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    color: '#fff',
    textAlign: 'right',
    padding: 8,
  },
  loader: {
    flex: 1,
    alignItems: 'flex-end',
  },
  balanceText: {
    fontSize: 12,
    color: '#888',
    marginTop: 8,
  },
  swapButton: {
    alignSelf: 'center',
    backgroundColor: '#2a2a4e',
    padding: 12,
    borderRadius: 12,
    marginVertical: 8,
  },
  quoteDetails: {
    borderTopWidth: 1,
    borderTopColor: '#2a2a4e',
    paddingTop: 16,
    marginTop: 16,
  },
  quoteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  quoteLabel: {
    fontSize: 14,
    color: '#888',
  },
  quoteValue: {
    fontSize: 14,
    color: '#fff',
  },
  executeButton: {
    backgroundColor: '#00d9ff',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  disabledButton: {
    backgroundColor: '#2a2a4e',
  },
  executeButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
  },
  popularTokens: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: 16,
    marginBottom: 16,
  },
  popularToken: {
    backgroundColor: '#2a2a4e',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  popularTokenText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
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
    fontSize: 14,
  },
});
