import './styles.css';
import { AudioEngine } from './game/audio';
import { Game } from './game/game';
import { InputState } from './game/input';
import type { ObstacleKind } from './game/obstacles';
import { VIEW_NARROW, VIEW_WIDE } from './game/constants';
import { UIController } from './ui';

const canvasNode = document.getElementById('game');
const stageNode = document.getElementById('stage');
if (!(canvasNode instanceof HTMLCanvasElement)) throw new Error('Game canvas is missing');
if (!(stageNode instanceof HTMLElement)) throw new Error('Game stage is missing');
const canvas = canvasNode;
const stage = stageNode;

const audio = new AudioEngine();
const input = new InputState();

const ui = new UIController({
  onStart: () => game.startRun(),
  onRetry: () => game.startRun(),
  onResume: () => game.resume(),
  onQuit: () => game.quitToTitle(),
  onPauseToggle: () => game.togglePause(),
  onMuteToggle: () => game.toggleMute(),
  onSkip: () => game.skipCutscene(),
  onJumpDown: () => game.pressJump(),
  onJumpUp: () => game.releaseJump(),
  onDuckDown: () => game.pressDuck(),
  onDuckUp: () => game.releaseDuck(),
});

const game = new Game(canvas, ui, audio, input);

const narrowQuery = window.matchMedia('(max-width: 700px)');

function applyView(): void {
  const narrow = narrowQuery.matches;
  const width = narrow ? VIEW_NARROW : VIEW_WIDE;
  stage.dataset.view = narrow ? 'narrow' : 'wide';
  if (game.viewW !== width) game.setView(width);
}

applyView();
game.start();

narrowQuery.addEventListener('change', applyView);
window.addEventListener('resize', applyView);

// ------------------------------------------------------------------ keyboard

const isInteractive = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && Boolean(target.closest('button, a, input, select, textarea'));

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  game.notifyActivity();
  const interactive = isInteractive(event.target);

  if (event.code === 'KeyM') {
    if (interactive) return;
    event.preventDefault();
    game.toggleMute();
    return;
  }

  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (interactive) return;
    event.preventDefault();
    if (game.state === 'cutscene') game.skipCutscene();
    else if (game.state === 'gameover') game.quitToTitle();
    else game.togglePause();
    return;
  }

  if (event.code === 'Enter') {
    if (interactive) return;
    if (game.state === 'cutscene') {
      event.preventDefault();
      game.skipCutscene();
    } else if (game.state === 'title' || game.state === 'gameover') {
      event.preventDefault();
      game.startRun();
    } else if (game.state === 'paused') {
      event.preventDefault();
      game.resume();
    } else if (game.state === 'intermission') {
      event.preventDefault();
      game.skipIntermission();
    }
    return;
  }

  if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
    if (interactive) return;
    event.preventDefault();
    audio.unlock();
    if (game.state === 'cutscene') {
      game.skipCutscene();
    } else if (game.state === 'title' || game.state === 'gameover') {
      game.startRun();
    } else if (game.state === 'paused') {
      game.resume();
    } else if (game.state === 'intermission') {
      game.skipIntermission();
    } else if (game.state === 'playing') {
      game.pressJump();
    }
    return;
  }

  if (event.code === 'ArrowDown' || event.code === 'KeyS') {
    if (interactive) return;
    event.preventDefault();
    if (game.state === 'playing') game.pressDuck();
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
    game.releaseJump();
  }
  if (event.code === 'ArrowDown' || event.code === 'KeyS') {
    game.releaseDuck();
  }
});

// ------------------------------------------------------------------- pointer

let touchStart: { x: number; y: number } | null = null;

window.addEventListener('pointerdown', () => game.notifyActivity(), { passive: true });

stage.addEventListener('pointerdown', (event) => {
  const target = event.target;
  if (target instanceof HTMLElement && target.closest('button')) return;
  audio.unlock();
  if (game.state === 'cutscene') {
    game.skipCutscene();
    return;
  }
  if (game.state === 'title' || game.state === 'gameover') {
    game.startRun();
    return;
  }
  if (game.state === 'intermission') {
    game.skipIntermission();
    return;
  }
  if (game.state === 'playing') {
    if (event.pointerType === 'touch') {
      touchStart = { x: event.clientX, y: event.clientY };
      return;
    }
    event.preventDefault();
    game.pressJump();
  }
});

window.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'touch' && touchStart) {
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (game.state === 'playing' && Math.abs(dy) > 24) {
      if (dy < 0) {
        game.pressJump();
        game.releaseJump();
      } else {
        game.pressDuck();
        window.setTimeout(() => game.releaseDuck(), 180);
      }
    } else if (game.state === 'playing') {
      game.pressJump();
      game.releaseJump();
    }
  }
  game.releaseJump();
});
window.addEventListener('pointercancel', () => {
  touchStart = null;
  game.releaseJump();
  game.releaseDuck();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.pause();
});

// ----------------------------------------------------------------- debug API

export interface GfmnDebugApi {
  version: string;
  snapshot: () => ReturnType<Game['snapshot']>;
  start: () => void;
  skipIntro: () => void;
  setScore: (score: number) => void;
  setNight: (value: number) => void;
  spawn: (kind: ObstacleKind) => void;
  setPlayerY: (y: number) => void;
  clearObstacles: () => void;
  pause: () => void;
  resume: () => void;
  toggleMute: () => void;
}

declare global {
  interface Window {
    __GFMN?: GfmnDebugApi;
  }
}

window.__GFMN = {
  version: '1.0.0',
  snapshot: () => game.snapshot(),
  start: () => game.startRun(),
  skipIntro: () => game.skipCutscene(),
  setScore: (score: number) => game.debugSetScore(score),
  setNight: (value: number) => game.debugSetNight(value),
  spawn: (kind: ObstacleKind) => game.debugSpawn(kind),
  setPlayerY: (y: number) => game.debugSetPlayerY(y),
  clearObstacles: () => game.debugClearObstacles(),
  pause: () => game.pause(),
  resume: () => game.resume(),
  toggleMute: () => game.toggleMute(),
};

document.fonts.ready.then(() => {
  document.documentElement.classList.add('fonts-ready');
});
