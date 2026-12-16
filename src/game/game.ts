import type { AudioEngine } from './audio';
import { SpriteBankCache, type SpriteBank } from './art/sprites';
import {
  BASE_SPEED,
  DEATH_SEQUENCE_SECONDS,
  DRAGON_EVERY_SCORE,
  DRAGON_FIRST_SCORE,
  GROUND_Y,
  HARD_MODE_MAX_SPEED_BONUS,
  HARD_MODE_SPEED_BONUS,
  INTERMISSION_EVERY_CYCLES,
  INTERMISSION_SCORE,
  INTERMISSION_SECONDS,
  NIGHT_CYCLE_SCORE,
  MAX_SPEED,
  NIGHT_FADE_SPEED,
  PLAYER_X_NARROW,
  PLAYER_X_WIDE,
  SCORE_PER_PIXEL,
  POWERUP_IMMUNITY_SCORE,
  POWERUP_SPAWN_SCORE,
  RESUME_COUNTDOWN_SECONDS,
  SHAKE_DECAY,
  SHAKE_MAX,
  SPEED_PER_SCORE,
  STORAGE_BEST,
  TITLE_SCROLL_SPEED,
  TRANSITION_DISSOLVE_SECONDS,
  TRANSITION_FLASH_SECONDS,
  VIEW_H,
  VIEW_NARROW,
  VIEW_WIDE,
} from './constants';
import { Cutscene } from './cutscene';
import type { InputState } from './input';
import { ObstacleField, intersects, obstacleHitbox, type EnvironmentTheme, type ObstacleKind } from './obstacles';
import { DAY, NIGHT, mixPalette, paletteKey, type Palette } from './palette';
import { Player, type DeathCause } from './player';
import { World } from './world';

export type GameState = 'cutscene' | 'title' | 'playing' | 'intermission' | 'paused' | 'dying' | 'gameover';

export interface GameUIContract {
  setScore(score: number, best: number): void;
  showHud(show: boolean): void;
  hidePanels(): void;
  showTitle(best: number): void;
  showIdleReminder(show: boolean): void;
  showPause(): void;
  hidePause(): void;
  showOver(score: number, best: number, isNew: boolean, cause: DeathCause): void;
  setCause(cause: DeathCause | null): void;
  setCaption(text: string | null): void;
  showSkip(show: boolean): void;
  setPalette(palette: Palette): void;
  setPhase(phase: 'day' | 'night'): void;
  setState(state: GameState): void;
  setMuted(muted: boolean): void;
  toast(text: string, duration?: number): void;
  hideToast(): void;
  announce(text: string): void;
}

const DRAGON_LINES = [
  "A dragon's wingbeat, far ahead.",
  'The princess is still ahead. The horse knows it.',
  'Far off, a rose-coloured banner in the clouds.',
  'The trail bends toward the hills.',
];

interface FloatingFlower {
  x: number;
  y: number;
  slot: number;
  collected: boolean;
}

type IntermissionPhase = 'blue' | 'scene' | 'yellow' | 'countdown';

const ELEMENTAL_THEMES: EnvironmentTheme[] = ['earth', 'wind', 'fire', 'ice', 'water'];

