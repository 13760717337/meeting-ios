import { useCallback, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { formatDuration, makeSessionTitle } from '../format';
import { saveSession } from '../storage';
import { useTranscriber } from '../useTranscriber';

export default function RecordScreen({ modelPath }: { modelPath: string }) {
  const { phase, segments, partial, elapsedSec, error, start, stop } =
    useTranscriber(modelPath);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const recording = phase === 'recording';
  const busy = phase === 'starting' || phase === 'stopping';

  const handleToggle = useCallback(async () => {
    if (phase === 'idle') {
      setNotice(null);
      await start();
    } else if (phase === 'recording') {
      const result = await stop();
      if (result) {
        if (result.transcript) {
          const createdAt = new Date().toISOString();
          await saveSession({
            id: `${Date.now()}`,
            createdAt,
            title: makeSessionTitle(createdAt),
            durationSec: Math.round(result.durationSec),
            transcript: result.transcript,
          });
          setNotice('已保存到「历史记录」。');
        } else {
          setNotice('没有识别到语音内容，这次没有保存。');
        }
      }
    }
  }, [phase, start, stop]);

  const buttonLabel =
    phase === 'starting'
      ? '正在准备…'
      : phase === 'stopping'
        ? '正在保存…'
        : recording
          ? '结束并保存'
          : '开始录音';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.timer}>{formatDuration(elapsedSec)}</Text>
        <Text style={styles.status}>
          {recording
            ? '正在录音并实时识别…'
            : busy
              ? '请稍候…'
              : '点击下方按钮开始会议录音'}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.transcriptBox}
        contentContainerStyle={styles.transcriptContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {segments.length === 0 && !partial ? (
          <Text style={styles.placeholder}>
            识别出的文字会实时显示在这里。说完一段话稍作停顿，会自动分段。
          </Text>
        ) : (
          <>
            {segments.map((seg, idx) => (
              <Text key={idx} style={styles.segment}>
                {seg}
              </Text>
            ))}
            {!!partial && <Text style={styles.partial}>{partial}</Text>}
          </>
        )}
      </ScrollView>

      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!notice && !error && <Text style={styles.notice}>{notice}</Text>}

      <TouchableOpacity
        style={[
          styles.recordButton,
          recording ? styles.stopButton : styles.startButton,
          busy && styles.disabledButton,
        ]}
        onPress={handleToggle}
        disabled={busy}
      >
        <Text style={styles.recordButtonText}>{buttonLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  timer: {
    fontSize: 44,
    fontWeight: '700',
    color: '#111',
    fontVariant: ['tabular-nums'],
  },
  status: {
    marginTop: 4,
    fontSize: 14,
    color: '#666',
  },
  transcriptBox: {
    flex: 1,
    backgroundColor: '#f7f7f8',
    borderRadius: 12,
  },
  transcriptContent: {
    padding: 16,
  },
  placeholder: {
    fontSize: 15,
    color: '#999',
    lineHeight: 24,
  },
  segment: {
    fontSize: 16,
    color: '#111',
    lineHeight: 25,
    marginBottom: 10,
  },
  partial: {
    fontSize: 16,
    color: '#888',
    lineHeight: 25,
  },
  error: {
    marginTop: 12,
    fontSize: 14,
    color: '#c0392b',
    lineHeight: 20,
  },
  notice: {
    marginTop: 12,
    fontSize: 14,
    color: '#2e7d32',
  },
  recordButton: {
    marginTop: 16,
    borderRadius: 28,
    paddingVertical: 15,
    alignItems: 'center',
  },
  startButton: {
    backgroundColor: '#d93025',
  },
  stopButton: {
    backgroundColor: '#333',
  },
  disabledButton: {
    opacity: 0.5,
  },
  recordButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
