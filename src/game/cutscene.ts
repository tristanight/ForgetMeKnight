import type { SpriteBank } from './art/sprites';
import { GROUND_Y } from './constants';
import type { Palette } from './palette';
import { drawSprite, drawSpriteScaled } from './pixel';

const DURATION = 15.4;
const DRAGON_SCALE = 2;

const LINES: Array<[number, string]> = [
  [0.5, 'Below the castle, the princess gathered forget-me-nots.'],
  [4.7, 'Then the sky grew teeth.'],
  [6.35, 'SAVE ME!'],
  [9.0, 'The dragon took her beyond the hills.'],
  [11.0, "The knight did not ask the horse's opinion."],
  [13.1, 'He rode.'],
];

interface Point {
  x: number;
  y: number;
}

function bezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export class Cutscene {
  t = 0;
  done = false;
  private lineIndex = -1;
  private scroll = 0;
  private onCaption: (text: string | null) => void;
  private onDone: () => void;

  constructor(onCaption: (text: string | null) => void, onDone: () => void) {
    this.onCaption = onCaption;
    this.onDone = onDone;
  }

  reset(): void {
    this.t = 0;
    this.done = false;
    this.lineIndex = -1;
    this.scroll = 0;
    this.onCaption(null);
  }

  skip(): void {
    if (this.done) return;
    this.done = true;
    this.onCaption(null);
    this.onDone();
  }

  update(dt: number): void {
    if (this.done) return;
    this.t += dt;
    for (let i = 0; i < LINES.length; i += 1) {
      if (this.lineIndex < i && this.t >= LINES[i][0]) {
        this.lineIndex = i;
        this.onCaption(LINES[i][1]);
      }
    }
    if (this.t > 11.6) this.scroll += dt * 170;
    if (this.t >= DURATION) {
      this.done = true;
      this.onCaption(null);
      this.onDone();
    }
  }

  draw(ctx: CanvasRenderingContext2D, bank: SpriteBank, palette: Palette, viewW: number): void {
    const t = this.t;
    const scroll = this.scroll;

    // Sky details.
    drawSprite(ctx, bank.cloud[0], ((70 - scroll * 0.18) % (viewW + 120) + viewW + 120) % (viewW + 120) - 60, 30);
    drawSprite(ctx, bank.cloud[1], ((viewW - 60 - scroll * 0.12) % (viewW + 120) + viewW + 120) % (viewW + 120) - 60, 70);

    // One distant castle anchors the opening scene from the left edge. Its
    // low-opacity treatment keeps the horse and knight readable in front.
    const kingdomScroll = scroll * 0.08;
    ctx.save();
    ctx.globalAlpha = 0.28;
    drawSpriteScaled(ctx, bank.castle, -108 - kingdomScroll, GROUND_Y - bank.castle.h * 1.92, 1.92);
    ctx.restore();

    // Ground line and verge.
    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, GROUND_Y, viewW, 2);
    ctx.fillStyle = palette.soft;
    ctx.fillRect(0, GROUND_Y + 5, viewW, 1);
    const tickOffset = scroll % 11;
    for (let x = -11; x < viewW + 11; x += 11) {
      const px = Math.round(x - tickOffset);
      const index = Math.round((x + tickOffset) / 11);
      const height = [1, 2, 1, 3, 2][((index % 5) + 5) % 5];
      ctx.fillStyle = palette.ink;
      ctx.fillRect(px, GROUND_Y - height, 1, height);
    }

    // Meadow flowers and tufts.
    const flowerXs = [40, 120, 170, 235, 300, 345, 410, 470, 540];
    for (let i = 0; i < flowerXs.length; i += 1) {
      const x = flowerXs[i] - scroll;
      if (x < -10 || x > viewW + 10) continue;
      ctx.fillStyle = palette.ink;
      ctx.fillRect(Math.round(x + 3), GROUND_Y - 4, 1, 4);
      drawSprite(ctx, bank.flower, x, GROUND_Y - 11);
      if (i % 3 === 0 && Math.sin(t * 2.1 + i) > 0.75) {
        ctx.fillStyle = palette.gold;
        ctx.fillRect(Math.round(x + 3), GROUND_Y - 13, 1, 1);
      }
    }
    for (let i = 0; i < 6; i += 1) {
      const x = 90 + i * 78 - scroll;
      if (x < -10 || x > viewW) continue;
      drawSprite(ctx, bank.tuft[i % 2], x, GROUND_Y - 7, i % 2 === 0);
    }

    // The grazing horse and the princess.
    const horseX = 128;
    const horseY = GROUND_Y - 44;
    drawSprite(ctx, bank.horseIdle, horseX, horseY);

    const princessX = 258;
    const princessBob = Math.round(Math.sin(t * 1.8) * 1);
    if (t < 6.2) {
      drawSprite(ctx, bank.princessStand, princessX, GROUND_Y - 26 + princessBob);
      // A picked flower in her hand.
      if (Math.floor(t * 1.4) % 2 === 0) drawSprite(ctx, bank.flower, princessX + 13, GROUND_Y - 17);
    }

    // The walking knight.
    if (t >= 8.5 && t < 10.35) {
      const progress = clamp01((t - 8.5) / 1.85);
      const kx = -30 + progress * 128;
      drawSprite(ctx, bank.knightStand, kx, GROUND_Y - 34 + (Math.floor(t * 9) % 2));
    }

    // The dragon's swoop.
    if (t >= 4.2 && t < 10.0) {
      let point: Point;
      let flip = false;
      if (t < 6.7) {
        const u = ease(clamp01((t - 4.2) / 2.5));
        point = bezier({ x: viewW + 70, y: -40 }, { x: viewW * 0.72, y: 26 }, { x: princessX, y: GROUND_Y - 44 }, u);
      } else {
        const u = ease(clamp01((t - 6.7) / 3.3));
        point = bezier(
          { x: princessX, y: GROUND_Y - 44 },
          { x: viewW * 0.82, y: -10 },
          { x: viewW + 90, y: -80 },
          u,
        );
        flip = true;
      }
      drawSpriteScaled(
        ctx,
        bank.dragon[Math.floor(t * 7) % 2],
        point.x - 34 * DRAGON_SCALE,
        point.y - 22 * DRAGON_SCALE,
        DRAGON_SCALE,
        flip,
      );
      if (t >= 6.2 && t < 9.2) {
        const carried = bezier(
          { x: princessX, y: GROUND_Y - 44 },
          { x: viewW * 0.82, y: -10 },
          { x: viewW + 90, y: -80 },
          ease(clamp01((t - 6.7) / 3.3)),
        );
        drawSprite(ctx, bank.princessHeld, carried.x - 8, carried.y + 16);
      }
    }

    // The mounted knight, rearing and then riding.
    if (t >= 10.35) {
      const rear = t < 11.55;
      if (rear) {
        drawSprite(ctx, bank.horseRear, horseX, GROUND_Y - 48);
        drawSprite(ctx, bank.rider, horseX + 16, GROUND_Y - 48 - 9);
      } else {
        const frame = Math.floor(t * 10) % 4;
        drawSprite(ctx, bank.horseGallop[frame], horseX, horseY + (frame % 2 === 0 ? 0 : -1));
        drawSprite(ctx, bank.rider, horseX + 16, horseY - 9 + (frame % 2));
        // Gallop dust.
        if (Math.floor(t * 8) % 2 === 0) {
          ctx.fillStyle = palette.soft;
          ctx.fillRect(horseX - 2, GROUND_Y - 2, 2, 1);
          ctx.fillRect(horseX - 6, GROUND_Y - 4, 1, 1);
        }
      }
    }

    // Fade to the title page.
    if (t > 14.4) {
      ctx.globalAlpha = clamp01((t - 14.4) / 1.0);
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, viewW, 270);
      ctx.globalAlpha = 1;
    }
  }
}
