import gsap from 'gsap';
import type { LyricLine } from './lyric_engine';

export interface RenderState {
  line: LyricLine | null;
  opacity: number;
  scale: number;
  y: number;
  align: CanvasTextAlign;
}

export class RenderEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr: number;

  private current: RenderState = {
    line: null,
    opacity: 1,
    scale: 1,
    y: 0,
    align: 'center'
  };

  constructor(canvasElement: HTMLCanvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d')!;
    this.dpr = window.devicePixelRatio || 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize() {
    this.canvas.width = window.innerWidth * this.dpr;
    this.canvas.height = window.innerHeight * this.dpr;
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
  }

  transitionTo(line: LyricLine | string) {
    const isString = typeof line === 'string';
    const text = isString ? line : line.text;
    
    // Cotodama style often uses randomized but structured layout
    const aligns: CanvasTextAlign[] = ['left', 'center', 'right'];
    const nextAlign = aligns[Math.floor(Math.random() * aligns.length)];

    gsap.to(this.current, {
      opacity: 0,
      y: -20,
      duration: 0.3,
      onComplete: () => {
        this.current.line = isString ? { text, time: 0 } as LyricLine : line;
        this.current.align = nextAlign;
        this.current.y = 20;
        gsap.to(this.current, {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: "expo.out"
        });
      }
    });
  }

  draw(beat: number, currentTime: number) {
    const { width, height } = this.canvas;
    this.ctx.clearRect(0, 0, width, height);
    if (!this.current.line) return;

    // Use safe margins
    const margin = width * 0.15;
    const availableWidth = width - margin * 2;

    this.ctx.save();
    this.ctx.translate(width / 2, height / 2);

    // Apply rhythmic pulse (Beat)
    const pulse = 1 + beat * 0.1;
    this.ctx.scale(pulse, pulse);
    this.ctx.globalAlpha = this.current.opacity;

    // Cotodama Font Setup (Physical TLCD Mode: Black text on White bg)
    this.ctx.fillStyle = "black";
    this.ctx.textAlign = "left"; 
    this.ctx.textBaseline = "middle";
    this.ctx.font = `900 ${70 * this.dpr}px 'Outfit', 'Noto Sans SC'`;
    this.ctx.strokeStyle = "white";
    this.ctx.lineWidth = 4 * this.dpr;

    const line = this.current.line;
    if (line.chars) {
      const timeInLine = currentTime - line.time;
      
      // 1. Pre-measure total width for scaling and centering
      let totalWidth = 0;
      const charMetrics = line.chars.map(c => {
        const m = this.ctx.measureText(c.char).width;
        totalWidth += m;
        return m;
      });

      // 2. Dynamic Scaling to prevent overflow
      let activeScale = 1;
      if (totalWidth > availableWidth) {
        activeScale = availableWidth / totalWidth;
        this.ctx.scale(activeScale, activeScale);
      }

      // 3. Calculate starting X based on alignment (in unscaled units)
      let currentX = 0;
      const unscaledMarginX = (availableWidth / 2) / activeScale;
      
      if (this.current.align === 'left') {
        currentX = -unscaledMarginX;
      } else if (this.current.align === 'right') {
        currentX = unscaledMarginX - totalWidth;
      } else {
        currentX = -totalWidth / 2; // Center
      }

      // Determine Animation Type for this line (Random but stable per line)
      const animPool = ['splinter', 'roller', 'split'];
      const animType = animPool[Math.floor((line.time * 777) % animPool.length)];
      
      // 4. Render Characters with Artistic Chaos (GSAP Style)
      line.chars.forEach((c, i) => {
        const isSpace = c.char === ' ';
        const charWidth = isSpace ? charMetrics[i] * 1.8 : charMetrics[i]; // Boost word spacing
        
        // Return to standard progress (Precision Word-Level Ready)
        const charProgress = Math.max(0, Math.min(1, (timeInLine - c.timeOffset) / 0.5));
        
        // GSAP-Style Chaos Parameters
        const chaosSeed = (line.time * 1000 + i * 537) % 1000;
        const randomYOffset = Math.sin(chaosSeed) * 12 * this.dpr; 
        const randomRot = Math.cos(chaosSeed) * 0.15; 
        
        // Musical Floating
        const floatY = Math.sin(currentTime * 3 + i * 0.5) * 6 * this.dpr;
        
        this.ctx.save();
        
        // --- ANIMATION TYPES ---
        if (animType === 'splinter') {
          // Splinter: Elastic Zoom & Fly-In
          const entryScale = 0.2 + charProgress * 0.8;
          const entryRotate = randomRot * (1 - charProgress) * 2;
          const targetY = (this.current.y * this.dpr) + randomYOffset + floatY;
          const animatedY = targetY + (1 - charProgress) * -60 * this.dpr;

          this.ctx.globalAlpha = charProgress * this.current.opacity;
          this.ctx.translate(currentX + charWidth / 2, animatedY);
          this.ctx.rotate(randomRot + entryRotate);
          this.ctx.scale(entryScale, entryScale);
        } else if (animType === 'roller') {
          // Roller: Standard Lead-in Sync (Optimized)
          // Hit the center (rollProgress=1) exactly at the timestamp.
          // Duration: 0.4s, Pre-roll: 0.35s (leaves 50ms buffer for punch).
          const syncPreRoll = 0.35; 
          const rollProgress = Math.max(0, Math.min(1, (timeInLine - (c.timeOffset - syncPreRoll)) / 0.4));
          
          // Angle: -90 (hidden) to 0 (front-facing)
          const angle = (1 - rollProgress) * -Math.PI / 2.1; 
          
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          
          // Optimized Squash
          const scaleY = Math.pow(Math.abs(cos), 2.8); 
          const radius = 50 * this.dpr;
          const yOffset = sin * radius;
          
          // Visual Vanishing at edges
          this.ctx.globalAlpha = rollProgress * this.current.opacity * Math.max(0, cos);
          
          this.ctx.translate(currentX + charWidth / 2, (this.current.y * this.dpr) + yOffset + floatY + randomYOffset);
          this.ctx.scale(1, scaleY);
          this.ctx.transform(1, sin * 0.15, 0, 1, 0, 0); // Subtle 3D lean
          
          // High-intensity flash on strike
          if (rollProgress > 0.8) {
             const flash = (1 - rollProgress) * 5;
             this.ctx.shadowBlur = 15;
             this.ctx.shadowColor = `rgba(255,255,255,${flash})`;
          }
        } else {
          // Split: Convergence (Inspired by split.md)
          // Alternating fly-in from top/bottom
          const direction = (i % 2 === 0) ? -1 : 1;
          const yStart = direction * 150 * this.dpr;
          const currentYPost = (this.current.y * this.dpr) + randomYOffset + floatY;
          
          // Elastic back-out movement
          const jump = Math.sin((1 - charProgress) * Math.PI) * 20 * this.dpr;
          const animatedY = currentYPost + (yStart * (1 - charProgress)) - jump;
          
          const entryRotate = (1 - charProgress) * direction * 0.8;
          
          this.ctx.globalAlpha = charProgress * this.current.opacity;
          this.ctx.translate(currentX + charWidth / 2, animatedY);
          this.ctx.rotate(entryRotate + randomRot);
          this.ctx.scale(0.8 + charProgress * 0.2, 0.8 + charProgress * 0.2);
        }
        
        // Sharp Rendering Check
        if (charProgress > 0 && charProgress < 0.15) {
            this.ctx.shadowBlur = 15;
            this.ctx.shadowColor = "white";
        }

        // Beat Response
        if (beat > 0.8) {
          const power = (beat - 0.8) * 2;
          this.ctx.scale(1 + power, 1 + power);
          this.ctx.fillStyle = "#000B"; // Pure black highlight
        }

        // Draw character (Centered) with White Anti-camoufalge Stroke
        this.ctx.strokeText(c.char, -charWidth / 2, 0); 
        this.ctx.fillText(c.char, -charWidth / 2, 0);
        
        this.ctx.restore();
        currentX += charWidth;
      });
    } else {
      this.ctx.textAlign = "center";
      this.ctx.strokeText(line.text, 0, this.current.y * this.dpr);
      this.ctx.fillText(line.text, 0, this.current.y * this.dpr);
    }

    this.ctx.restore();
  }
}
