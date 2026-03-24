export interface LyricLine {
  time: number;
  text: string;
  duration?: number;
  chars?: { char: string; timeOffset: number }[];
}

export class LyricEngine {
  private lyrics: LyricLine[] = [];
  private currentLineIndex: number = -1;
  private trackDuration: number = 0;

  constructor() {}

  async fetchLyrics(title: string, artist: string, lrcPath?: string): Promise<boolean> {
    console.log(`[LyricEngine] Fetching lyrics for ${title}`);
    const localFileName = lrcPath || `/lyrics/${title.toLowerCase().replace(/\s+/g, '')}_enhanced.lrc`;
    
    try {
        const response = await fetch(localFileName);
        if (response.ok) {
            const lrcText = await response.text();
            this.parseLRC(lrcText);
            return true;
        }
    } catch (e) {
        console.error("[LyricEngine] Fetch Error:", e);
    }
    return false;
  }

  private parseLRC(lrc: string) {
    this.lyrics = [];
    if (!lrc) return;
    
    const lines = lrc.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      const lineMatch = trimmed.match(/^\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
      if (!lineMatch) continue;

      const minutes = parseInt(lineMatch[1]);
      const seconds = parseInt(lineMatch[2]);
      const msStr = lineMatch[3].padEnd(3, '0');
      const ms = parseInt(msStr) / 1000;
      const lineStart = minutes * 60 + seconds + ms;
      const rawText = lineMatch[4];
      
      const displayLine = rawText.replace(/<[^>]*>/g, '').trim();
      if (!displayLine && rawText.trim()) continue;

      const chars: { char: string; timeOffset: number }[] = [];
      const wordTags = rawText.match(/<(\d{2}):(\d{2})\.(\d{2,3})>([^<]*)/g);

      if (wordTags && wordTags.length > 0) {
        wordTags.forEach(tag => {
          const m = tag.match(/<(\d{2}):(\d{2})\.(\d{2,3})>([^<]*)/);
          if (m) {
            const wMinutes = parseInt(m[1]);
            const wSeconds = parseInt(m[2]);
            const wMs = parseInt(m[3].padEnd(3, '0')) / 1000;
            const wTime = wMinutes * 60 + wSeconds + wMs;
            const content = m[4];
            const relativeOffset = Math.max(0, wTime - lineStart);
            content.split('').forEach((char, idx) => {
              chars.push({ char, timeOffset: relativeOffset + (idx * 0.05) });
            });
          }
        });
      } else {
        const words = displayLine.split(' ');
        let offset = 0;
        words.forEach(word => {
          word.split('').forEach(char => {
            chars.push({ char, timeOffset: offset });
            offset += 0.03;
          });
          offset += 0.05;
        });
      }
      
      this.lyrics.push({ time: lineStart, text: displayLine, chars });
    }
    
    this.validateSync();
    console.log(`[LyricEngine] Successfully parsed ${this.lyrics.length} lines.`);
  }

  private validateSync() {
    this.lyrics.sort((a, b) => a.time - b.time);
    for (let i = 0; i < this.lyrics.length; i++) {
        const nextTime = i < this.lyrics.length - 1 ? this.lyrics[i + 1].time : (this.trackDuration || this.lyrics[i].time + 10);
        this.lyrics[i].duration = Math.max(0.5, nextTime - this.lyrics[i].time);
    }
  }

  getLineAt(currentTime: number): LyricLine | null {
    if (this.lyrics.length === 0) return null;
    let found = -1;
    for (let i = 0; i < this.lyrics.length; i++) {
      if (this.lyrics[i].time <= currentTime) {
        found = i;
      } else {
        break;
      }
    }
    if (found !== -1) {
      this.currentLineIndex = found;
      return this.lyrics[found];
    }
    return null;
  }

  getLyrics(): LyricLine[] {
    return this.lyrics;
  }
}