export class Game {
  state: GameState = 'cutscene';
  readonly player = new Player();
  readonly world = new World();
  readonly obstacles = new ObstacleField();
  readonly cutscene: Cutscene;
  score = 0;
  best = 0;
  speed = BASE_SPEED;
  nightMix = 0;
  time = 0;
  palette: Palette = DAY;
  viewW = VIEW_WIDE;
  private targetNight = 0;
  private distance = 0;
  private lastPhase = 0;
  private nextDragon = DRAGON_FIRST_SCORE;
  private deathTimer = 0;
  private deathCause: DeathCause = 'hit';
  private isNewBest = false;
  private shake = 0;
  private hoofTimer = 0;
  private bankCache: SpriteBankCache;
  private bank: SpriteBank;
  private bankKey = '';
  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private readonly ui: GameUIContract;
  private readonly audio: AudioEngine;
  private readonly input: InputState;
  private readonly reduceMotion: boolean;
  private lastFrame = 0;
  private raf = 0;
  private pausedFrom: GameState = 'playing';
  private intermissionT = 0;
  private hardMode = 0;
  private theme: EnvironmentTheme = 'earth';
  private lastIntermissionCycle = 0;
  private floatingFlower: FloatingFlower | null = null;
  private lastPowerupSlot = -1;
  private powerupScoreRemaining = 0;
  private intermissionPhase: IntermissionPhase = 'blue';
  private countdownT = 0;
  private inactivityT = 0;
  private idleReminderT = 0;
  private idleReminderVisible = false;

  constructor(
    canvas: HTMLCanvasElement,
    ui: GameUIContract,
    audio: AudioEngine,
    input: InputState,
  ) {
    this.canvas = canvas;
    this.ui = ui;
    this.audio = audio;
    this.input = input;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not available');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.best = this.loadBest();
    this.bankCache = new SpriteBankCache(DAY);
    this.bank = this.bankCache.get(DAY, paletteKey(DAY));
    this.bankKey = paletteKey(DAY);

    this.cutscene = new Cutscene(
      (caption) => this.ui.setCaption(caption),
      () => this.showTitle(),
    );

    this.ui.setMuted(audio.muted);
    this.ui.setPalette(DAY);
    this.enterCutscene();
  }

