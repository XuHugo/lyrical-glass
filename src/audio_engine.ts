export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dataArray: Uint8Array | null = null;
  private source: MediaElementAudioSourceNode | null = null;

  constructor() {}

  /**
   * Initializes the audio context and analyzer node
   * @param audioElement The HTML5 audio element source
   */
  async init(audioElement: HTMLAudioElement): Promise<void> {
    if (this.ctx) return; // Prevent double init

    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256; // Standard size for beat detection

    this.source = this.ctx.createMediaElementSource(audioElement);
    this.source.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
  }

  /**
   * Returns current beat intensity based on low frequency energy
   * Optimized for drum beats (kick/snare)
   */
  getBeatIntensity(): number {
    if (!this.analyser || !this.dataArray) return 0;

    this.analyser.getByteFrequencyData(this.dataArray);

    // Focus on the sub-bass and bass frequencies (first 8-10 bins)
    const lowFreqRange = this.dataArray.slice(0, 10);
    const sum = lowFreqRange.reduce((a, b) => a + b, 0);
    const avg = sum / lowFreqRange.length;

    // Normalize to 0-1 and apply basic gain for "impact"
    return Math.pow(avg / 255, 1.5); 
  }

  /**
   * Returns current overall energy (for vocal/syllable detection)
   */
  getEnergy(): number {
    if (!this.analyser || !this.dataArray) return 0;
    this.analyser.getByteFrequencyData(this.dataArray);
    
    // Average energy across all frequencies
    const sum = this.dataArray.reduce((a, b) => a + b, 0);
    const avg = sum / this.dataArray.length;
    return avg / 255;
  }

  /**
   * Resume context if suspended (browser requirements)
   */
  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  getAudioContextState(): string {
    return this.ctx?.state || 'not initialized';
  }
}
