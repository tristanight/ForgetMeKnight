import type { Palette } from './game/palette';
import type { DeathCause } from './game/player';
import type { GameState } from './game/game';

export interface UICallbacks {
  onStart: () => void;
  onRetry: () => void;
  onResume: () => void;
  onQuit: () => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onSkip: () => void;
  onJumpDown: () => void;
  onJumpUp: () => void;
  onDuckDown: () => void;
  onDuckUp: () => void;
}

const padScore = (value: number) => String(Math.max(0, Math.floor(value))).padStart(5, '0');

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}

export class UIController {
  private stage = el<HTMLDivElement>('stage');
  private hud = el<HTMLDivElement>('hud');
  private hudScore = el<HTMLSpanElement>('hud-score');
  private hudBest = el<HTMLSpanElement>('hud-best');
  private titlePanel = el<HTMLElement>('panel-title');
  private titleBest = el<HTMLSpanElement>('title-best');
  private pausePanel = el<HTMLElement>('panel-pause');
  private overPanel = el<HTMLElement>('panel-over');
  private overEyebrow = el<HTMLParagraphElement>('over-eyebrow');
  private overHeading = el<HTMLHeadingElement>('over-heading');
  private overScore = el<HTMLElement>('over-score');
  private overBest = el<HTMLParagraphElement>('over-best');
  private overLine = el<HTMLParagraphElement>('over-line');
  private captions = el<HTMLDivElement>('captions');
  private captionText = el<HTMLParagraphElement>('caption-text');
  private skip = el<HTMLButtonElement>('btn-skip');
  private toastEl = el<HTMLDivElement>('toast');
  private idleReminder = el<HTMLDivElement>('idle-reminder');
  private pauseButton = el<HTMLButtonElement>('btn-pause');
  private muteButton = el<HTMLButtonElement>('btn-mute');
  private live = el<HTMLParagraphElement>('live-status');
  private jumpPad = el<HTMLButtonElement>('btn-jump');
  private duckPad = el<HTMLButtonElement>('btn-duck');
  private toastToken = 0;
  private lastScore = -1;
  private lastBest = -1;

