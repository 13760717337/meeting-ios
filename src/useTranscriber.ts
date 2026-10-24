import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import { createStreamingSTT } from 'react-native-sherpa-onnx/stt';
import type {
  StreamingSttEngine,
  SttStream,
} from 'react-native-sherpa-onnx/stt';
import { createPcmLiveStream } from 'react-native-sherpa-onnx/audio';
import type { PcmLiveStreamHandle } from 'react-native-sherpa-onnx/audio';

const SAMPLE_RATE = 16000;

export type TranscriberPhase = 'idle' | 'starting' | 'recording' | 'stopping';

export interface StopResult {
  transcript: string;
  durationSec: number;
}

interface PcmRefs {
  handle: PcmLiveStreamHandle;
  unsubData: () => void;
  unsubError: () => void;
}

/**
 * Requests the microphone permission.
 * - iOS: via expo-audio's permission API (same system record permission the
 *   native PCM capture in react-native-sherpa-onnx relies on).
 * - Android: via PermissionsAndroid, mirroring the SDK's example app.
 */
async function ensureMicPermission(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
}> {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    return {
      granted: result === PermissionsAndroid.RESULTS.GRANTED,
      canAskAgain: result !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
    };
  }
  let response = await getRecordingPermissionsAsync();
  if (!response.granted && response.canAskAgain) {
    response = await requestRecordingPermissionsAsync();
  }
  return { granted: response.granted, canAskAgain: response.canAskAgain };
}

/**
 * Encapsulates one live-transcription session:
 * microphone (SDK PCM live stream) -> streaming STT engine -> text.
 *
 * Chunk handling follows the SDK's documented pattern: chunks are processed
 * serially through a promise chain; when the recognizer reports an endpoint,
 * the finished utterance is committed as a paragraph and the stream is reset.
 */
