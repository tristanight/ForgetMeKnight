import type { Palette } from './palette';

/**
 * Original pixel art is authored as tiny character grids:
 *   . transparent   # ink   o paper   + soft ink
 *   b cornflower    g gold  r rose
 * The baker maps those tokens through the active palette, so a day/night
 * crossfade recolours every sprite without a second set of assets.
 */
export type ColorKey = keyof Palette;

const TOKEN: Record<string, ColorKey> = {
  '#': 'ink',
  o: 'paper',
  '+': 'soft',
  b: 'blue',
  g: 'gold',
  r: 'rose',
};

export interface SpriteDef {
  w: number;
  h: number;
  rows: string[];
}

export interface Sprite {
  w: number;
  h: number;
  canvas: HTMLCanvasElement;
}

export function bake(def: SpriteDef, palette: Palette): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = def.w;
  canvas.height = def.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < def.h; y += 1) {
    const row = def.rows[y] ?? '';
    let x = 0;
    while (x < def.w) {
      const token = row[x] ?? '.';
      if (token === '.' || !(token in TOKEN)) {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < def.w && row[x + run] === token) run += 1;
      ctx.fillStyle = palette[TOKEN[token]];
      ctx.fillRect(x, y, run, 1);
      x += run;
    }
  }

  return { w: def.w, h: def.h, canvas };
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  flip = false,
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  if (flip) {
    ctx.save();
    ctx.translate(px + sprite.w, py);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite.canvas, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(sprite.canvas, px, py);
  }
}

function drawSpriteSolid(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  color: string,
  flip = false,
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const mask = document.createElement('canvas');
  mask.width = sprite.w;
  mask.height = sprite.h;
  const maskCtx = mask.getContext('2d');
  if (!maskCtx) return;
  maskCtx.imageSmoothingEnabled = false;
  maskCtx.drawImage(sprite.canvas, 0, 0);
  maskCtx.globalCompositeOperation = 'source-in';
  maskCtx.fillStyle = color;
  maskCtx.fillRect(0, 0, sprite.w, sprite.h);
  ctx.save();
  if (flip) {
    ctx.translate(px + sprite.w, py);
    ctx.scale(-1, 1);
    ctx.drawImage(mask, 0, 0);
  } else {
    ctx.drawImage(mask, px, py);
  }
  ctx.restore();
}

/** Draw a sprite as a single solid colour without painting its transparent pixels. */
export function drawSpriteTinted(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  color: string,
  flip = false,
): void {
  drawSpriteSolid(ctx, sprite, x, y, color, flip);
}

/** Draw the original sprite with a crisp gold silhouette outline. */
export function drawSpriteOutlined(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  outlineColor: string,
  flip = false,
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  ctx.save();
  ctx.globalAlpha = 0.95;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    drawSpriteSolid(ctx, sprite, px + dx, py + dy, outlineColor, flip);
  }
  drawSprite(ctx, sprite, px, py, flip);
  ctx.restore();
}

export function drawSpriteScaled(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  scale: number,
  flip = false,
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const w = sprite.w * scale;
  const h = sprite.h * scale;
  ctx.save();
  if (flip) {
    ctx.translate(px + w, py);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite.canvas, 0, 0, w, h);
  } else {
    ctx.translate(px, py);
    ctx.drawImage(sprite.canvas, 0, 0, w, h);
  }
  ctx.restore();
}

/** A tiny mutable pixel grid used to compose larger sprites from shapes. */
export class PixBuf {
  readonly w: number;
  readonly h: number;
  readonly rows: string[][];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.rows = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  }

  set(x: number, y: number, ch: string): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.w || py >= this.h) return;
    this.rows[py][px] = ch;
  }

  get(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return '.';
    return this.rows[y][x];
  }

  rect(x: number, y: number, w: number, h: number, ch: string): void {
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) this.set(xx, yy, ch);
    }
  }

  hline(x1: number, x2: number, y: number, ch: string): void {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x += 1) this.set(x, y, ch);
  }

  vline(x: number, y1: number, y2: number, ch: string): void {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y += 1) this.set(x, y, ch);
  }

  line(x1: number, y1: number, x2: number, y2: number, ch: string): void {
    let x0 = Math.round(x1);
    let y0 = Math.round(y1);
    const x3 = Math.round(x2);
    const y3 = Math.round(y2);
    const dx = Math.abs(x3 - x0);
    const dy = -Math.abs(y3 - y0);
    const sx = x0 < x3 ? 1 : -1;
    const sy = y0 < y3 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, ch);
      if (x0 === x3 && y0 === y3) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** A two-pixel-ish limb line; offsets perpendicular to the dominant axis. */
  limb(x1: number, y1: number, x2: number, y2: number, ch: string, width = 2): void {
    this.line(x1, y1, x2, y2, ch);
    const horizontal = Math.abs(x2 - x1) > Math.abs(y2 - y1);
    for (let i = 1; i < width; i += 1) {
      this.line(x1 + (horizontal ? 0 : i), y1 + (horizontal ? i : 0), x2 + (horizontal ? 0 : i), y2 + (horizontal ? i : 0), ch);
    }
  }

  blit(def: SpriteDef, ox: number, oy: number): void {
    for (let y = 0; y < def.h; y += 1) {
      const row = def.rows[y];
      for (let x = 0; x < def.w; x += 1) {
        const ch = row[x] ?? '.';
        if (ch !== '.') this.set(ox + x, oy + y, ch);
      }
    }
  }

  /** Scanline-fill a simple polygon (points in pixel coordinates). */
  poly(points: Array<[number, number]>, ch: string): void {
    if (points.length < 3) return;
    const ys = points.map(([, y]) => y);
    const minY = Math.max(0, Math.floor(Math.min(...ys)));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(...ys)));
    for (let y = minY; y <= maxY; y += 1) {
      const hits: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          hits.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const from = Math.ceil(hits[i]);
        const to = Math.floor(hits[i + 1]);
        for (let x = from; x <= to; x += 1) this.set(x, y, ch);
      }
    }
  }

  /** Add a 1px border around all paper cells, growing the silhouette outward. */
  outline(border = '#', fill = 'o'): void {
    const edges: Array<[number, number]> = [];
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        if (this.rows[y][x] !== fill) continue;
        const neighbours: Array<[number, number]> = [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ];
        for (const [nx, ny] of neighbours) {
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
          if (this.rows[ny][nx] === '.') edges.push([nx, ny]);
        }
      }
    }
    for (const [x, y] of edges) this.set(x, y, border);
  }

  toDef(): SpriteDef {
    return {
      w: this.w,
      h: this.h,
      rows: this.rows.map((row) => row.join('')),
    };
  }
}

export function spriteFromRows(rows: string[]): SpriteDef {
  const w = rows.reduce((max, row) => Math.max(max, row.length), 0);
  return { w, h: rows.length, rows: rows.map((row) => row.padEnd(w, '.')) };
}

export function makeDef(w: number, h: number, paint: (buf: PixBuf) => void): SpriteDef {
  const buf = new PixBuf(w, h);
  paint(buf);
  return buf.toDef();
}
