# AI Aligner 标准化资产处理与 CLI 规范 (Standard Specification v2.1)

本规范定义了 `ai_aligner` 模块作为独立预处理单元的核心业务逻辑与交互标准。旨在实现一次处理、全网（含树莓派/网页端）**“零偏差同步”** 的工业化目标。

---

## 🏮 1. 核心物理架构 (Architecture)
`ai_aligner` 是一个与显示端完全脱耦的独立模块。

### **流水线标准化三阶段 (The Accuracy Cascade)：**
1.  **采集层 (Ingest)**：
    *   **元数据直读 (ID3/Tag Parse)**：引入音频解析库（如 `tinytag`），直接从音频文件本身提取出 `Title` (曲名)、`Artist` (歌手)，以及至关重要的 **`Duration`**（音频绝对时长/秒）。
    *   **命名标准与回退兜底**：若上述内置标签丢失，需降级回退至解析 `歌曲名-歌手.mp3` 获取名/人，但其绝对时长 `Duration` 仍强制基于文件物理提取。
2.  **获取层 (Acquisition - Word-Level First)**：
    *   **时长锁死匹配 (Duration Strict Match)**：校验 LRCLIB 的数据时，必须以本地获取的精准时间作为阀门，强制执行 `|本地Duration - 线上传回Duration| <= 3秒` 的过滤要求，从而杜绝同名 Live、Remix 导致的拍子偏离现象。
    *   **Priority 1 (Optimal)**：基于严格匹配源，从 LRCLIB 获取 **`syllableLyrics` (JSON-Word-Level)**。若存在，直接解析并生成标准增强 LRC，**跳过所有 AI 步骤**。
    *   **Priority 2 (Aligning)**：若无字级词，获取 `syncedLyrics` (Line-level)，启动 AI 引擎进行“听音对焦”。
    *   **Priority 3 (ABORT)**：若无法获取任何官方歌词，**系统必须物理报错并停止**。严禁进行非标的 Raw AI 听录。
3.  **对位层 (Aligning)**：**“行锚点死锁算法”**。强制第一个字锁定在行标签时间，剩余字词根据 AI 节奏动态拓扑。
4.  **落盘层 (Export)**：生成标准化 Enhanced LRC。

---

## 🏮 2. 校验与纠错逻辑矩阵 (The Validation Gasket)
为彻底解决不同歌曲节奏偏差，必须强制执行以下校验标准：

### **A. 元数据版本物理隔离 (Metadata & Version Gasket)**
*   **输入**：本地提取的音频绝对时长 `Duration` vs API 远端给定时长。
*   **规则**：将时长视为先决校验主键。满足误差 `<= 3秒` 的容差，拒绝仅靠 `Title+Artist` 的文本级模糊命中，从物理层确保源文件与歌词时间轴长短相符。

### **B. 文本主键纠错 (Content Sanity)**
*   **输入**：AI 建议坐标 vs 官方歌词文本。
*   **规则**：以官方歌词及其字符顺序为绝对真值。

### **C. 时间轴逻辑自愈 (Chronos Gasket)**
*   **单字锚定**：每一行的第 $n$ 个字 $T_n$，必须位于该行 `[Start, End]` 物理范围内。
*   **数学平滑 (Mathematical Fallback)**：当某一行 AI 对位失败或产生粘连时，自动启动 **“字符比例/元音权重分配算法”**，根据该行物理时长线性分摊，确保视觉手感不崩盘。

---

## 🏮 3. 全自动 CLI 交互接口 (CLI Protocol)
### **命令格式：**
`python3 aligner.py [INPUT_PATH] [FLAGS]`

### **核心参数标准：**
| 参数 | 类型 | 描述 |
| :--- | :--- | :--- |
| `-i` / `--input` | Path | 音频文件或包含音频的目录路径。音频命名需符合 `歌曲-歌手` 标准。 |
| `-o` / `--output` | Path | 生成的 `.lrc` 文件存储目录（默认为 `public/lyrics/`）。 |
| `-m` / `--model` | Enum | 模型精度：推荐 `medium`。 |
| `-f` / `--force` | Boolean | 强行重刷全曲库。 |

---

## 🏮 4. 标准化交付成果 (Artifacts)
*   **零参数播放**：生成的 Enhanced LRC 已物理包含所有物理感知偏移，显示端 **严禁在代码中进行 offset 调参**。
*   **物理独立性**：整个 `ai_aligner` 文件夹可单独在高性能 PC 处理后，将 `public/lyrics` 成果物直接物理同步至 Raspberry Pi 等终端。
