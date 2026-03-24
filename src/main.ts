import { AudioEngine } from './audio_engine';
import { LyricEngine } from './lyric_engine';
import { RenderEngine } from './render_engine';

class App {
  private audioEngine: AudioEngine;
  private lyricEngine: LyricEngine;
  private renderEngine: RenderEngine;

  private musicSource: HTMLAudioElement;
  private playBtn: HTMLButtonElement;

  private isPlaying: boolean = false;
  private trackIndex: number = 0;

  // 🚀 Standardized AI Enhanced Tracks (Zero Config LRC + Backward Compatibility)
  private tracks = [
    { title: 'timber', artist: 'pitbull', audio: '/audio/Timber-Pitbull&Kesha.mp3', lrc: '/lyrics/Timber_enhanced.lrc' },
    { title: 'Wake', artist: 'Hillsong', audio: '/audio/wake-Hillsong.mp3', lrc: '/lyrics/wake_enhanced.lrc' },
    { title: '千里之外', artist: '周杰伦', audio: '/audio/千里之外-周杰伦.mp3', lrc: '/lyrics/千里之外_enhanced.lrc' },
    { title: 'Drown', artist: 'Martin Garrix', audio: '/audio/drown-Martin Garrix.mp3' } // Using Zero-Config auto-compute
  ];

  constructor() {
    this.musicSource = document.getElementById('musicSource') as HTMLAudioElement;
    this.playBtn = document.getElementById('playBtn') as HTMLButtonElement;
    const canvas = document.getElementById('lyricCanvas') as HTMLCanvasElement;

    this.audioEngine = new AudioEngine();
    this.lyricEngine = new LyricEngine();
    this.renderEngine = new RenderEngine(canvas);

    this.init();
    this.createUI();
  }

  private async init() {
    await this.audioEngine.init(this.musicSource);

    // Auto load first track
    await this.loadTrack(this.trackIndex);

    this.playBtn.addEventListener('click', () => this.togglePlayback());
    this.musicSource.addEventListener('ended', () => this.nextTrack());

    this.animate();
  }

  private async loadTrack(index: number) {
    const track = this.tracks[index];
    console.log(`[App] Switching to: ${track.title}`);

    this.renderEngine.transitionTo("LOADING AI LYRICS...");

    try {
      this.musicSource.src = track.audio;
      this.musicSource.load();

      // 🚀 Fully Backward Compatible Zero-Config Logic:
      // If 'track.lrc' is explicitly defined, trust and use it (for legacy files).
      // Otherwise, auto-compute the local lrc file path from the audio path.
      const lrcPath = (track as any).lrc || track.audio.replace('/audio/', '/lyrics/').replace(/\.[^/.]+$/, "_enhanced.lrc");

      // Load Local Enhanced LRC
      const success = await this.lyricEngine.fetchLyrics(track.title, track.artist, lrcPath);

      if (success) {
        document.getElementById('songTitle')!.innerText = track.title;
        document.getElementById('artistName')!.innerText = track.artist;
        this.renderEngine.transitionTo("READY - CLICK PLAY");
      } else {
        this.renderEngine.transitionTo("LRC ERROR: RETRY");
      }

      this.isPlaying = false;
    } catch (err) {
      console.error('Track loading error:', err);
      this.renderEngine.transitionTo("NETWORK ERROR");
    }
  }

  private createUI() {
    const existing = document.getElementById('trackDock');
    if (existing) existing.remove();

    const dock = document.createElement('div');
    dock.id = 'trackDock';
    dock.innerHTML = `
      <div class="dock-container">
        ${this.tracks.map((t, i) => `
          <button class="track-btn ${i === this.trackIndex ? 'active' : ''}" id="btn-track-${i}">
            ${t.title}
          </button>
        `).join('')}
      </div>
    `;
    document.body.appendChild(dock);

    this.tracks.forEach((_, i) => {
      document.getElementById(`btn-track-${i}`)?.addEventListener('click', () => this.changeTrack(i));
    });
  }

  public async changeTrack(index: number) {
    if (index === this.trackIndex) return;
    this.trackIndex = index;

    this.musicSource.pause();
    this.isPlaying = false;
    document.body.classList.remove('isPlaying');
    this.playBtn.innerText = "PLAY";

    document.querySelectorAll('.track-btn').forEach((b, i) => {
      b.classList.toggle('active', i === index);
    });

    await this.loadTrack(index);
  }

  private togglePlayback() {
    if (this.isPlaying) {
      this.musicSource.pause();
      this.playBtn.innerText = "PLAY";
      document.body.classList.remove('isPlaying');
    } else {
      this.musicSource.play();
      this.playBtn.innerText = "PAUSE";
      this.audioEngine.resume();
      document.body.classList.add('isPlaying');
    }
    this.isPlaying = !this.isPlaying;
  }

  private nextTrack() {
    const next = (this.trackIndex + 1) % this.tracks.length;
    this.changeTrack(next);
  }

  private animate() {
    const currentTime = this.musicSource.currentTime;
    const beat = this.audioEngine.getBeatIntensity();

    const lyricResult = this.lyricEngine.getLineAt(currentTime);
    // Anti-Crash Sync: Check null safety, ensure we only refresh on a new line
    if (lyricResult && lyricResult !== (this.renderEngine as any).current?.line) {
      this.renderEngine.transitionTo(lyricResult);
    }

    this.renderEngine.draw(beat, currentTime);
    requestAnimationFrame(() => this.animate());
  }
}

window.addEventListener('load', () => {
  (window as any).app = new App();
});