  private loadBest(): number {
    try {
      const raw = window.localStorage.getItem(STORAGE_BEST);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBest(): void {
    try {
      window.localStorage.setItem(STORAGE_BEST, String(this.best));
    } catch {
      /* the score still lives for this session */
    }
  }

  start(): void {
    this.lastFrame = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.update(dt);
      this.render();
      this.raf = window.requestAnimationFrame(tick);
    };
    this.raf = window.requestAnimationFrame(tick);
  }

  stop(): void {
    window.cancelAnimationFrame(this.raf);
  }

  setView(width: number): void {
    this.viewW = width;
    this.canvas.width = width;
    this.canvas.height = VIEW_H;
    this.ctx.imageSmoothingEnabled = false;
    this.player.setX(this.playerX());
    this.world.setView(width);
  }

  private playerX(): number {
    return this.viewW === VIEW_NARROW ? PLAYER_X_NARROW : PLAYER_X_WIDE;
  }

  enterCutscene(): void {
    this.state = 'cutscene';
    this.score = 0;
    this.distance = 0;
    this.speed = BASE_SPEED;
    this.hardMode = 0;
    this.floatingFlower = null;
    this.lastPowerupSlot = -1;
    this.powerupScoreRemaining = 0;
    this.countdownT = 0;
    this.theme = 'earth';
    this.world.setTheme(this.theme);
    this.nightMix = 0;
    this.targetNight = 0;
    this.obstacles.reset();
    this.player.reset(this.playerX());
    this.player.mode = 'idle';
    this.ui.hidePanels();
    this.ui.showHud(false);
    this.ui.showSkip(true);
    this.ui.setCaption(null);
    this.ui.setState('cutscene');
    this.ui.setPalette(DAY);
    this.ui.setPhase('day');
    this.ui.setCause(null);
    this.ui.hideToast();
    this.audio.stopMusic();
    this.cutscene.reset();
  }

  skipCutscene(): void {
    if (this.state === 'cutscene') this.cutscene.skip();
  }

  showTitle(): void {
    this.cutscene.done = true;
    this.state = 'title';
    this.score = 0;
    this.distance = 0;
    this.speed = BASE_SPEED;
    this.hardMode = 0;
    this.floatingFlower = null;
    this.lastPowerupSlot = -1;
    this.powerupScoreRemaining = 0;
    this.countdownT = 0;
    this.theme = 'earth';
    this.world.setTheme(this.theme);
    this.nightMix = 0;
    this.targetNight = 0;
    this.palette = DAY;
    this.bankKey = paletteKey(DAY);
    this.bank = this.bankCache.get(DAY, this.bankKey);
    this.obstacles.reset();
    this.player.reset(this.playerX());
    this.player.mode = 'idle';
    this.player.setX(this.viewW === VIEW_NARROW ? 26 : 44);
    this.ui.showTitle(this.best);
    this.ui.setCaption(null);
    this.ui.showSkip(false);
    this.ui.showHud(false);
    this.ui.setPalette(DAY);
    this.ui.setPhase('day');
    this.ui.setCause(null);
    this.ui.setScore(0, this.best);
    this.ui.hideToast();
    this.audio.stopMusic();
    this.notifyActivity();
  }

  notifyActivity(): void {
    this.inactivityT = 0;
    this.idleReminderT = 0;
    if (this.idleReminderVisible) {
      this.idleReminderVisible = false;
      this.ui.showIdleReminder(false);
    }
  }

  startRun(): void {
    if (this.state !== 'title' && this.state !== 'gameover') return;
    this.audio.unlock();
    this.state = 'playing';
    this.score = 0;
    this.distance = 0;
    this.speed = BASE_SPEED;
    this.hardMode = 0;
    this.lastIntermissionCycle = 0;
    this.floatingFlower = null;
    this.lastPowerupSlot = -1;
    this.powerupScoreRemaining = 0;
    this.countdownT = 0;
    this.intermissionPhase = 'blue';
    this.theme = 'earth';
    this.world.setTheme(this.theme);
    this.nightMix = 0;
    this.targetNight = 0;
    this.lastPhase = 0;
    this.nextDragon = DRAGON_FIRST_SCORE;
    this.isNewBest = false;
    this.deathCause = 'hit';
    this.shake = 0;
    this.hoofTimer = 0;
    this.palette = DAY;
    this.bankKey = paletteKey(DAY);
    this.bank = this.bankCache.get(DAY, this.bankKey);
    this.player.reset(this.playerX());
    this.obstacles.reset();
    this.input.reset();
    this.ui.hidePanels();
    this.ui.showHud(true);
    this.ui.setPalette(DAY);
    this.ui.setPhase('day');
    this.ui.setState('playing');
    this.ui.setScore(0, this.best);
    this.ui.setCaption(null);
    this.ui.showSkip(false);
    this.ui.setCause(null);
    this.ui.toast('Ride!', 900);
    this.ui.announce('The ride begins. Leap with Space, Arrow Up, or a tap.');
    this.audio.startMusic();
    this.notifyActivity();
  }

  pause(): void {
    if (this.state !== 'playing' && this.state !== 'intermission') return;
    this.pausedFrom = this.state;
    this.state = 'paused';
    this.input.reset();
    this.audio.stopMusic();
    this.ui.showPause();
    this.ui.setState('paused');
    this.ui.announce('Ride paused.');
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = this.pausedFrom;
    this.ui.hidePause();
    this.ui.setState(this.state);
    this.startResumeCountdown();
    this.ui.announce('Ride resumed.');
  }

  togglePause(): void {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'intermission') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  private startResumeCountdown(): void {
    this.countdownT = RESUME_COUNTDOWN_SECONDS;
    this.audio.stopMusic();
  }

  quitToTitle(): void {
    if (this.state === 'cutscene') {
      this.skipCutscene();
      return;
    }
    this.showTitle();
  }

  pressJump(): void {
    this.input.pressJump();
  }

  releaseJump(): void {
    this.input.releaseJump();
  }

  pressDuck(): void {
    this.input.pressDuck();
  }

  releaseDuck(): void {
    this.input.releaseDuck();
  }

  toggleMute(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.ui.setMuted(muted);
    if (!muted && this.state === 'playing') this.audio.startMusic();
  }

  private update(dt: number): void {
    this.time += dt;
    this.updateInactivity(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - SHAKE_DECAY * dt);
    if (this.countdownT > 0) {
      this.countdownT = Math.max(0, this.countdownT - dt);
      if (this.countdownT === 0) this.audio.startMusic();
      return;
    }

    switch (this.state) {
      case 'cutscene':
        this.cutscene.update(dt);
        this.world.update(dt, 10, this.viewW);
        break;
      case 'title':
        this.world.update(dt, TITLE_SCROLL_SPEED, this.viewW);
        this.player.update(dt, this.input, 0);
        break;
      case 'playing':
        this.updatePlaying(dt);
        break;
      case 'intermission':
        this.updateIntermission(dt);
        break;
      case 'dying':
        this.updateDying(dt);
        break;
      case 'gameover':
        this.world.update(dt, 0, this.viewW);
        break;
      case 'paused':
        break;
    }
  }

  private updateInactivity(dt: number): void {
    const eligible = this.state === 'title' || this.state === 'gameover' || this.state === 'paused';
    if (!eligible) {
      this.inactivityT = 0;
      this.idleReminderT = 0;
      if (this.idleReminderVisible) {
        this.idleReminderVisible = false;
        this.ui.showIdleReminder(false);
      }
      return;
    }
    this.inactivityT += dt;
    if (this.inactivityT >= 10) {
      this.idleReminderT += dt;
      if (!this.idleReminderVisible) {
        this.idleReminderVisible = true;
        this.ui.showIdleReminder(true);
      }
    }
  }

  private updatePlaying(dt: number): void {
    this.distance += this.speed * dt;
    const nextScore = Math.floor(this.distance * SCORE_PER_PIXEL);
    if (nextScore !== this.score) {
      this.score = nextScore;
      this.speed = Math.min(MAX_SPEED + this.hardMode * HARD_MODE_MAX_SPEED_BONUS, BASE_SPEED + this.score * SPEED_PER_SCORE + this.hardMode * HARD_MODE_SPEED_BONUS);
      this.checkMilestones();
      if (this.state !== 'playing') return;
    }

    this.world.update(dt, this.speed, this.viewW);
    this.obstacles.update(dt, this.speed, this.score, this.viewW, this.theme, this.hardMode);
    this.player.update(dt, this.input, this.speed);
    this.updatePowerup(dt);

    if (this.player.jumped) {
      this.player.jumped = false;
      this.audio.jump();
    }
    if (this.player.landed) {
      this.player.landed = false;
      this.audio.land();
    }

    if (this.player.grounded && !this.player.ducking) {
      this.hoofTimer -= dt;
      if (this.hoofTimer <= 0) {
        this.hoofTimer = 0.34 - Math.min(0.1, this.speed * 0.0002);
        this.audio.hoof();
      }
    }

    this.updateNight(dt);
    this.checkCollisions();
    this.ui.setScore(this.score, this.best);
  }

  private checkMilestones(): void {
    if (this.score >= this.nextDragon) {
      this.world.triggerDragon();
      this.audio.chime();
      this.ui.toast(DRAGON_LINES[Math.floor(this.score / DRAGON_EVERY_SCORE) % DRAGON_LINES.length], 3600);
      this.nextDragon += DRAGON_EVERY_SCORE;
    }
    const phase = Math.floor(this.score / NIGHT_CYCLE_SCORE) % 2;
    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      this.ui.toast(phase === 1 ? 'Night gathers over the elemental frontier.' : 'Daylight returns to the elemental frontier.', 3000);
    }
    const cycle = Math.floor(this.score / NIGHT_CYCLE_SCORE);
    this.theme = ELEMENTAL_THEMES[Math.floor(cycle / INTERMISSION_EVERY_CYCLES) % ELEMENTAL_THEMES.length];
    this.world.setTheme(this.theme);
    if (cycle > 0 && cycle !== this.lastIntermissionCycle && cycle % INTERMISSION_EVERY_CYCLES === 0 && this.score >= INTERMISSION_SCORE) {
      this.lastIntermissionCycle = cycle;
      this.beginIntermission();
    }
  }

