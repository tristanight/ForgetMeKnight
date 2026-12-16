import type { SpriteBank } from './art/sprites';
import { GROUND_Y, SPAWN_FIRST_DELAY, SPAWN_GAP_MIN, SPAWN_GAP_RANGE } from './constants';
import type { Box } from './player';
import type { Palette } from './palette';
import { drawSprite } from './pixel';
import { Rng } from './rng';

export type EnvironmentTheme = 'earth' | 'wind' | 'fire' | 'ice' | 'water';
export type ObstacleKind = 'prickle' | 'rock' | 'fence' | 'bush' | 'trap' | 'stump' | 'crystal' | 'ember' | 'ice' | 'wave' | 'harpy' | 'eagle';

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  variant: number;
  flap: number;
  snapped: boolean;
  snapT: number;
  crumbleT: number;
}

const SIZES: Record<ObstacleKind, { w: number; h: number }> = {
  prickle: { w: 26, h: 38 },
  rock: { w: 28, h: 17 },
  fence: { w: 44, h: 26 },
  bush: { w: 32, h: 19 },
  trap: { w: 36, h: 20 },
  stump: { w: 28, h: 25 },
  crystal: { w: 28, h: 34 },
  ember: { w: 28, h: 30 },
  ice: { w: 28, h: 34 },
  wave: { w: 40, h: 24 },
  harpy: { w: 34, h: 28 },
  eagle: { w: 34, h: 20 },
};

export function obstacleHitbox(o: Obstacle): Box {
  switch (o.kind) {
    case 'prickle':
      return o.variant === 0
        ? { x: o.x + 5, y: GROUND_Y - 32, w: 16, h: 32 }
        : { x: o.x + 4, y: GROUND_Y - 26, w: 12, h: 26 };
    case 'fence':
      return { x: o.x + 3, y: GROUND_Y - 24, w: 38, h: 24 };
    case 'rock':
      return { x: o.x + 3, y: GROUND_Y - 15, w: 22, h: 15 };
    case 'bush':
      return { x: o.x + 3, y: GROUND_Y - 18, w: 26, h: 18 };
    case 'trap':
      return { x: o.x + 5, y: GROUND_Y - 16, w: 26, h: 14 };
    case 'stump':
      return { x: o.x + 4, y: GROUND_Y - 23, w: 20, h: 23 };
    case 'crystal':
      return { x: o.x + 5, y: GROUND_Y - 30, w: 18, h: 30 };
    case 'ember':
      return { x: o.x + 5, y: GROUND_Y - 26, w: 18, h: 26 };
    case 'ice':
      return { x: o.x + 5, y: GROUND_Y - 30, w: 18, h: 30 };
    case 'wave':
      return { x: o.x + 4, y: GROUND_Y - 20, w: 32, h: 18 };
    case 'harpy':
      return { x: o.x + 6, y: o.y + 6, w: 22, h: 24 };
    case 'eagle':
      return { x: o.x + 4, y: o.y + 6, w: 26, h: 12 };
  }
}

export class ObstacleField {
  list: Obstacle[] = [];
  private timer = SPAWN_FIRST_DELAY;
  private rng = new Rng(0x2f6a91);
  private lastAir = false;

  reset(): void {
    this.list = [];
    this.timer = SPAWN_FIRST_DELAY;
    this.lastAir = false;
  }

  update(dt: number, speed: number, score: number, viewW: number, theme: EnvironmentTheme = 'earth', intensity = 0): void {
    for (const obstacle of this.list) {
      obstacle.x -= speed * dt;
      obstacle.flap += dt * 8;
      if (obstacle.snapped) obstacle.snapT += dt;
      if (obstacle.crumbleT > 0) obstacle.crumbleT += dt;
    }
    this.list = this.list.filter((obstacle) => obstacle.x > -110 && obstacle.crumbleT < 0.38);

    this.timer -= dt;
    if (this.timer <= 0) {
      this.spawn(score, viewW, theme, intensity);
    }
  }

  markCrumbling(obstacle: Obstacle): void {
    if (obstacle.crumbleT > 0) return;
    obstacle.crumbleT = 0.01;
    if (obstacle.kind === 'trap') {
      obstacle.snapped = true;
      obstacle.snapT = 0;
    }
  }

