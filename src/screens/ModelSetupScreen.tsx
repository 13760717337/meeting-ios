import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { DownloadProgress } from 'react-native-sherpa-onnx/download';

import {
  ASR_MODEL_DISPLAY_NAME,
  ASR_MODEL_SIZE_TEXT,
  downloadModel,
  findLocalModelPath,
} from '../model';

type Status = 'checking' | 'missing' | 'downloading' | 'error';

/**
 * First-launch gate: makes sure the on-device ASR model exists.
 * Shows a download screen with progress when it does not.
 */
export default function ModelSetupScreen({
  onReady,
}: {
  onReady: (localPath: string) => void;
}) {
  const [status, setStatus] = useState<Status>('checking');
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const existing = await findLocalModelPath();
      if (cancelled) {
        return;
      }
      if (existing) {
        onReady(existing);
      } else {
        setStatus('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onReady]);

  const handleDownload = useCallback(async () => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;
    setStatus('downloading');
    setErrorMessage(null);
    setProgress(null);
    try {
      const localPath = await downloadModel((p) => setProgress(p));
      onReady(localPath);
    } catch (err) {
      startedRef.current = false;
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  }, [onReady]);

  const percent = progress ? Math.max(0, Math.min(100, progress.percent)) : 0;
  const phaseText =
    progress?.phase === 'extracting' ? '正在解压模型…' : '正在下载模型…';
  const speedText =
    progress?.speed && progress.speed > 0
      ? ` · ${(progress.speed / 1024 / 1024).toFixed(1)} MB/s`
      : '';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>会议转录</Text>
      <Text style={styles.subtitle}>
        实时语音转文字，全部在本机离线识别，不上传录音。
      </Text>

      {status === 'checking' && (
        <View style={styles.center}>
          <ActivityIndicator size="large" />
          <Text style={styles.hint}>正在检查识别模型…</Text>
        </View>
      )}

      {(status === 'missing' || status === 'error') && (
        <View style={styles.center}>
          <Text style={styles.modelName}>{ASR_MODEL_DISPLAY_NAME}</Text>
          <Text style={styles.hint}>
            首次使用需要下载语音识别模型（{ASR_MODEL_SIZE_TEXT}
            ），建议在 Wi-Fi 下下载。下载完成后即可离线使用。
          </Text>
          {status === 'error' && (
            <Text style={styles.error}>
              下载失败：{errorMessage ?? '未知错误'}
            </Text>
          )}
          <TouchableOpacity style={styles.button} onPress={handleDownload}>
            <Text style={styles.buttonText}>
              {status === 'error' ? '重试下载' : '下载模型'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {status === 'downloading' && (
        <View style={styles.center}>
          <Text style={styles.modelName}>{ASR_MODEL_DISPLAY_NAME}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.hint}>
            {phaseText} {percent.toFixed(0)}%{speedText}
          </Text>
          <Text style={styles.hintSmall}>下载过程中请保持应用在前台。</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingTop: 96,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#111',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 80,
  },
  modelName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    textAlign: 'center',
  },
  hint: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 21,
  },
  hintSmall: {
    marginTop: 6,
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  error: {
    marginTop: 12,
    fontSize: 14,
    color: '#c0392b',
    textAlign: 'center',
    lineHeight: 20,
  },
  button: {
    marginTop: 28,
    backgroundColor: '#1677ff',
    borderRadius: 24,
    paddingHorizontal: 36,
    paddingVertical: 13,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  progressTrack: {
    marginTop: 24,
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#eee',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#1677ff',
  },
});