  private beginIntermission(): void {
    this.state = 'intermission';
    this.intermissionT = 0;
    this.intermissionPhase = 'blue';
    this.input.reset();
    this.audio.stopMusic();
    this.ui.setCaption('The platform is close. Surely this time…');
    this.ui.setState('intermission');
    this.ui.announce('Intermission: the knight finds the princess, but the dragon returns.');
  }

  private updateIntermission(dt: number): void {
    this.intermissionT += dt;
    this.world.update(dt, 18, this.viewW);
    if (this.intermissionPhase === 'blue' && this.intermissionT >= TRANSITION_FLASH_SECONDS + TRANSITION_DISSOLVE_SECONDS) {
      this.intermissionPhase = 'scene';
      this.intermissionT = 0;
      this.ui.setCaption('You came! Thank Y—');
    } else if (this.intermissionPhase === 'scene' && this.intermissionT >= 2.35 && this.intermissionT - dt < 2.35) {
      this.ui.setCaption('The dragon! No—');
    } else if (this.intermissionPhase === 'scene' && this.intermissionT >= INTERMISSION_SECONDS) {
      this.intermissionPhase = 'yellow';
      this.intermissionT = 0;
    } else if (this.intermissionPhase === 'yellow' && this.intermissionT >= TRANSITION_FLASH_SECONDS + TRANSITION_DISSOLVE_SECONDS) {
      this.finishIntermission();
    }
  }