  private spawn(score: number, viewW: number, theme: EnvironmentTheme, intensity: number): void {
    const themedPool: Record<EnvironmentTheme, ObstacleKind[]> = {
      earth: ['rock', 'rock', 'crystal', 'stump'],
      wind: ['fence', 'fence', 'bush', 'eagle'],
      fire: ['ember', 'ember', 'rock', 'harpy'],
      ice: ['ice', 'ice', 'crystal', 'eagle'],
      water: ['wave', 'wave', 'stump', 'harpy'],
    };
    const pool: ObstacleKind[] = score < 120 ? themedPool[theme] : [...themedPool[theme], 'harpy', 'eagle'];
    const kind = this.rng.pick(pool);
    const x = viewW + 30;
    let airborne = false;

    if (kind === 'prickle') {
      const variant = this.rng.chance(0.5) ? 0 : 1;
      this.list.push(this.make('prickle', x, variant));
      if (this.rng.chance(0.18)) {
        this.list.push(this.make('prickle', x + 20, 1));
      }
    } else if (kind === 'rock' || kind === 'bush' || kind === 'stump' || kind === 'crystal' || kind === 'ember' || kind === 'ice' || kind === 'wave') {
      this.list.push(this.make(kind, x, this.rng.int(0, 1)));
      if (this.rng.chance(0.16 + intensity * 0.04)) this.list.push(this.make(kind, x + 24, 0));
    } else if (kind === 'harpy' || kind === 'eagle') {
      airborne = true;
      this.list.push(this.make(kind, x, 0));
    } else {
      this.list.push(this.make(kind, x, 0));
    }

    let gap = SPAWN_GAP_MIN + this.rng.next() * SPAWN_GAP_RANGE;
    if (score > 450) gap -= 0.07;
    gap -= intensity * 0.09;
    if (airborne || this.lastAir) gap += 0.22;
    this.timer = Math.max(0.82, gap);
    this.lastAir = airborne;
  }

  private make(kind: ObstacleKind, x: number, variant: number): Obstacle {
    const size = SIZES[kind];
    let y = GROUND_Y - size.h;
    if (kind === 'harpy') y = GROUND_Y - 80;
    if (kind === 'eagle') y = GROUND_Y - 42;
    return { kind, x, y, variant, flap: this.rng.range(0, 2), snapped: false, snapT: 0, crumbleT: 0 };
  }

  debugSpawn(kind: ObstacleKind, x: number): void {
    this.list.push(this.make(kind, x, kind === 'prickle' ? 0 : 0));
  }

  draw(ctx: CanvasRenderingContext2D, bank: SpriteBank, palette: Palette, time: number): void {
    for (const o of this.list) {
      if (o.x > 600) continue;
      const crumbling = o.crumbleT > 0;
      ctx.save();
      if (crumbling && o.crumbleT > 0.18) ctx.globalAlpha = 0.18;
      else if (crumbling && Math.floor(o.crumbleT * 32) % 2 === 0) ctx.globalAlpha = 0.42;
      this.drawBase(ctx, o, bank, palette, time);
      ctx.restore();
      if (crumbling) this.drawCrumble(ctx, o, palette);
    }
  }

