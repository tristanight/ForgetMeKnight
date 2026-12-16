import type { SpriteBank } from './art/sprites';
import { DRAGON_FLYBY_SECONDS, GROUND_Y } from './constants';
import type { EnvironmentTheme } from './obstacles';
import type { Palette } from './palette';
import { drawSprite, drawSpriteScaled } from './pixel';
import { Rng } from './rng';

type DecorKind = 'flower' | 'tuft' | 'stone';

interface Decor {
  kind: DecorKind;
  x: number;
  phase: number;
  variant: number;
  size: number;
}

interface Cloud {
  x: number;
  y: number;
  variant: number;
}

interface Star {
  x: number;
  y: number;
  phase: number;
  big: boolean;
}

interface Pebble {
  x: number;
  y: number;
  w: number;
}

const MOON = [
  '..#####..',
  '.#####...',
  '#####....',
  '####.....',
  '####.....',
  '####.....',
  '#####....',
  '.#####...',
  '..#####..',
];

const RIVER_DEPTH = 54;

export class World {
  time = 0;
  scroll = 0;
  viewW = 480;
  private decor: Decor[] = [];
  private spawnCursor = 0;
  private clouds: Cloud[] = [];
  private stars: Star[] = [];
  private pebbles: Pebble[] = [];
  private rng = new Rng(0x51f15e);
  private dragonT = -1;
  theme: EnvironmentTheme = 'earth';

  constructor() {
    this.seedSky();
    this.fillDecor();
  }

  private seedSky(): void {
    this.clouds = [
      { x: 30, y: 42, variant: 0 },
      { x: 210, y: 74, variant: 1 },
      { x: 360, y: 36, variant: 0 },
      { x: 500, y: 92, variant: 1 },
      { x: 640, y: 54, variant: 0 },
    ];
    this.stars = Array.from({ length: 30 }, () => ({
      x: this.rng.range(0, 700),
      y: this.rng.range(16, 120),
      phase: this.rng.range(0, Math.PI * 2),
      big: this.rng.chance(0.2),
    }));
    this.pebbles = Array.from({ length: 34 }, () => ({
      x: this.rng.range(0, 680),
      y: this.rng.range(7, 20),
      w: this.rng.chance(0.3) ? 2 : 1,
    }));
  }

  setView(width: number): void {
    this.viewW = width;
    for (const cloud of this.clouds) {
      if (cloud.x > width + 120) cloud.x = this.rng.range(-40, width);
    }
    this.fillDecor();
  }

  setTheme(theme: EnvironmentTheme): void {
    this.theme = theme;
  }

  private nextDecorGap(): number {
    return this.rng.range(34, 92);
  }

  private spawnDecor(x: number): void {
    const roll = this.rng.next();
    let kind: DecorKind = 'flower';
    if (roll > 0.44 && roll <= 0.8) kind = 'tuft';
    else if (roll > 0.8) kind = 'stone';
    this.decor.push({
      kind,
      x,
      phase: this.rng.range(0, 1),
      variant: this.rng.int(0, 1),
      size: this.rng.chance(0.25) ? 2 : 1,
    });
  }

  private fillDecor(): void {
    if (this.decor.length === 0) {
      this.spawnCursor = -20;
      while (this.spawnCursor < this.viewW + 60) {
        this.spawnDecor(this.spawnCursor);
        this.spawnCursor += this.nextDecorGap();
      }
      return;
    }
    while (this.spawnCursor < this.viewW + 60) {
      this.spawnCursor += this.nextDecorGap();
      this.spawnDecor(this.spawnCursor);
    }
  }

  update(dt: number, speed: number, viewW: number): void {
    this.time += dt;
    this.viewW = viewW;
    this.scroll += speed * dt;
    this.spawnCursor -= speed * dt;

    for (const cloud of this.clouds) {
      cloud.x -= (speed * 0.12 + 2) * dt;
      if (cloud.x < -60) {
        cloud.x = viewW + this.rng.range(10, 90);
        cloud.y = this.rng.range(28, 104);
        cloud.variant = this.rng.int(0, 1);
      }
    }

    for (const item of this.decor) item.x -= speed * dt;
    this.decor = this.decor.filter((item) => item.x > -24);
    this.fillDecor();

    if (this.dragonT >= 0) {
      this.dragonT += dt;
      if (this.dragonT > DRAGON_FLYBY_SECONDS) this.dragonT = -1;
    }
  }