  skipIntermission(): void {
    if (this.state === 'intermission') this.finishIntermission();
  }

  private finishIntermission(): void {
    this.hardMode += 1;
    this.state = 'playing';
    this.ui.setCaption(null);
    this.ui.setState('playing');
    this.ui.toast('The chase resumes — faster and harder.', 2600);
    this.ui.announce('The dragon has escaped again. The chase resumes faster and harder.');
    this.obstacles.reset();
    this.startResumeCountdown();
  }

  private updateNight(dt: number): void {
    this.targetNight = Math.floor(this.score / NIGHT_CYCLE_SCORE) % 2;
    const direction = this.targetNight > this.nightMix ? 1 : -1;
    this.nightMix += direction * NIGHT_FADE_SPEED * dt;
    this.nightMix = Math.max(0, Math.min(1, this.nightMix));

    const quantised = Math.round(this.nightMix * 12) / 12;
    const palette = mixPalette(DAY, NIGHT, quantised);
    const key = paletteKey(palette);
    if (key !== this.bankKey) {
      this.palette = palette;
      this.bankKey = key;
      this.bank = this.bankCache.get(palette, key);
      this.ui.setPalette(palette);
      this.ui.setPhase(quantised > 0.5 ? 'night' : 'day');
    }
  }

  private checkCollisions(): void {
    const box = this.player.hitbox();
    const forgiving = { x: box.x + 3, y: box.y + 3, w: box.w - 6, h: box.h - 6 };
    for (const obstacle of this.obstacles.list) {
      if (!intersects(forgiving, obstacleHitbox(obstacle))) continue;
      if (this.player.powered) {
        this.obstacles.markCrumbling(obstacle);
        continue;
      }
      if (obstacle.kind === 'trap') {
        obstacle.snapped = true;
        obstacle.snapT = 0;
      }
      this.die(this.theme === 'water' ? 'river' : obstacle.kind === 'trap' ? 'trap' : 'hit');
      return;
    }
  }

