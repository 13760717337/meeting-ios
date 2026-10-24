import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { formatDateTime, formatDuration } from '../format';
import { loadSessions } from '../storage';
import type { Session } from '../types';

export default function HistoryScreen({
  onSelect,
}: {
  onSelect: (session: Session) => void;
}) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const list = await loadSessions();
    setSessions(list);
    setLoaded(true);
  }, []);

  // The screen is mounted fresh each time the tab is shown, so this also
  // acts as a refresh when coming back from the record tab.
  useEffect(() => {
    reload();
  }, [reload]);

  if (!loaded) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>正在加载…</Text>
      </View>
    );
  }

  if (sessions.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>
          还没有会议记录。去「录音」页录一段，这里就会出现。
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={sessions}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.item}
          onPress={() => onSelect(item)}
        >
          <Text style={styles.itemTitle}>{item.title}</Text>
          <Text style={styles.itemMeta}>
            {formatDateTime(item.createdAt)} · 时长{' '}
            {formatDuration(item.durationSec)}
          </Text>
          <Text style={styles.itemPreview} numberOfLines={2}>
            {item.transcript.replace(/\n/g, ' ')}
          </Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  empty: {
    marginTop: 80,
    paddingHorizontal: 32,
    fontSize: 15,
    color: '#999',
    textAlign: 'center',
    lineHeight: 24,
  },
  item: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e5e5',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111',
  },
  itemMeta: {
    marginTop: 3,
    fontSize: 13,
    color: '#888',
  },
  itemPreview: {
    marginTop: 5,
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
  },
});
