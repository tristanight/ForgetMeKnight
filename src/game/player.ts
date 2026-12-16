import type { SpriteBank } from './art/sprites';
import {
  COYOTE_TIME,
  FAST_FALL_GRAVITY,
  GRAVITY,
  GROUND_Y,
  JUMP_BUFFER,
  JUMP_CUT_GRAVITY,
  JUMP_VELOCITY,
  DOUBLE_JUMP_VELOCITY,
  MAX_FALL_SPEED,
} from './constants';
import type { InputState } from './input';
import type { Palette } from './palette';
import { drawSprite, drawSpriteOutlined } from './pixel';

export type PlayerMode = 'run' | 'air' | 'duck' | 'dead' | 'idle';
export type DeathCause = 'trap' | 'hit' | 'river';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
}

const HORSE_H = 44;
const RIDER_OFFSET_X = 16;
const RIDER_OFFSET_Y = -9;

export class Player {
  x = 88;
  y = GROUND_Y;
  vy = 0;
  mode: PlayerMode = 'run';
  grounded = true;
  ducking = false;
  frame = 0;
  animT = 0;
  coyote = 0;
  buffer = 0;
  squash = 0;
  landed = false;
  jumped = false;
  dust: Dust[] = [];
  private dustTimer = 0;
  private jumpsUsed = 0;
  powerupRemaining = 0;
  powerupMax = 1;
  private powerupFlashT = 0;

  deathT = 0;
  deathCause: DeathCause = 'hit';
  private horseSlide = 0;
  private riderX = 0;
  private riderY = 0;
  private riderVX = 0;
  private riderVY = 0;
  private riderRot = 0;
  private riderSpin = 0;
  private riderBounces = 0;
  private riderLanded = false;
  private deathSpeed = 0;

  setX(x: number): void {
    this.x = x;
  }

  reset(x: number): void {
    this.x = x;
    this.y = GROUND_Y;
    this.vy = 0;
    this.mode = 'run';
    this.grounded = true;
    this.ducking = false;
    this.frame = 0;
    this.animT = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.squash = 0;
    this.landed = false;
    this.jumped = false;
    this.jumpsUsed = 0;
    this.powerupRemaining = 0;
    this.powerupFlashT = 0;
    this.dust = [];
    this.deathT = 0;
    this.horseSlide = 0;
    this.riderLanded = false;
  }

  setTitlePose(): void {
    this.reset(this.x);
    this.mode = 'idle';
  }

  setPowerupRemaining(scoreRemaining: number, maxScore: number): void {
    this.powerupRemaining = Math.max(0, scoreRemaining);
    this.powerupMax = Math.max(1, maxScore);
  }

  get powered(): boolean {
    return this.powerupRemaining > 0;
  }

  hitbox(): Box {
    if (this.ducking && this.grounded) {
      return { x: this.x + 9, y: this.y - 40, w: 40, h: 40 };
    }
    return { x: this.x + 10, y: this.y - 52, w: 38, h: 52 };
  }

  update(dt: number, input: InputState, speed: number, groundY = GROUND_Y): void {
    if (this.mode === 'dead') {
      this.updateDeath(dt);
      return;
    }
    if (this.mode === 'idle') {
      this.animT += dt * 1.5;
      this.frame = Math.floor(this.animT) % 4;
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 1.4;
        this.addDust(1, -4, 0.4);
      }
      this.updateDust(dt);
      return;
    }

    this.animT += dt * (7 + speed * 0.018);
    this.frame = Math.floor(this.animT) % 4;

    if (input.consumeJump()) this.buffer = JUMP_BUFFER;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? COYOTE_TIME : Math.max(0, this.coyote - dt);
    this.ducking = this.grounded && input.duckHeld;

    if (this.buffer > 0) {
      if (this.grounded || this.coyote > 0) {
        this.vy = JUMP_VELOCITY;
        this.jumpsUsed = 0;
        this.grounded = false;
        this.ducking = false;
        this.coyote = 0;
        this.buffer = 0;
        this.mode = 'air';
        this.jumped = true;
        this.addDust(4, -6, 0.5);
      } else if (this.jumpsUsed < 1) {
        this.vy = DOUBLE_JUMP_VELOCITY;
        this.jumpsUsed = 1;
        this.buffer = 0;
        this.mode = 'air';
        this.jumped = true;
        this.addDust(5, -8, 0.55);
      }
    }

