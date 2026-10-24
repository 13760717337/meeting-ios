# 会议转录（Meeting Transcriber）

一款个人用的 iOS 会议录音转文字 App：长时间录音的同时，**实时**把语音转成文字（中英双语），全部在手机本地离线识别，不上传任何录音。

## 功能

- **实时转录**：开会时边说边出字，已说完的段落自动定稿分段，正在说的内容以灰色预览显示
- **长时间录音**：流式识别不保存整段音频文件，适合长时间会议
- **历史记录**：每次录音自动保存（标题、时长、全文），本地存储
- **查看 / 分享 / 删除**：点开记录看全文，可通过系统分享导出文字，可删除
- **完全离线**：模型下载到手机后，识别过程不需要网络

## 技术栈

| 部分 | 方案 |
| --- | --- |
| 框架 | Expo SDK 58 + React Native 0.88 + TypeScript |
| 语音识别 | [react-native-sherpa-onnx](https://github.com/XDcobra/react-native-sherpa-onnx) 0.3.9（sherpa-onnx 1.12.31）流式（online）识别 |
| 模型 | `sherpa-onnx-streaming-zipformer-bilingual-zh-en-2023-02-20`（中英双语 Zipformer transducer，约 511 MB，首次启动时从 sherpa-onnx 官方 GitHub Release 下载） |
| 麦克风采集 | SDK 自带的 PCM Live Stream（原生采集并重采样到 16 kHz） |
| 本地存储 | AsyncStorage（保存转录记录） |

## 项目结构

```
App.tsx                     入口：模型就绪检查 + 录音/历史两个标签页
src/
  model.ts                  模型 id、下载/查找（用 SDK 的 download manager）
  useTranscriber.ts         录音 + 流式识别的核心逻辑（采集→识别→分段）
  storage.ts                历史记录的本地存取
  format.ts                 时间/时长格式化
  types.ts                  数据类型
  screens/
    ModelSetupScreen.tsx    首次启动的模型下载页（带进度）
    RecordScreen.tsx        录音页（计时、实时文字、开始/结束）
    HistoryScreen.tsx       历史记录列表
    SessionDetailScreen.tsx 记录详情（全文、分享、删除）
app.json                    应用名「会议转录」、bundle id、麦克风权限说明、插件
eas.json                    EAS 构建配置（development / preview）
```

## 构建与安装（EAS 云端打包，不需要 Mac）

```bash
npm install -g eas-cli   # 或用 npx eas-cli@latest
eas login
eas build -p ios --profile preview
```

`preview` 是内部发行（internal distribution）配置：构建完成后 EAS 会给出一个安装链接/二维码，用 iPhone 扫码即可安装（需要按 EAS 的提示注册这台设备，并拥有 Apple 开发者账号来完成签名）。

本地开发（可选）：

```bash
npm install
npx expo start
```

## 重要说明（先读再跑）

- **Expo Go 跑不了这个 App**。它用到了原生模块（react-native-sherpa-onnx），必须使用 development build 或上面的 preview 构建，Expo Go 里打开会直接报错。
- **iOS 无法在这台 Linux 机器上编译**。本项目已在 Linux 上通过 TypeScript 类型检查和 Expo 配置检查，但第一次真正的 iOS 编译发生在 EAS 云端；如果云端构建报错，需要按报错再调整。
- **首次启动要联网下载模型**（约 511 MB，建议 Wi-Fi），并请保持应用在前台直到下载完成。之后完全离线可用。
- **麦克风权限**：第一次点「开始录音」时系统会弹出权限请求；如果拒绝了，去系统「设置 → 会议转录」里开启后重试。
- 识别效果：模型为中英双语，普通话为主；安静环境、手机离说话人近一些，效果会明显更好。长会议中请留意手机电量。
- 本 App 只保存**转录文字**，不保存录音音频文件。

## 许可证

本项目代码 MIT。所用模型与 sherpa-onnx 的许可证见其官方发布页；react-native-sherpa-onnx 内含 FFmpeg 等 LGPL 组件，仅个人自用分发时请留意其许可证说明。