  private die(cause: DeathCause): void {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.deathTimer = 0;
    this.deathCause = cause;
    this.shake = this.reduceMotion ? 0 : SHAKE_MAX;
    this.input.reset();
    this.audio.stopMusic();
    if (cause === 'trap') this.audio.trap();
    else this.audio.crash();
    this.player.die(cause, this.speed);
    this.ui.setCause(cause);
    this.ui.setState('dying');
    this.ui.setScore(this.score, this.best);
    if (this.score > this.best) {
      this.best = this.score;
      this.isNewBest = true;
      this.saveBest();
      this.ui.setScore(this.score, this.best);
    }
    this.ui.announce(`Game over. Score ${this.score}.`);
  }

  private updatePowerup(dt: number): void {
    const slot = Math.floor(this.score / NIGHT_CYCLE_SCORE);
    const localScore = this.score % NIGHT_CYCLE_SCORE;
    if (!this.floatingFlower && this.lastPowerupSlot !== slot && localScore >= POWERUP_SPAWN_SCORE) {
      this.lastPowerupSlot = slot;
      this.floatingFlower = {
        x: this.viewW + 72,
        y: GROUND_Y - (slot % 2 === 0 ? 104 : 72),
        slot,
        collected: false,
      };
    }
    if (this.floatingFlower) {
      this.floatingFlower.x -= this.speed * dt;
      const flowerBox = { x: this.floatingFlower.x - 3, y: this.floatingFlower.y - 3, w: 16, h: 16 };
      if (intersects(this.player.hitbox(), flowerBox)) {
        this.powerupScoreRemaining = POWERUP_IMMUNITY_SCORE;
        this.floatingFlower.collected = true;
        this.floatingFlower = null;
        this.ui.toast('Forget-me-not blessing — enemies cannot stop you.', 2400);
        this.ui.announce('Flower blessing collected. You are immune to enemies and traps.');
      } else if (this.floatingFlower.x < -28) {
        this.floatingFlower = null;
      }
    }
    if (this.powerupScoreRemaining > 0) {
      this.powerupScoreRemaining = Math.max(0, this.powerupScoreRemaining - this.speed * dt * SCORE_PER_PIXEL);
    }
    this.player.setPowerupRemaining(this.powerupScoreRemaining, POWERUP_IMMUNITY_SCORE);
  }