  private drawBase(ctx: CanvasRenderingContext2D, o: Obstacle, bank: SpriteBank, palette: Palette, time: number): void {
    const x = Math.round(o.x);
    if (o.kind === 'prickle') drawSprite(ctx, bank.prickle[o.variant], o.x, GROUND_Y - (o.variant === 0 ? 38 : 30));
    else if (o.kind === 'fence') drawSprite(ctx, bank.fence, o.x, GROUND_Y - 26);
    else if (o.kind === 'trap') {
      drawSprite(ctx, o.snapped ? bank.trapSnap : bank.trapOpen, o.x, GROUND_Y - 20);
      if (!o.snapped && Math.sin(time * 4) > 0.55) { ctx.fillStyle = palette.gold; ctx.fillRect(x + 17, GROUND_Y - 17, 2, 1); }
    } else if (o.kind === 'harpy' || o.kind === 'eagle') {
      const frame = Math.floor(o.flap * 0.9) % 2;
      ctx.fillStyle = palette.soft; ctx.fillRect(x + 10, GROUND_Y + 1, 12, 1);
      drawSprite(ctx, o.kind === 'harpy' ? bank.harpy[frame] : bank.eagle[frame], o.x, o.y);
    } else if (o.kind === 'rock' || o.kind === 'stump') {
      ctx.fillStyle = palette.ink; ctx.fillRect(x + 3, GROUND_Y - 10, 22, 10); ctx.fillRect(x + 7, GROUND_Y - 14, 14, 4);
      ctx.fillStyle = palette.soft; ctx.fillRect(x + 8, GROUND_Y - 12, 7, 2);
      if (o.kind === 'stump') { ctx.fillStyle = palette.gold; ctx.fillRect(x + 8, GROUND_Y - 19, 2, 14); ctx.fillRect(x + 16, GROUND_Y - 18, 2, 12); }
    } else if (o.kind === 'bush') {
      ctx.fillStyle = palette.ink; ctx.fillRect(x + 3, GROUND_Y - 9, 26, 9); ctx.fillRect(x + 7, GROUND_Y - 14, 18, 5); ctx.fillRect(x + 12, GROUND_Y - 18, 9, 4);
      ctx.fillStyle = palette.blue; ctx.fillRect(x + 9, GROUND_Y - 12, 2, 2); ctx.fillRect(x + 22, GROUND_Y - 10, 2, 2);
    } else if (o.kind === 'crystal' || o.kind === 'ice') {
      ctx.fillStyle = o.kind === 'ice' ? palette.paper : palette.blue;
      ctx.fillRect(x + 12, GROUND_Y - 31, 7, 31); ctx.fillRect(x + 7, GROUND_Y - 24, 17, 24); ctx.fillRect(x + 4, GROUND_Y - 14, 23, 14);
      ctx.fillStyle = palette.ink; ctx.fillRect(x + 14, GROUND_Y - 27, 2, 20); ctx.fillRect(x + 9, GROUND_Y - 18, 2, 9);
    } else if (o.kind === 'ember') {
      ctx.fillStyle = palette.ink; ctx.fillRect(x + 7, GROUND_Y - 25, 16, 25); ctx.fillStyle = palette.rose; ctx.fillRect(x + 10, GROUND_Y - 21, 10, 18); ctx.fillStyle = palette.gold; ctx.fillRect(x + 13, GROUND_Y - 16, 5, 11);
    } else if (o.kind === 'wave') {
      ctx.fillStyle = palette.blue; ctx.fillRect(x + 3, GROUND_Y - 10, 33, 10); ctx.fillRect(x + 8, GROUND_Y - 17, 22, 7); ctx.fillRect(x + 15, GROUND_Y - 22, 8, 5); ctx.fillStyle = palette.paper; ctx.fillRect(x + 10, GROUND_Y - 15, 11, 2); ctx.fillRect(x + 25, GROUND_Y - 9, 7, 2);
    }
  }

  private drawCrumble(ctx: CanvasRenderingContext2D, o: Obstacle, palette: Palette): void {
    const t = o.crumbleT;
    const collapse = Math.min(1, t / 0.18);
    const x = Math.round(o.x);
    const baseY = o.kind === 'harpy' || o.kind === 'eagle' ? GROUND_Y - 3 : GROUND_Y - 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.92 - t * 2.1);
    ctx.fillStyle = t < 0.24 && Math.floor(t * 24) % 2 === 0 ? palette.paper : palette.blue;
    for (let i = 0; i < 7; i += 1) {
      const px = x + 3 + ((i * 11 + o.variant * 7) % 30);
      const py = baseY - Math.round(collapse * ((i % 3) * 3 + 2)) - (i % 2);
      ctx.fillRect(px, py, 2 + (i % 2), 2);
    }
    ctx.fillStyle = palette.soft;
    ctx.fillRect(x + 4, baseY, 25, 2);
    ctx.restore();
  }
}

export function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