  triggerDragon(): void {
    this.dragonT = 0;
  }

  get dragonActive(): boolean {
    return this.dragonT >= 0;
  }

  twinklingCount(): number {
    let count = 0;
    for (const item of this.decor) {
      if (item.kind === 'flower' && this.isTwinkle(item)) count += 1;
    }
    return count;
  }

  private isTwinkle(item: Decor): boolean {
    const cycle = (this.time * 0.32 + item.phase) % 1;
    return cycle > 0.9;
  }

  drawSky(ctx: CanvasRenderingContext2D, palette: Palette, night: number, bank: SpriteBank): void {
    const w = this.viewW;

    if (night > 0.02) {
      ctx.globalAlpha = Math.min(1, night * 1.2);
      for (const star of this.stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(this.time * 1.8 + star.phase);
        ctx.globalAlpha = night * twinkle;
        ctx.fillStyle = palette.ink;
        const x = star.x % (w + 40);
        if (x > w) continue;
        ctx.fillRect(Math.round(x), Math.round(star.y), star.big ? 2 : 1, star.big ? 2 : 1);
        if (star.big && twinkle > 0.8) {
          ctx.fillRect(Math.round(x - 1), Math.round(star.y + 1), 4, 1);
          ctx.fillRect(Math.round(x + 1), Math.round(star.y - 1), 1, 4);
        }
      }
      ctx.globalAlpha = night;
      this.drawMoon(ctx, palette, w - 74, 34);
      ctx.globalAlpha = 1;
    }

    if (night < 0.98) {
      ctx.globalAlpha = 1 - night;
      this.drawSun(ctx, palette, w - 74, 36);
      ctx.globalAlpha = 1;
    }

    for (const cloud of this.clouds) {
      if (cloud.x > w + 50 || cloud.x < -60) continue;
      ctx.globalAlpha = 0.9;
      drawSprite(ctx, bank.cloud[cloud.variant], cloud.x, cloud.y);
      ctx.globalAlpha = 1;
    }
    this.drawDither(ctx, palette, night);
  }