  private updateDying(dt: number): void {
    this.deathTimer += dt;
    this.world.update(dt, 0, this.viewW);
    this.obstacles.update(dt, 0, this.score, this.viewW, this.theme, this.hardMode);
    this.player.update(dt, this.input, 0);
    if (this.deathTimer >= DEATH_SEQUENCE_SECONDS) {
      this.state = 'gameover';
      this.ui.showOver(this.score, this.best, this.isNewBest, this.deathCause);
      this.ui.setState('gameover');
      if (this.isNewBest) this.audio.newBest();
      this.ui.announce(
        `Game over. Score ${this.score}. Best ${this.best}.${this.isNewBest ? ' New best.' : ''}`,
      );
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.palette.bg;
    ctx.fillRect(0, 0, this.viewW, VIEW_H);

    if (this.state === 'cutscene') {
      this.cutscene.draw(ctx, this.bank, this.palette, this.viewW);
      return;
    }

    const shakeX = this.shake > 0 ? Math.round((Math.random() * 2 - 1) * this.shake) : 0;
    const shakeY = this.shake > 0 ? Math.round((Math.random() * 2 - 1) * this.shake * 0.6) : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    this.world.drawSky(ctx, this.palette, this.nightMix, this.bank);
    this.world.drawThemeBackdrop(ctx, this.palette);
    this.world.drawGround(ctx, this.palette);
    this.world.drawDecor(ctx, this.palette, this.bank);
    this.drawFloatingFlower(ctx);

    if (this.state === 'title') {
      this.player.draw(ctx, this.bank, this.palette);
    } else if (this.state === 'intermission' && this.intermissionPhase === 'scene') {
      this.world.drawIntermission(ctx, this.palette, this.bank, this.intermissionT);
    } else {
      this.obstacles.draw(ctx, this.bank, this.palette, this.time);
      this.player.draw(ctx, this.bank, this.palette);
      this.world.drawDragon(ctx, this.palette, this.bank);
    }

    if (this.state === 'intermission' && (this.intermissionPhase === 'blue' || this.intermissionPhase === 'yellow')) {
      this.drawFlowerTransition(ctx, this.intermissionPhase === 'blue' ? this.palette.blue : this.palette.gold, this.intermissionT);
    }
    if (this.countdownT > 0) this.drawCountdown(ctx);
    if (this.idleReminderVisible) this.drawIdlePrincess(ctx);

    ctx.restore();
  }

  private drawIdlePrincess(ctx: CanvasRenderingContext2D): void {
    const sprite = this.bank.princessStand;
    const progress = this.reduceMotion ? 1 : Math.min(1, Math.max(0, (this.idleReminderT - 10) / 1.1));
    const bob = this.reduceMotion ? 0 : Math.round(Math.sin(this.time * 3.2) * 2);
    const scale = 2;
    const x = Math.round(this.viewW - sprite.w * scale - 22);
    const y = Math.round(VIEW_H + 12 - progress * (sprite.h * scale + 22) + bob);
    ctx.save();
    ctx.globalAlpha = 0.98;
    ctx.drawImage(sprite.canvas, x, y, sprite.w * scale, sprite.h * scale);
    ctx.restore();
  }

  private drawFloatingFlower(ctx: CanvasRenderingContext2D): void {
    if (!this.floatingFlower) return;
    const { x, y } = this.floatingFlower;
    const bob = Math.round(Math.sin(this.time * 4.2) * 3);
    const px = Math.round(x);
    const py = Math.round(y + bob);
    ctx.save();
    ctx.globalAlpha = 0.26 + 0.18 * (0.5 + 0.5 * Math.sin(this.time * 5));
    ctx.fillStyle = this.palette.gold;
    ctx.fillRect(px - 5, py - 5, 17, 17);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.palette.blue;
    ctx.fillRect(px + 1, py - 4, 5, 4);
    ctx.fillRect(px - 4, py + 1, 5, 5);
    ctx.fillRect(px + 6, py + 1, 5, 5);
    ctx.fillRect(px + 1, py + 7, 5, 4);
    ctx.fillStyle = this.palette.gold;
    ctx.fillRect(px + 2, py + 1, 4, 4);
    ctx.fillStyle = this.palette.ink;
    ctx.fillRect(px + 3, py + 2, 2, 2);
    ctx.restore();
  }

  private drawFlowerTransition(ctx: CanvasRenderingContext2D, color: string, t: number): void {
    const dissolve = Math.max(0, Math.min(1, (t - TRANSITION_FLASH_SECONDS) / TRANSITION_DISSOLVE_SECONDS));
    const remainingHeight = t < TRANSITION_FLASH_SECONDS ? VIEW_H : Math.round(VIEW_H * (1 - dissolve));
    ctx.save();
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, this.viewW, remainingHeight);
    const flowerAlpha = t < TRANSITION_FLASH_SECONDS ? 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(this.time * 9)) : 1 - dissolve;
    ctx.globalAlpha = flowerAlpha;
    const cx = Math.round(this.viewW / 2);
    const cy = 126;
    ctx.fillStyle = color === this.palette.blue ? this.palette.paper : this.palette.blue;
    const petals = [[-7, -4], [1, -7], [8, -3], [-5, 3], [4, 3], [-1, 8]];
    for (const [dx, dy] of petals) ctx.fillRect(cx + dx, cy + dy, 6, 6);
    ctx.fillStyle = color === this.palette.blue ? this.palette.gold : this.palette.paper;
    ctx.fillRect(cx - 1, cy - 1, 6, 6);
    ctx.fillStyle = this.palette.ink;
    ctx.fillRect(cx + 1, cy + 1, 2, 2);
    ctx.restore();
  }

  private drawCountdown(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = this.palette.bg;
    ctx.fillRect(0, 0, this.viewW, VIEW_H);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.palette.blue;
    ctx.font = '18px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const number = Math.ceil(this.countdownT);
    ctx.fillText(number > 0 ? String(number) : 'GO!', this.viewW / 2, VIEW_H / 2);
    ctx.restore();
  }

  // ---------------------------------------------------------------- debug API

  debugSetScore(score: number): void {
    if (this.state !== 'playing') this.startRun();
    this.score = Math.max(0, Math.floor(score));
    this.distance = this.score / SCORE_PER_PIXEL;
    this.speed = Math.min(MAX_SPEED + this.hardMode * HARD_MODE_MAX_SPEED_BONUS, BASE_SPEED + this.score * SCORE_PER_PIXEL + this.hardMode * HARD_MODE_SPEED_BONUS);
    this.nextDragon = Math.max(DRAGON_FIRST_SCORE, (Math.floor(this.score / DRAGON_EVERY_SCORE) + 1) * DRAGON_EVERY_SCORE);
    this.lastPhase = Math.floor(this.score / NIGHT_CYCLE_SCORE) % 2;
    this.targetNight = this.lastPhase;
    this.theme = ELEMENTAL_THEMES[Math.floor(this.score / NIGHT_CYCLE_SCORE / INTERMISSION_EVERY_CYCLES) % ELEMENTAL_THEMES.length];
    this.world.setTheme(this.theme);
    if (this.score >= INTERMISSION_SCORE && Math.floor(this.score / NIGHT_CYCLE_SCORE) % INTERMISSION_EVERY_CYCLES === 0) {
      this.lastIntermissionCycle = 0;
      this.checkMilestones();
    }
    this.ui.setScore(this.score, this.best);
  }

  debugSetNight(value: number): void {
    this.nightMix = Math.max(0, Math.min(1, value));
    this.targetNight = this.nightMix > 0.5 ? 1 : 0;
    this.lastPhase = this.targetNight;
    const quantised = Math.round(this.nightMix * 12) / 12;
    this.palette = mixPalette(DAY, NIGHT, quantised);
    this.bankKey = paletteKey(this.palette);
    this.bank = this.bankCache.get(this.palette, this.bankKey);
    this.ui.setPalette(this.palette);
    this.ui.setPhase(quantised > 0.5 ? 'night' : 'day');
  }

  debugSpawn(kind: ObstacleKind): void {
    this.obstacles.debugSpawn(kind, this.viewW - 80);
  }

  debugSetPlayerY(y: number): void {
    this.player.y = y;
    this.player.grounded = y >= GROUND_Y;
    this.player.vy = 0;
  }

  debugClearObstacles(): void {
    this.obstacles.list = [];
  }

  snapshot() {
    return {
      state: this.state,
      score: this.score,
      best: this.best,
      speed: this.speed,
      theme: this.theme,
      hardMode: this.hardMode,
      intermissionT: this.intermissionT,
      intermissionPhase: this.intermissionPhase,
      countdownT: this.countdownT,
      floatingFlower: this.floatingFlower ? { x: this.floatingFlower.x, y: this.floatingFlower.y, slot: this.floatingFlower.slot } : null,
      powerupScoreRemaining: this.powerupScoreRemaining,
      distance: this.distance,
      viewW: this.viewW,
      nightMix: this.nightMix,
      phase: this.nightMix > 0.5 ? 'night' : 'day',
      palette: this.palette,
      player: this.player.debug,
      playerHitbox: this.player.hitbox(),
      obstacles: this.obstacles.list.map((o) => ({ kind: o.kind, x: o.x, snapped: o.snapped })),
      flowers: this.world.twinklingCount(),
      dragonActive: this.world.dragonActive,
      cutsceneTime: this.cutscene.t,
      cutsceneDone: this.cutscene.done,
      muted: this.audio.muted,
      deathCause: this.deathCause,
      newBest: this.isNewBest,
    };
  }
}
