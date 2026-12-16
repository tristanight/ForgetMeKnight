/** Virtual canvas sizes. The game keeps a fixed height and widens on desktop. */
export const VIEW_H = 270;
export const VIEW_WIDE = 480;
export const VIEW_NARROW = 360;

/** The top of the drawn ground line. */
export const GROUND_Y = 216;

/** Player anchor (left edge of the horse sprite). */
export const PLAYER_X_WIDE = 88;
export const PLAYER_X_NARROW = 64;

/** Physics. */
export const GRAVITY = 1700;
export const JUMP_VELOCITY = -560;
export const JUMP_CUT_GRAVITY = 2.1;
export const FAST_FALL_GRAVITY = 1.9;
export const COYOTE_TIME = 0.09;
export const JUMP_BUFFER = 0.12;
export const MAX_FALL_SPEED = 900;
export const DOUBLE_JUMP_VELOCITY = -500;

/** Speed and score ramp. */
export const BASE_SPEED = 300;
export const MAX_SPEED = 540;
export const SPEED_PER_SCORE = 0.08;
export const SCORE_PER_PIXEL = 0.1;
export const TITLE_SCROLL_SPEED = 26;
export const HARD_MODE_SPEED_BONUS = 42;
export const HARD_MODE_MAX_SPEED_BONUS = 55;

/** Day/night and milestones. */
export const NIGHT_CYCLE_SCORE = 600;
export const NIGHT_FADE_SPEED = 0.55;
/** A level is one day and one night; the rescue break closes each level. */
export const INTERMISSION_EVERY_CYCLES = 2;
export const INTERMISSION_SCORE = NIGHT_CYCLE_SCORE * INTERMISSION_EVERY_CYCLES;
export const INTERMISSION_SECONDS = 5.8;
export const TRANSITION_FLASH_SECONDS = 3;
export const TRANSITION_DISSOLVE_SECONDS = 1;
export const RESUME_COUNTDOWN_SECONDS = 5;
export const POWERUP_SPAWN_SCORE = 170;
export const POWERUP_IMMUNITY_SCORE = NIGHT_CYCLE_SCORE / 2;
export const DRAGON_FIRST_SCORE = 400;
export const DRAGON_EVERY_SCORE = 800;
export const DRAGON_FLYBY_SECONDS = 7.5;

/** Fair spawn spacing, measured in seconds between obstacles. */
export const SPAWN_FIRST_DELAY = 2.3;
export const SPAWN_GAP_MIN = 1.12;
export const SPAWN_GAP_RANGE = 0.72;

/** Persistence keys. */
export const STORAGE_BEST = 'gpmn.forget-me-knight.best';
export const STORAGE_MUTED = 'gpmn.forget-me-knight.muted';

/** Death sequence timing. */
export const DEATH_SEQUENCE_SECONDS = 1.85;

/** Screen shake. */
export const SHAKE_DECAY = 7;
export const SHAKE_MAX = 5;
