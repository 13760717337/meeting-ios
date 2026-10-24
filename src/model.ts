import {
  ModelCategory,
  ensureModelByCategory,
  getLocalModelPathByCategory,
  isModelDownloadedByCategory,
  refreshModelsByCategory,
} from 'react-native-sherpa-onnx/download';
import type { DownloadProgress } from 'react-native-sherpa-onnx/download';

/**
 * Streaming (online) bilingual Chinese-English Zipformer transducer model.
 *
 * The id is an asset id from the official sherpa-onnx `asr-models` GitHub
 * release, which is exactly the catalog the SDK's download manager fetches
 * via `refreshModelsByCategory(ModelCategory.Stt, ...)`.
 * Verified against https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models
 * (asset: sherpa-onnx-streaming-zipformer-bilingual-zh-en-2023-02-20.tar.bz2).
 */
export const ASR_MODEL_ID =
  'sherpa-onnx-streaming-zipformer-bilingual-zh-en-2023-02-20';

export const ASR_MODEL_DISPLAY_NAME = '中英双语流式语音识别模型（Zipformer）';
export const ASR_MODEL_SIZE_TEXT = '约 511 MB';

/** Returns the on-device model directory if the model is ready, else null. */
export async function findLocalModelPath(): Promise<string | null> {
  try {
    const downloaded = await isModelDownloadedByCategory(
      ModelCategory.Stt,
      ASR_MODEL_ID
    );
    if (!downloaded) {
      return null;
    }
    return await getLocalModelPathByCategory(ModelCategory.Stt, ASR_MODEL_ID);
  } catch {
    return null;
  }
}

/**
 * Downloads (and extracts) the ASR model if needed and returns its local
 * path. Follows the SDK's documented flow: refresh the registry first
 * (`ensureModelByCategory` throws "Unknown model id" without a cached
 * registry), then ensure the model with progress callbacks.
 */
export async function downloadModel(
  onProgress: (progress: DownloadProgress) => void
): Promise<string> {
  await refreshModelsByCategory(ModelCategory.Stt, { forceRefresh: true });
  const { localPath } = await ensureModelByCategory(
    ModelCategory.Stt,
    ASR_MODEL_ID,
    { onProgress }
  );
  return localPath;
}