  private drawDither(ctx: CanvasRenderingContext2D, palette: Palette, night: number): void {
    ctx.save();
    const drift = Math.floor(this.time * 7) % 4;
    const shimmer = 0.72 + 0.28 * Math.sin(this.time * 2.4);
    ctx.globalAlpha = (0.035 + (1 - night) * 0.055) * shimmer;
    ctx.fillStyle = palette.ink;
    for (let y = 8; y < 82; y += 4) {
      for (let x = ((y / 4) % 2) - drift; x < this.viewW; x += 4) ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = (0.035 + night * 0.08) * (1.05 - shimmer * 0.25);
    ctx.fillStyle = palette.paper;
    for (let y = 10; y < 82; y += 4) {
      for (let x = ((y / 4 + 1) % 2) + drift; x < this.viewW; x += 4) ctx.fillRect(x, y, 1, 1);
    }
    ctx.restore();
  }

  private drawSun(ctx: CanvasRenderingContext2D, palette: Palette, x: number, y: number): void {
    const rows = ['..###..', '.#ooo#.', '#ooooo#', '#ooooo#', '#ooooo#', '.#ooo#.', '..###..'];
    for (let row = 0; row < rows.length; row += 1) {
      for (let col = 0; col < rows[row].length; col += 1) {
        const ch = rows[row][col];
        if (ch === '.') continue;
        ctx.fillStyle = ch === '#' ? palette.ink : palette.paper;
        ctx.fillRect(x + col, y + row, 1, 1);
      }
    }
    ctx.fillStyle = palette.ink;
    ctx.fillRect(x + 3, y - 3, 1, 2);
    ctx.fillRect(x + 3, y + 8, 1, 2);
    ctx.fillRect(x - 3, y + 3, 2, 1);
    ctx.fillRect(x + 8, y + 3, 2, 1);
  }

  private drawMoon(ctx: CanvasRenderingContext2D, palette: Palette, x: number, y: number): void {
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = palette.gold;
    ctx.fillRect(x - 4, y - 4, 17, 17);
    ctx.globalAlpha = 0.32;
    ctx.fillRect(x - 2, y - 2, 13, 13);
    for (let row = 0; row < MOON.length; row += 1) {
      for (let col = 0; col < MOON[row].length; col += 1) {
        if (MOON[row][col] === '#') {
          ctx.globalAlpha = 1;
          ctx.fillStyle = palette.gold;
          ctx.fillRect(x + col, y + row, 1, 1);
        }
      }
    }
    ctx.restore();
  }

  drawThemeBackdrop(ctx: CanvasRenderingContext2D, palette: Palette): void {
    const w = this.viewW;
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = palette.soft;
    if (this.theme === 'earth') {
      for (let x = -20; x < w + 80; x += 92) {
        const px = Math.round(x - (this.scroll * 0.08) % 92);
        ctx.fillRect(px, 151, 70, 2);
        ctx.fillRect(px + 14, 148, 42, 3);
        ctx.fillRect(px + 27, 145, 16, 3);
      }
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = palette.ink;
      for (let x = 28; x < w + 80; x += 118) {
        const px = Math.round(x - (this.scroll * 0.18) % 118);
        ctx.fillRect(px, 177, 3, 39);
        ctx.fillRect(px - 7, 181, 17, 3);
        ctx.fillRect(px - 4, 174, 3, 11);
        ctx.fillRect(px + 5, 176, 3, 10);
      }
    } else if (this.theme === 'wind') {
      for (let x = -30; x < w + 100; x += 76) {
        const px = Math.round(x - (this.scroll * 0.16) % 76);
        ctx.fillRect(px + 20, 143, 5, 73);
        ctx.fillRect(px + 5, 151, 36, 15);
        ctx.fillRect(px + 10, 140, 28, 17);
        ctx.fillRect(px + 15, 132, 18, 14);
      }
    } else if (this.theme === 'fire') {
      for (let x = -20; x < w + 60; x += 84) {
        const px = Math.round(x - (this.scroll * 0.12) % 84);
        ctx.fillRect(px, 190, 30, 8);
        ctx.fillRect(px + 6, 185, 24, 7);
        ctx.fillRect(px + 13, 181, 12, 6);
      }
    } else if (this.theme === 'ice') {
      for (let x = -20; x < w + 70; x += 82) {
        const px = Math.round(x - (this.scroll * 0.1) % 82);
        ctx.fillRect(px + 10, 143, 5, 73);
        ctx.fillRect(px + 2, 153, 28, 3);
        ctx.fillRect(px + 19, 132, 5, 84);
      }
    } else {
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = palette.blue;
      for (let x = -30; x < w + 80; x += 58) {
        const px = Math.round(x - (this.scroll * 0.22) % 58);
        ctx.fillRect(px, 185, 46, 4);
        ctx.fillRect(px + 8, 180, 28, 5);
        ctx.fillRect(px + 18, 175, 11, 5);
      }
      ctx.fillStyle = palette.paper;
      for (let x = -12; x < w + 70; x += 67) {
        const px = Math.round(x - (this.scroll * 0.28) % 67);
        ctx.fillRect(px, 191, 22, 2);
      }
    }
    ctx.restore();
  }

  drawIntermission(ctx: CanvasRenderingContext2D, palette: Palette, bank: SpriteBank, t: number): void {
    const platformX = this.viewW * 0.62;
    const approach = Math.min(1, Math.max(0, (t - 0.4) / 1.55));
    const dragonArrival = 2.35;
    const dragonProgress = Math.min(1, Math.max(0, (t - dragonArrival) / 2.35));
    ctx.fillStyle = palette.ink;
    ctx.fillRect(Math.round(platformX - 10), GROUND_Y - 44, 100, 3);
    ctx.fillStyle = palette.soft;
    ctx.fillRect(Math.round(platformX + 4), GROUND_Y - 41, 5, 41);
    ctx.fillRect(Math.round(platformX + 72), GROUND_Y - 41, 5, 41);
    drawSprite(ctx, bank.horseIdle, 54, GROUND_Y - 44);
    const knightX = 78 + approach * (platformX - 98);
    drawSprite(ctx, bank.knightStand, knightX, GROUND_Y - 34);
    const princessX = platformX + 33;
    if (t < dragonArrival) drawSprite(ctx, bank.princessStand, princessX, GROUND_Y - 70);
    if (dragonProgress > 0) {
      const x = platformX + 20 + dragonProgress * (this.viewW + 100);
      const y = 42 - dragonProgress * 90;
      drawSpriteScaled(ctx, bank.dragonSmall, x, y, 1.35, true);
      drawSprite(ctx, bank.princessHeld, x + 22, GROUND_Y - 70 - dragonProgress * 94);
    }
  }

  drawGround(ctx: CanvasRenderingContext2D, palette: Palette): void {
    const w = this.viewW;
    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, GROUND_Y, w, 2);
    ctx.fillStyle = palette.soft;
    ctx.fillRect(0, GROUND_Y + 5, w, 1);

    if (this.theme === 'water') {
      ctx.fillStyle = palette.blue;
      ctx.fillRect(0, GROUND_Y + 2, w, RIVER_DEPTH);
      ctx.fillStyle = palette.paper;
      for (let x = -24; x < w + 40; x += 42) {
        const px = Math.round(x - (this.scroll * 0.25) % 42);
        ctx.fillRect(px, GROUND_Y + 7, 18, 2);
        ctx.fillRect(px + 14, GROUND_Y + 15, 12, 2);
      }
      return;
    }

    // Grass ticks along the verge.
    const tickOffset = this.scroll % 11;
    for (let x = -11; x < w + 11; x += 11) {
      const px = Math.round(x - tickOffset);
      const index = Math.round((x + tickOffset) / 11);
      const height = [1, 2, 1, 3, 2][((index % 5) + 5) % 5];
      ctx.fillStyle = palette.ink;
      ctx.fillRect(px, GROUND_Y - height, 1, height);
    }

    // Pebbles and dashes below the line.
    for (const pebble of this.pebbles) {
      const x = ((pebble.x - this.scroll) % 680 + 680) % 680;
      if (x > w) continue;
      ctx.fillStyle = palette.soft;
      ctx.fillRect(Math.round(x), GROUND_Y + pebble.y, pebble.w, 1);
      if (pebble.w === 2) ctx.fillRect(Math.round(x), GROUND_Y + pebble.y + 1, 1, 1);
    }
  }