  constructor(callbacks: UICallbacks) {
    el<HTMLButtonElement>('btn-start').addEventListener('click', callbacks.onStart);
    el<HTMLButtonElement>('btn-retry').addEventListener('click', callbacks.onRetry);
    el<HTMLButtonElement>('btn-resume').addEventListener('click', callbacks.onResume);
    el<HTMLButtonElement>('btn-quit').addEventListener('click', callbacks.onQuit);
    el<HTMLButtonElement>('btn-home').addEventListener('click', callbacks.onQuit);
    this.pauseButton.addEventListener('click', callbacks.onPauseToggle);
    this.muteButton.addEventListener('click', callbacks.onMuteToggle);
    this.skip.addEventListener('click', callbacks.onSkip);

    const bindPad = (pad: HTMLButtonElement, down: () => void, up: () => void) => {
      pad.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        pad.setPointerCapture(event.pointerId);
        pad.classList.add('is-active');
        down();
      });
      const release = () => {
        pad.classList.remove('is-active');
        up();
      };
      pad.addEventListener('pointerup', release);
      pad.addEventListener('pointercancel', release);
      pad.addEventListener('lostpointercapture', release);
    };
    bindPad(this.jumpPad, callbacks.onJumpDown, callbacks.onJumpUp);
    bindPad(this.duckPad, callbacks.onDuckDown, callbacks.onDuckUp);
  }

  setScore(score: number, best: number): void {
    if (score !== this.lastScore) {
      this.hudScore.textContent = padScore(score);
      this.lastScore = score;
    }
    if (best !== this.lastBest) {
      this.hudBest.textContent = padScore(best);
      this.lastBest = best;
    }
  }

  showHud(show: boolean): void {
    this.hud.hidden = !show;
  }

  hidePanels(): void {
    this.titlePanel.hidden = true;
    this.pausePanel.hidden = true;
    this.overPanel.hidden = true;
    this.skip.hidden = true;
    this.captions.hidden = true;
  }

  showIdleReminder(show: boolean): void {
    this.idleReminder.hidden = !show;
  }

  showTitle(best: number): void {
    this.hidePanels();
    this.titlePanel.hidden = false;
    this.titleBest.textContent = padScore(best);
    this.hud.hidden = true;
    this.pauseButton.hidden = true;
    this.skip.hidden = true;
    this.captions.hidden = true;
    this.toastEl.hidden = true;
    this.idleReminder.hidden = true;
    this.stage.dataset.state = 'title';
  }

  showPause(): void {
    this.pausePanel.hidden = false;
    this.skip.hidden = true;
  }

  hidePause(): void {
    this.pausePanel.hidden = true;
  }

  showOver(score: number, best: number, isNew: boolean, cause: DeathCause): void {
    this.lastCause = cause;
    this.hidePanels();
    this.hud.hidden = true;
    this.pauseButton.hidden = true;
    this.toastEl.hidden = true;
    this.idleReminder.hidden = true;
    this.overPanel.hidden = false;
    this.stage.dataset.state = 'gameover';
    this.overScore.textContent = padScore(score);

    const copy: Record<DeathCause, [string, string, string]> = {
      trap: ['Snap.', 'Caught.', 'The bear trap was open. It was very open.'],
      hit: ['A hard stop', 'Unhorsed.', 'The horse is fine. The horse is always fine.'],
      river: ['Swept away.', 'Riverbound.', 'Only one hand broke the surface before the current carried you off.'],
    };
    const variant = this.lastCause ?? 'hit';
    const [eyebrow, heading, line] = copy[variant] ?? copy.hit;
    this.overEyebrow.textContent = eyebrow;
    this.overHeading.textContent = heading;
    this.overLine.textContent = line;

    if (isNew) {
      this.overBest.textContent = `NEW BEST · ${padScore(best)}`;
      this.overBest.classList.add('is-new');
    } else {
      this.overBest.textContent = `BEST ${padScore(best)}`;
      this.overBest.classList.remove('is-new');
    }
    el<HTMLButtonElement>('btn-retry').focus({ preventScroll: true });
  }

  private lastCause: DeathCause | null = null;

  setCause(cause: DeathCause | null): void {
    this.lastCause = cause;
  }

  setCaption(text: string | null): void {
    if (!text) {
      this.captions.hidden = true;
      return;
    }
    this.captions.hidden = false;
    this.captionText.textContent = text;
  }

  showSkip(show: boolean): void {
    this.skip.hidden = !show;
  }

  setPalette(palette: Palette): void {
    const style = this.stage.style;
    style.setProperty('--paper', palette.paper);
    style.setProperty('--ink', palette.ink);
    style.setProperty('--soft', palette.soft);
    style.setProperty('--blue', palette.blue);
    style.setProperty('--gold', palette.gold);
    style.setProperty('--rose', palette.rose);
  }

  setPhase(phase: 'day' | 'night'): void {
    this.stage.dataset.phase = phase;
  }

  setState(state: GameState): void {
    this.stage.dataset.state = state;
    this.pauseButton.hidden = state !== 'playing' && state !== 'paused';
    this.pauseButton.setAttribute('aria-label', state === 'paused' ? 'Resume the game' : 'Pause the game');
  }

  setMuted(muted: boolean): void {
    this.muteButton.classList.toggle('is-muted', muted);
    this.muteButton.setAttribute('aria-pressed', String(muted));
    this.muteButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }

  toast(text: string, duration = 3200): void {
    this.toastToken += 1;
    const token = this.toastToken;
    this.toastEl.innerHTML = '';
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    window.setTimeout(() => {
      if (token === this.toastToken) this.toastEl.hidden = true;
    }, duration);
  }

  hideToast(): void {
    this.toastToken += 1;
    this.toastEl.hidden = true;
  }

  announce(text: string): void {
    this.live.textContent = text;
  }
}
