# 🚀 PROJECT_CONTEXT: Lyrical-Glass 动态歌词渲染引擎

本文件作为 **Lyrical-Glass** 项目的“永久记忆”，记录了架构设计、技术选型、文件结构及开发进度，方便 AI 在后续对话中快速掌握上下文。

---

## 1. 项目愿景 (Overview)
**Lyrical-Glass** 是一个专为 **DIY 透明 LCD 屏 (TLCD, 已剥去背光层结构)** 设计的硬核动态歌词渲染引擎。
- **核心目标**：攻克去背光屏幕带来的光学限制，完美再现类似 Cotodama 的“极限物理悬浮墨水”美学质感。
- **透明屏物理渲染铁律 (Hardware Standard)**：
    1. **反相透视 (White = Transparent)**：全局采用纯白背景 `#FFFFFF` 以实现物理材质上的 100% 透明，用极粗纯黑实体 `#000000` (font-weight: 900) 绘制歌词作为阻光贴纸。
    2. **抗现实干扰光晕 (Anti-Camouflage)**：为纯黑歌词外挂白色锐利描边与阴影轮廓，防止现实暗色背景吞没字迹。
    3. **克制动感 (Ghosting Mitigation)**：抛弃了容易诱发 LCD 物理屏幕硬伤（严重拖影）的长距滑翔动效，只采用原地 Z 轴缩放与缓慢的 Alpha 色彩过渡（Fade in/out + Bounce）。

---

## 2. 核心架构 (Separated Architecture)
该项目采用三层分离架构，确保性能与灵活性：
1.  **数据层 (Data Layer)**：从 **LRCLIB API** 获取 `.lrc` 同步歌词并精准解析。
2.  **分析层 (Analysis Layer)**：利用 **Web Audio API** 对实时音频流进行频谱分析，提取鼓点 (Beat) 能量。
3.  **表现层 (Representation Layer)**：使用 **HTML5 Canvas + GSAP** 实现每一帧的高性能渲染与丝滑动画。

---

## 3. 技术栈 (Tech Stack)
- **Vite (Vanilla + TS)**: 构建系统与高速开发体验。
- **GSAP**: 控制缩放、透明度、位移等补间动画的核心引擎。
- **Web Audio API**: 音频分析（AnalyserNode）。
- **LRCLIB API**: 歌词源。
- **Outfit / Noto Sans SC**: 现代高对比度字体。

---