    if (!this.grounded) {
      let gravity = GRAVITY;
      if (this.vy < 0 && !input.jumpHeld) gravity *= JUMP_CUT_GRAVITY;
      if (input.duckHeld) gravity *= FAST_FALL_GRAVITY;
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + gravity * dt);
      this.y += this.vy * dt;
      if (this.y >= groundY) {
        this.y = groundY;
        this.vy = 0;
        this.grounded = true;
        this.jumpsUsed = 0;
        this.squash = 0.12;
        this.landed = true;
        this.addDust(5, -4, 0.7);
        this.mode = input.duckHeld ? 'duck' : 'run';
      } else {
        this.mode = 'air';
      }
    } else {
      this.mode = this.ducking ? 'duck' : 'run';
    }

    this.squash = Math.max(0, this.squash - dt);
    this.powerupFlashT += dt;

    if (this.grounded && !this.ducking) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.1 + Math.random() * 0.06;
        this.addDust(1, -3, 0.35);
      }
    }
    this.updateDust(dt);
  }

  private addDust(count: number, vx: number, scale: number): void {
    for (let i = 0; i < count; i += 1) {
      this.dust.push({
        x: this.x + 10 + Math.random() * 26,
        y: this.y - 1 - Math.random() * 2,
        vx: vx - Math.random() * 26,
        vy: -8 - Math.random() * 26,
        life: 0.35 + Math.random() * 0.25,
        max: 0.6,
        size: Math.random() > 0.5 ? 2 : 1 * scale + 1,
      });
    }
  }

  private updateDust(dt: number): void {
    for (const puff of this.dust) {
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.vy += 40 * dt;
      puff.life -= dt;
    }
    this.dust = this.dust.filter((puff) => puff.life > 0);
  }

  die(cause: DeathCause, speed: number): void {
    if (this.mode === 'dead') return;
    this.deathT = 0;
    this.deathCause = cause;
    this.deathSpeed = speed;
    this.mode = 'dead';
    this.ducking = false;
    const horseTop = this.y - HORSE_H;
    this.riderX = this.x + RIDER_OFFSET_X + 10;
    this.riderY = horseTop + RIDER_OFFSET_Y + 14;
    this.riderVX = (cause === 'trap' ? -30 : -55) + (Math.random() - 0.5) * 40;
    this.riderVY = cause === 'trap' ? -430 : -340;
    this.riderRot = 0;
    this.riderSpin = (cause === 'trap' ? 10 : 8) * (Math.random() > 0.5 ? 1 : -1);
    this.riderBounces = 0;
    this.riderLanded = false;
    this.horseSlide = 0;
    this.addDust(7, -20, 0.9);
  }

  private updateDeath(dt: number): void {
    this.deathT += dt;
    const ground = GROUND_Y;

    if (this.deathCause === 'hit') {
      this.horseSlide = Math.min(34, this.horseSlide + this.deathSpeed * dt * (1 - this.deathT / 0.8));
    }

    if (!this.riderLanded) {
      this.riderVY += 1500 * dt;
      this.riderX += this.riderVX * dt;
      this.riderY += this.riderVY * dt;
      this.riderRot += this.riderSpin * dt;
      const floor = ground - 10;
      if (this.riderY >= floor && this.riderVY > 0) {
        this.riderY = floor;
        if (this.riderBounces < 2) {
          this.riderBounces += 1;
          this.riderVY *= -0.32;
          this.riderVX *= 0.55;
          this.riderSpin *= 0.55;
          this.addDust(4, 0, 0.6);
        } else {
          this.riderLanded = true;
          this.riderRot = 0;
          this.addDust(6, 0, 0.8);
        }
      }
    }
    this.updateDust(dt);
  }

  draw(ctx: CanvasRenderingContext2D, bank: SpriteBank, palette: Palette): void {
    for (const puff of this.dust) {
      ctx.fillStyle = palette.soft;
      ctx.globalAlpha = Math.max(0, Math.min(0.7, puff.life / puff.max));
      ctx.fillRect(Math.round(puff.x), Math.round(puff.y), puff.size, puff.size);
    }
    ctx.globalAlpha = 1;

    if (this.mode === 'dead') {
      this.drawDeath(ctx, bank, palette);
      return;
    }

    if (this.mode === 'idle') {
      this.drawSprite(ctx, bank.horseIdle, this.x, this.y - HORSE_H, palette);
      this.drawSprite(ctx, bank.knightStand, this.x - 28, this.y - 34, palette);
      return;
    }

    const bob = this.grounded ? [0, -1, 0, -1][this.frame] : 0;
    const headBop = this.grounded && Math.sin(this.animT * 0.43) > 0.72 ? 2 : 0;
    const squash = this.squash > 0 ? 1 : 0;
    const horseY = this.y - HORSE_H + bob + squash + headBop;

    if (!this.grounded) {
      this.drawSprite(ctx, bank.horseJump, this.x, horseY, palette);
      this.drawSprite(ctx, bank.riderJump, this.x + RIDER_OFFSET_X, horseY + RIDER_OFFSET_Y, palette);
      return;
    }

    if (this.ducking) {
      this.drawSprite(ctx, bank.horseGallop[this.frame], this.x, horseY, palette);
      this.drawSprite(ctx, bank.riderDuck, this.x + 13, horseY - 3, palette);
      return;
    }

    this.drawSprite(ctx, bank.horseGallop[this.frame], this.x, horseY, palette);
    const riderBob = this.frame % 2;
    this.drawSprite(ctx, bank.rider, this.x + RIDER_OFFSET_X, horseY + RIDER_OFFSET_Y + riderBob, palette);
  }

  private drawSprite(ctx: CanvasRenderingContext2D, sprite: Parameters<typeof drawSprite>[1], x: number, y: number, palette: Palette): void {
    if (this.powered) drawSpriteOutlined(ctx, sprite, x, y, palette.gold);
    else drawSprite(ctx, sprite, x, y);
  }

  private drawDeath(ctx: CanvasRenderingContext2D, bank: SpriteBank, palette: Palette): void {
    if (this.deathCause === 'river') {
      ctx.fillStyle = palette.blue;
      ctx.fillRect(0, GROUND_Y + 2, 520, 54);
      ctx.fillStyle = palette.paper;
      for (let x = -20; x < 520; x += 28) {
        const waveX = Math.round(x + Math.sin(this.deathT * 2 + x * 0.04) * 5);
        ctx.fillRect(waveX, GROUND_Y + 5, 15, 2);
      }
      const handX = this.x + 22 + this.deathT * 72;
      const handY = GROUND_Y - 8 + Math.sin(this.deathT * 7) * 5;
      ctx.fillStyle = palette.ink;
      ctx.fillRect(Math.round(handX), Math.round(handY), 5, 13);
      ctx.fillRect(Math.round(handX + 5), Math.round(handY - 4), 3, 8);
      ctx.fillRect(Math.round(handX + 9), Math.round(handY - 6), 3, 9);
      ctx.fillRect(Math.round(handX + 13), Math.round(handY - 5), 3, 8);
      ctx.fillStyle = palette.paper;
      ctx.fillRect(Math.round(handX + 2), Math.round(handY + 2), 2, 7);
      return;
    }
    const horseTop = GROUND_Y - HORSE_H;
    if (this.deathCause === 'trap' && this.deathT < 1.1) {
      drawSprite(ctx, bank.horseRear, this.x + 4, GROUND_Y - 48);
    } else if (this.deathCause === 'hit') {
      drawSprite(ctx, bank.horseIdle, this.x + this.horseSlide, horseTop);
    } else {
      drawSprite(ctx, bank.horseIdle, this.x + 22, horseTop, true);
    }

    if (this.riderLanded) {
      const x = this.riderX - 14;
      const y = GROUND_Y - 16;
      drawSprite(ctx, bank.knightDazed, x, y);
      // Orbiting stars.
      const orbit = this.deathT * 3.2;
      ctx.fillStyle = palette.gold;
      for (let i = 0; i < 3; i += 1) {
        const angle = orbit + (i * Math.PI * 2) / 3;
        const sx = x + 10 + Math.cos(angle) * 13;
        const sy = y - 4 + Math.sin(angle) * 4;
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
      ctx.fillStyle = palette.ink;
      ctx.fillRect(Math.round(x + 10 + Math.cos(orbit) * 13), Math.round(y - 3 + Math.sin(orbit) * 4), 1, 1);
    } else {
      ctx.save();
      ctx.translate(Math.round(this.riderX), Math.round(this.riderY));
      ctx.rotate(this.riderRot);
      ctx.drawImage(bank.knightTumble.canvas, -12, -12);
      ctx.restore();
    }
  }

  get debug() {
    return {
      y: this.y,
      mode: this.mode,
      ducking: this.ducking,
      grounded: this.grounded,
      frame: this.frame,
      deathT: this.deathT,
    };
  }
}
