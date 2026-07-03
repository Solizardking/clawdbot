/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Mobile App Layout                                                    ║
 * ║  Root layout with providers and navigation structure                          ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { WalletProvider } from '../providers/WalletProvider';
import { ThemeProvider } from '../providers/ThemeProvider';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <WalletProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerStyle: {
                  backgroundColor: '#1a1a2e',
                },
                headerTintColor: '#fff',
                headerTitleStyle: {
                  fontWeight: 'bold',
                },
                contentStyle: {
                  backgroundColor: '#16213e',
                },
              }}
            >
              <Stack.Screen
                name="(tabs)"
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="trade/[token]"
                options={{ title: 'Trade' }}
              />
              <Stack.Screen
                name="launch/new"
                options={{ title: 'Launch Token' }}
              />
              <Stack.Screen
                name="nft/deploy"
                options={{ title: 'Deploy Collection' }}
              />
              <Stack.Screen
                name="ai/chat"
                options={{ title: 'AI Assistant' }}
              />
            </Stack>
          </WalletProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