## 4. 文件导航 (File Manifest)
- [index.html](file:///home/zaq1/ai/music2/index.html): UI 容器，包含画布和玻璃拟态控制栏。
- [src/style.css](file:///home/zaq1/ai/music2/src/style.css): 全局设计系统，定义了透明屏适用的视觉规范。
- [src/lyric_engine.ts](file:///home/zaq1/ai/music2/src/lyric_engine.ts): 歌词获取、解析与同步逻辑。
- [src/audio_engine.ts](file:///home/zaq1/ai/music2/src/audio_engine.ts): 音频上下文管理与节奏强度 (0-1) 计算。
- [src/render_engine.ts](file:///home/zaq1/ai/music2/src/render_engine.ts): Canvas 绘图循环、GSAP 切换逻辑与随机对齐算法。
- [src/main.ts](file:///home/zaq1/ai/music2/src/main.ts): 全局入口，负责协调各引擎并同步播放状态。

---

## 5. 开发进度与后续任务 (Task Tracking)

### ✅ 已完成 (Phase 1-5: Foundation & AI)
- [x] 初始化 Vite + TS 项目结构。
- [x] 实现 **AI 逐字对齐 (AI Aligner Core)**：基于 OpenAI Whisper 实现真正的强制定位，生成毫秒级 `<mm:ss.SS>` 增强 LRC。
- [x] 实现 **三态动态渲染系统 (Triple-Sync Animation)**：
    - **Splinter** (碎裂进场/旋转动能)。
    - **Roller** (3D 筒仓翻滚/GSAP 级透视)。
    - **Split/Gather** (上下汇聚/磁吸逻辑)。
- [x] 实现 **Zero-Latency Sync**：自研首词对齐算法，消除官方 LRC 标签与 AI 识别点之间的静默空隙。
- [x] **Premium Artistic Animations**：通过 Sine 漂浮、弹性进场和 Beat-Glow 强化了视觉表现。
- [x] 实现 **动态自适应缩放 (Overflow Handling)**：长句自动缩放以适应屏幕。
- [x] **Sequential Playlist**：实现了基于本地文件列表的自动连播与循环播放功能。
- [x] **LRCLIB 严格验证漏斗**：基于 `tinytag` 提取 MP3 绝对时长，实现了通过模糊文本查询、歌手去重交集、以及 `±3秒` 锁死的工业级安全网，杜绝匹配出 Live 版 / 串烧等不同步音轨。
- [x] **零配置架构 (Zero-Config)**：摒弃硬编码歌词路径，通过原声音频名镜像映射自动精准补配歌词；兼顾向下兼容 (Backward Compatibility) 保障旧歌曲集不抛出异常。

### ⏳ 待处理 (Upcoming Tasks)
- [ ] **物理引擎集成**：增强文字碰撞与流体感。
- [ ] **双语/翻译显示支持**：展示多级歌词层次。
- [ ] **Kiosk 模式部署**：树莓派自动启动脚本。
- [ ] **多端控制台**：通过 Web 实时推送新歌与调色盘。

---

## 💡 6. 核心硬件规约与选型 (Hardware Manifesto)
为完美驱动此渲染引擎并在物理世界再现 Cotodama 级悬浮字效，硬件构建必须遵循以下隔离与性能标准：
1. **渲染主脑 (Main Board & Computing)**：首选 `Raspberry Pi 5 (4GB)` 或同级别 `x86 N100 迷你主机`。强制要求 GPU 硬解支持，以保障全屏 Canvas + GSAP 在分析 Web Audio API 流时稳压 60FPS，杜绝歌词撕裂残影。
2. **显示总成 (Display Optics)**：采用剥离背光源件的 DIY 透明 LCD 屏。强制使用外部环境或箱内高亮边缘打光系统（Edge LED）提供物理承托，实现“白底=防穿帮玻璃，黑字=实体吸光贴纸”的纯粹反相光学法则。
3. **声学分离矩阵 (Acoustics & Isolation)**：
   - **解码器**：严禁使用板载 3.5mm 接口。强制使用独立 `I2S DAC 扩展板 (如 PCM5122/HiFiBerry)` 或外置高质量 `USB DAC` 确保音频输出纯净度。
   - **功放及外设**：推荐使用高效低热 `TPA3116D2` 数字 Class-D 功放。搭配高反光面料（白/黄/亮银色）的全频喇叭以提升音箱内部视觉科技感。
   - **物理死锁**：重低音扬声器腔体与前方脆弱的超薄 LCD 偏光玻璃之间必须实现绝对的木板级物理防震隔离。严防低频共振引发液晶波纹干扰视效。

---

## 💡 7. 使用与部署指南 (Workflow)
- **快速新增曲目 (Zero-Config 傻瓜化工作流)**：
    1. 放入源音频文件至 `public/audio/your_song.mp3`。
    2. 执行终端指令完成资源采集与计算：`cd ai_aligner && python3 aligner.py -i ../public/audio/your_song.mp3`（引擎会制成同名的 `_enhanced.lrc` 文件）。
    3. 在 `src/main.ts` 中简单注册 `audio` 轨及 UI 展示名（无需手工声明 `lrc` 地址参数）。
- **启动测试**: `npm run dev`
- **播放关键**: 现代浏览器底层限制必须由真实交互发生方可拉起 `AudioContext`，因此切勿绕过 UI，必须保证通过主页面 **PLAY** 按钮点击启动发声。
