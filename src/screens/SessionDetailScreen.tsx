import { useCallback } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { formatDateTime, formatDuration } from '../format';
import { deleteSession } from '../storage';
import type { Session } from '../types';

export default function SessionDetailScreen({
  session,
  onBack,
  onDeleted,
}: {
  session: Session;
  onBack: () => void;
  onDeleted: () => void;
}) {
  const handleShare = useCallback(async () => {
    try {
      await Share.share({
        title: session.title,
        message: `${session.title}\n\n${session.transcript}`,
      });
    } catch {
      // User dismissed or share failed; nothing to do.
    }
  }, [session]);

  const handleDelete = useCallback(() => {
    Alert.alert('删除这条记录？', '删除后无法恢复。', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          await deleteSession(session.id);
          onDeleted();
        },
      },
    ]);
  }, [session, onDeleted]);

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} hitSlop={8}>
          <Text style={styles.backText}>‹ 返回</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>{session.title}</Text>
      <Text style={styles.meta}>
        {formatDateTime(session.createdAt)} · 时长{' '}
        {formatDuration(session.durationSec)}
      </Text>
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
      >
        <Text style={styles.transcript} selectable>
          {session.transcript}
        </Text>
      </ScrollView>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.shareButton]}
          onPress={handleShare}
        >
          <Text style={styles.actionButtonText}>分享 / 导出文字</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={handleDelete}
        >
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>
            删除记录
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  topBar: {
    paddingVertical: 6,
  },
  backText: {
    fontSize: 16,
    color: '#1677ff',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111',
    marginTop: 4,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: '#888',
  },
  body: {
    flex: 1,
    marginTop: 14,
    backgroundColor: '#f7f7f8',
    borderRadius: 12,
  },
  bodyContent: {
    padding: 16,
  },
  transcript: {
    fontSize: 16,
    color: '#111',
    lineHeight: 26,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  actionButton: {
    flex: 1,
    borderRadius: 24,
    paddingVertical: 13,
    alignItems: 'center',
  },
  shareButton: {
    backgroundColor: '#1677ff',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d93025',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  deleteButtonText: {
    color: '#d93025',
  },
});