  drawDecor(ctx: CanvasRenderingContext2D, palette: Palette, bank: SpriteBank): void {
    for (const item of this.decor) {
      if (item.x < -12 || item.x > this.viewW + 8) continue;
      if (item.kind === 'flower') {
        const twinkle = this.isTwinkle(item);
        ctx.fillStyle = palette.ink;
        ctx.fillRect(Math.round(item.x + 3), GROUND_Y - 4, 1, 4);
        ctx.fillStyle = palette.blue;
        ctx.fillRect(Math.round(item.x + 1), GROUND_Y - 4, 2, 1);
        ctx.fillRect(Math.round(item.x + 4), GROUND_Y - 5, 2, 1);
        drawSprite(ctx, twinkle ? bank.flowerTwinkle : bank.flower, item.x, GROUND_Y - 11);
        if (twinkle) {
          ctx.fillStyle = palette.gold;
          const cx = Math.round(item.x + 3);
          ctx.fillRect(cx, GROUND_Y - 13, 1, 1);
          ctx.fillRect(cx - 2, GROUND_Y - 8, 1, 1);
          ctx.fillRect(cx + 2, GROUND_Y - 8, 1, 1);
        }
      } else if (item.kind === 'tuft') {
        drawSprite(ctx, bank.tuft[item.variant], item.x, GROUND_Y - 7, item.variant === 1);
      } else {
        ctx.fillStyle = palette.soft;
        ctx.fillRect(Math.round(item.x), GROUND_Y - 1, item.size + 1, 1);
        ctx.fillRect(Math.round(item.x) + 1, GROUND_Y - 2, item.size, 1);
      }
    }
  }

  drawDragon(ctx: CanvasRenderingContext2D, palette: Palette, bank: SpriteBank): void {
    if (this.dragonT < 0) return;
    const progress = this.dragonT / DRAGON_FLYBY_SECONDS;
    const x = -70 + progress * (this.viewW + 180);
    const y = 44 + Math.sin(this.dragonT * 1.7) * 7;
    drawSprite(ctx, bank.dragonSmall, x, y);
    // The princess, a small rose shape in the dragon's claws.
    ctx.fillStyle = palette.rose;
    ctx.fillRect(Math.round(x + 20), Math.round(y + 22), 3, 4);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(Math.round(x + 21), Math.round(y + 20), 1, 2);
    ctx.fillStyle = palette.ink;
    ctx.fillRect(Math.round(x + 22), Math.round(y + 23), 1, 1);
  }
}
