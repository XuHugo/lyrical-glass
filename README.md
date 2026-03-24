# Lyrical Glass (透明屏动态歌词渲染引擎)

Lyrical Glass 是一款专为 **DIY 透明 LCD 屏** 设计的“零配置”动态文字排版与歌词渲染引擎。它摒弃了普通的显示逻辑，通过严格的物理反相光学原理（极简白底以触发硬件通透、极粗黑体实现实体悬浮墨水），在现实空间中重塑了犹如歌词在空气中舞动的极客美学。

## 🌟 核心特性 (Features)

*   **完全硬件光学映射 (Optical Anti-Physics)**：完美的白底透明化 + 厚重黑字阻光 + 反迷彩白边（Anti-Camouflage）防现实干扰晕染视觉方案，大幅减轻拆除背光 LCD 常有的物理残影现象。
*   **零配置全自动路由 (Zero-Config Routing)**：彻底抛弃繁杂的资源映射表！只管扔 MP3 文件并在前端写个路径，系统依据智能推理法则自动绑定映射同名 `_enhanced.lrc`。并且实现了向下兼容 (Backward Compatibility) 保障旧歌曲集不断层。
*   **工业级验证库与 AI 对位引擎 (AI Aligner)**：内嵌了自动化 Python 音频解构脚本。
    *   **精准提取**：基于 `tinytag` 直取 ID3 物理信息防止解析错位。
    *   **苛刻网关**：内置一套拥有字符降噪、多歌手解耦交集比对、以及 `|偏差 <= 3秒|` 极限锁死方案的 LRCLIB 采集漏斗，杜绝下错同名非匹配音轨（如 Live 或剪辑版）。
    *   **字级深研**：在遇到低阶同步数据时，通过 `Faster-Whisper` 大模型执行音频重听重组，一键压制成毫秒级逐字锁定。

---

## 🚀 快速上手 (Quick Start)

### 1. 全自动资源制作 (AI Aligner)
只需将你喜爱的 `.mp3` 或 `.flac` 放入 `public/audio/` 文件夹。
然后在这个拥有严苛筛选机制的漏斗引擎中过一遍：

```bash
# 确保安装所需环境
pip install faster-whisper tinytag requests tqdm

# 对音频进行静默扫描提取并生成增强歌词
cd ai_aligner
python3 aligner.py -i ../public/audio/你的歌曲名.mp3
```
*完毕后，脚本自动在 `public/lyrics/` 下生产好 `你的歌曲名_enhanced.lrc` 资产。*

### 2. 前端展示挂载 (Frontend)
打开 `src/main.ts` 修改 `tracks` 播放主数组，提供任意的展示名和音频文件相对路径：
```typescript
  private tracks = [
    { title: 'Drown Demo', artist: 'Garrix', audio: '/audio/drown-Garrix.mp3' } // 无需手动指明 lrc
  ];
```

启动表现层渲染：
```bash
npm install
npm run dev
```

---

## 🛠 技术与硬件规约 (Hardware Guidelines)
在项目根目录 `PROJECT_CONTEXT.md` 记载了本项目专用的物理隔离选型方案：
*   **主脑**：强推 Raspberry Pi 5 (4GB+) 或 N100 x86 Mini主机，维持全屏 Canvas 的 60FPS 画质。
*   **声学单元**：强制搭载独立 I2S DAC 扩展板以消灭 PWM 底噪；应用 TPA3116D2 D类功放；并在结构上务必将发声单元与薄弱的液晶面板拉开硬物理隔离处理（防波纹碎屏风险）。
