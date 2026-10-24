import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import HistoryScreen from './src/screens/HistoryScreen';
import ModelSetupScreen from './src/screens/ModelSetupScreen';
import RecordScreen from './src/screens/RecordScreen';
import SessionDetailScreen from './src/screens/SessionDetailScreen';
import type { Session } from './src/types';

type Tab = 'record' | 'history';

export default function App() {
  const [modelPath, setModelPath] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('record');
  const [selected, setSelected] = useState<Session | null>(null);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        {!modelPath ? (
          <ModelSetupScreen onReady={setModelPath} />
        ) : selected ? (
          <SessionDetailScreen
            session={selected}
            onBack={() => setSelected(null)}
            onDeleted={() => setSelected(null)}
          />
        ) : (
          <>
            <View style={styles.content}>
              {tab === 'record' ? (
                <RecordScreen modelPath={modelPath} />
              ) : (
                <HistoryScreen onSelect={setSelected} />
              )}
            </View>
            <View style={styles.tabBar}>
              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setTab('record')}
              >
                <Text
                  style={[
                    styles.tabText,
                    tab === 'record' && styles.tabTextActive,
                  ]}
                >
                  录音
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setTab('history')}
              >
                <Text
                  style={[
                    styles.tabText,
                    tab === 'history' && styles.tabTextActive,
                  ]}
                >
                  历史记录
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#ddd',
    backgroundColor: '#fff',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  tabText: {
    fontSize: 15,
    color: '#888',
  },
  tabTextActive: {
    color: '#1677ff',
    fontWeight: '600',
  },
});