export function useTranscriber(modelPath: string | null) {
  const [phase, setPhase] = useState<TranscriberPhase>('idle');
  const [segments, setSegments] = useState<string[]>([]);
  const [partial, setPartial] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const engineRef = useRef<StreamingSttEngine | null>(null);
  const streamRef = useRef<SttStream | null>(null);
  const pcmRef = useRef<PcmRefs | null>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const segmentsRef = useRef<string[]>([]);
  const partialRef = useRef('');
  const startedAtRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      // Best-effort native cleanup if the screen goes away mid-recording.
      const pcm = pcmRef.current;
      if (pcm) {
        pcm.handle.stop().catch(() => {});
        pcm.unsubData();
        pcm.unsubError();
        pcmRef.current = null;
      }
      const stream = streamRef.current;
      const engine = engineRef.current;
      streamRef.current = null;
      engineRef.current = null;
      if (stream) {
        stream.release().catch(() => {});
      }
      if (engine) {
        engine.destroy().catch(() => {});
      }
    };
  }, []);

  const commitPartialAsSegment = useCallback(() => {
    const text = partialRef.current.trim();
    if (text) {
      segmentsRef.current = [...segmentsRef.current, text];
      if (mountedRef.current) {
        setSegments(segmentsRef.current);
      }
    }
    partialRef.current = '';
    if (mountedRef.current) {
      setPartial('');
    }
  }, []);

  const start = useCallback(async () => {
    if (!modelPath || phase !== 'idle') {
      return;
    }
    setError(null);
    setSegments([]);
    setPartial('');
    setElapsedSec(0);
    segmentsRef.current = [];
    partialRef.current = '';
    chainRef.current = Promise.resolve();
    setPhase('starting');

    try {
      const permission = await ensureMicPermission();
      if (!permission.granted) {
        setError(
          permission.canAskAgain
            ? '需要麦克风权限才能录音转文字，请允许后重试。'
            : '麦克风权限已被拒绝。请到系统「设置 → 会议转录」中开启麦克风权限，然后再试。'
        );
        setPhase('idle');
        return;
      }

      // Streaming engine for the bilingual zh-en Zipformer transducer model.
      // API per SDK docs (docs/stt-streaming.md).
      const engine = await createStreamingSTT({
        modelPath: { type: 'file', path: modelPath },
        modelType: 'transducer',
        numThreads: 2,
        enableEndpoint: true,
        endpointConfig: {
          rule1: {
            mustContainNonSilence: false,
            minTrailingSilence: 2.4,
            minUtteranceLength: 0,
          },
          rule2: {
            mustContainNonSilence: true,
            minTrailingSilence: 1.2,
            minUtteranceLength: 0,
          },
          rule3: {
            mustContainNonSilence: false,
            minTrailingSilence: 0,
            minUtteranceLength: 60,
          },
        },
      });
      engineRef.current = engine;
      const stream = await engine.createStream();
      streamRef.current = stream;

      // Native microphone capture, resampled to 16 kHz (docs/pcm-live-stream.md).
      const pcm = createPcmLiveStream({ sampleRate: SAMPLE_RATE });
      const unsubError = pcm.onError((message) => {
        if (mountedRef.current) {
          setError(`录音出错：${message}`);
        }
      });
      const unsubData = pcm.onData((samples, sampleRate) => {
        // Process chunks serially to avoid overlapping native calls
        // (the pattern used by the SDK's own example app).
        chainRef.current = chainRef.current.then(async () => {
          const current = streamRef.current;
          if (!current) {
            return;
          }
          try {
            const { result, isEndpoint } =
              await current.processAudioChunk(samples, sampleRate);
            partialRef.current = result.text;
            if (mountedRef.current) {
              setPartial(result.text);
            }
            if (isEndpoint) {
              commitPartialAsSegment();
              await current.reset();
            }
          } catch {
            // Ignore chunk errors (e.g. racing a stop/release).
          }
        });
      });
      pcmRef.current = { handle: pcm, unsubData, unsubError };

      await pcm.start();

      startedAtRef.current = Date.now();
      timerRef.current = setInterval(() => {
        if (startedAtRef.current && mountedRef.current) {
          setElapsedSec((Date.now() - startedAtRef.current) / 1000);
        }
      }, 500);
      if (mountedRef.current) {
        setPhase('recording');
      }
    } catch (err) {
      // Roll back anything that was created.
      const pcm = pcmRef.current;
      if (pcm) {
        pcm.handle.stop().catch(() => {});
        pcm.unsubData();
        pcm.unsubError();
        pcmRef.current = null;
      }
      const stream = streamRef.current;
      const engine = engineRef.current;
      streamRef.current = null;
      engineRef.current = null;
      if (stream) {
        await stream.release().catch(() => {});
      }
      if (engine) {
        await engine.destroy().catch(() => {});
      }
      if (mountedRef.current) {
        setError(
          `启动识别失败：${err instanceof Error ? err.message : String(err)}`
        );
        setPhase('idle');
      }
    }
  }, [modelPath, phase, commitPartialAsSegment]);

  /**
   * Stops capture, flushes the recognizer, and returns the final transcript
   * plus the recording duration. Returns null if not recording.
   */
  const stop = useCallback(async (): Promise<StopResult | null> => {
    if (phase !== 'recording') {
      return null;
    }
    setPhase('stopping');
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const durationSec = startedAtRef.current
      ? (Date.now() - startedAtRef.current) / 1000
      : elapsedSec;
    startedAtRef.current = null;

    const pcm = pcmRef.current;
    pcmRef.current = null;
    if (pcm) {
      await pcm.handle.stop().catch(() => {});
      pcm.unsubData();
      pcm.unsubError();
    }

    // Wait (briefly) for queued chunks, then flush the recognizer so the
    // trailing utterance is decoded too (docs/stt-streaming.md pattern).
    try {
      await Promise.race([
        chainRef.current,
        new Promise<void>((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch {
      // ignore
    }

    const stream = streamRef.current;
    const engine = engineRef.current;
    streamRef.current = null;
    engineRef.current = null;
    if (stream && engine) {
      try {
        await stream.inputFinished();
        while (await stream.isReady()) {
          await stream.decode();
          const result = await stream.getResult();
          partialRef.current = result.text;
        }
      } catch {
        // ignore flush errors; keep whatever text we already have
      } finally {
        await stream.release().catch(() => {});
        await engine.destroy().catch(() => {});
      }
    }
    commitPartialAsSegment();

    const transcript = segmentsRef.current
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n');

    if (mountedRef.current) {
      setPhase('idle');
      setPartial('');
    }
    return { transcript, durationSec };
  }, [phase, elapsedSec, commitPartialAsSegment]);

  return { phase, segments, partial, elapsedSec, error, start, stop };
}
