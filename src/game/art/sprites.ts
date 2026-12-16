import { bake, makeDef, PixBuf, spriteFromRows, type Sprite, type SpriteDef } from '../pixel';
import type { Palette } from '../palette';

export interface SpriteBank {
  horseGallop: Sprite[];
  horseJump: Sprite;
  horseRear: Sprite;
  horseIdle: Sprite;
  rider: Sprite;
  riderJump: Sprite;
  riderDuck: Sprite;
  knightStand: Sprite;
  knightTumble: Sprite;
  knightDazed: Sprite;
  princessStand: Sprite;
  princessHeld: Sprite;
  dragon: Sprite[];
  dragonSmall: Sprite;
  harpy: Sprite[];
  eagle: Sprite[];
  prickle: Sprite[];
  fence: Sprite;
  trapOpen: Sprite;
  trapSnap: Sprite;
  cloud: Sprite[];
  tuft: Sprite[];
  castle: Sprite;
  flower: Sprite;
  flowerTwinkle: Sprite;
}

const HORSE_W = 60;
const HORSE_H = 44;

interface LegPose {
  knee: [number, number];
  hoof: [number, number];
}

const FRONT_LEGS: LegPose[] = [
  { knee: [38, 32], hoof: [37, 43] },
  { knee: [34, 31], hoof: [31, 42] },
  { knee: [40, 31], hoof: [43, 38] },
  { knee: [39, 30], hoof: [45, 36] },
];

const REAR_LEGS: LegPose[] = [
  { knee: [17, 32], hoof: [14, 43] },
  { knee: [21, 32], hoof: [24, 42] },
  { knee: [15, 31], hoof: [10, 38] },
  { knee: [19, 32], hoof: [16, 43] },
];

function drawLeg(b: PixBuf, hip: [number, number], pose: LegPose): void {
  b.limb(hip[0], hip[1], pose.knee[0], pose.knee[1], '#', 2);
  b.limb(pose.knee[0], pose.knee[1], pose.hoof[0], pose.hoof[1], '#', 1);
  b.rect(pose.hoof[0] - 1, pose.hoof[1] - 2, 3, 2, '#');
  b.set(pose.hoof[0], pose.hoof[1] - 2, 'o');
}

/** Shared horse body: flowing tail, deep barrel, arched neck, wedge head, saddle. */
function horseBody(b: PixBuf): void {
  // Tail: a single streaming plume with carved strands.
  b.poly(
    [
      [16, 14],
      [12, 11],
      [8, 12],
      [5, 15],
      [4, 19],
      [6, 23],
      [10, 26],
      [14, 24],
      [16, 20],
    ],
    '#',
  );
  b.line(9, 14, 7, 18, '.');
  b.line(8, 20, 7, 23, '.');
  b.line(12, 21, 11, 24, '.');

  // Barrel and rump.
  const body: Array<[number, number, number]> = [
    [13, 20, 36],
    [14, 16, 38],
    [15, 14, 40],
    [16, 13, 41],
    [17, 12, 42],
    [18, 12, 42],
    [19, 12, 41],
    [20, 13, 40],
    [21, 14, 39],
    [22, 16, 37],
    [23, 18, 35],
    [24, 20, 33],
    [25, 23, 31],
  ];
  for (const [y, x1, x2] of body) b.hline(x1, x2, y, '#');

  // Neck arched forward from the withers, rising to a lowered poll.
  const neck: Array<[number, number, number]> = [
    [3, 45, 48],
    [4, 44, 49],
    [5, 43, 50],
    [6, 42, 50],
    [7, 41, 49],
    [8, 40, 48],
    [9, 39, 47],
    [10, 39, 46],
    [11, 38, 45],
    [12, 38, 44],
    [13, 37, 43],
    [14, 37, 42],
    [15, 37, 42],
    [16, 37, 41],
    [17, 38, 41],
  ];
  for (const [y, x1, x2] of neck) b.hline(x1, x2, y, '#');

  // Ears and a long face angled down toward the bit.
  b.rect(45, 0, 2, 2, '#');
  b.rect(48, 0, 2, 2, '#');
  const head: Array<[number, number, number]> = [
    [2, 46, 48],
    [3, 46, 50],
    [4, 47, 52],
    [5, 48, 53],
    [6, 49, 54],
    [7, 50, 55],
    [8, 51, 56],
    [9, 52, 57],
    [10, 53, 58],
    [11, 54, 58],
    [12, 55, 58],
    [13, 55, 57],
  ];
  for (const [y, x1, x2] of head) b.hline(x1, x2, y, '#');

  // Eye, nostril, mouth and cheek.
  b.rect(53, 5, 2, 2, 'o');
  b.set(53, 6, '#');
  b.set(57, 10, 'o');
  b.hline(55, 57, 12, 'o');
  b.line(51, 7, 53, 10, 'o');

  // Serrated mane down the crest, with a forelock.
  const mane: Array<[number, number]> = [
    [47, 1],
    [46, 2],
    [45, 2],
    [44, 3],
    [43, 3],
    [42, 4],
    [41, 4],
    [40, 5],
    [39, 5],
    [38, 6],
    [37, 6],
    [36, 7],
    [35, 7],
    [35, 8],
    [34, 8],
    [34, 9],
    [35, 9],
  ];
  for (const [x, y] of mane) b.set(x, y, '#');
  b.set(46, 1, '#');

  // Saddle blanket, gold trim, seat, girth and stirrup.
  b.rect(20, 11, 14, 3, 'b');
  b.hline(20, 33, 14, 'g');
  b.rect(21, 9, 12, 2, '#');
  b.rect(20, 8, 2, 2, '#');
  b.rect(32, 8, 2, 2, '#');
  b.set(22, 9, 'o');
  b.set(31, 9, 'o');
  b.vline(24, 15, 23, 'b');
  b.hline(23, 25, 24, '#');

  // Bridle and blue rein to the rider's hand.
  b.vline(56, 8, 11, 'b');
  b.set(56, 11, 'g');
  b.line(56, 11, 48, 9, 'b');
  b.line(48, 9, 42, 7, 'b');

  // Paper anatomy lines.
  b.line(35, 16, 34, 21, 'o');
  b.line(15, 17, 16, 21, 'o');
  b.set(13, 20, 'o');
  b.set(38, 21, 'o');
  b.hline(14, 18, 16, 'o');
}

function horseFrame(index: number): SpriteDef {
  return makeDef(HORSE_W, HORSE_H, (b) => {
    drawLeg(b, [19, 25], REAR_LEGS[index]);
    drawLeg(b, [38, 25], FRONT_LEGS[index]);
    horseBody(b);
  });
}

function horseJumpDef(): SpriteDef {
  return makeDef(HORSE_W, HORSE_H, (b) => {
    drawLeg(b, [19, 25], { knee: [23, 32], hoof: [20, 38] });
    drawLeg(b, [38, 25], { knee: [43, 32], hoof: [41, 38] });
    horseBody(b);
    b.hline(19, 23, 25, '#');
  });
}

function horseRearDef(): SpriteDef {
  return makeDef(HORSE_W, 48, (b) => {
    drawLeg(b, [19, 28], { knee: [17, 36], hoof: [14, 46] });
    b.limb(38, 29, 46, 23, '#', 3);
    b.limb(45, 24, 48, 14, '#', 2);
    b.rect(46, 12, 4, 3, '#');
    b.set(46, 12, 'o');
    const temp = new PixBuf(HORSE_W, HORSE_H);
    horseBody(temp);
    b.blit(temp.toDef(), 0, 3);
    b.limb(37, 31, 43, 37, '#', 2);
    b.rect(41, 36, 4, 3, '#');
    b.set(41, 36, 'o');
  });
}

function horseIdleDef(): SpriteDef {
  return makeDef(HORSE_W, HORSE_H, (b) => {
    drawLeg(b, [19, 25], { knee: [18, 34], hoof: [17, 43] });
    drawLeg(b, [38, 25], { knee: [39, 34], hoof: [38, 43] });
    horseBody(b);
  });
}

function riderDef(): SpriteDef {
  return makeDef(26, 34, (b) => {
    // Kite shield on the back.
    b.rect(2, 9, 6, 6, '#');
    b.rect(3, 10, 4, 4, 'b');
    b.set(4, 11, 'g');
    b.set(4, 12, 'g');
    b.rect(3, 14, 4, 1, '#');
    b.rect(4, 15, 2, 2, '#');
    b.set(5, 17, '#');
    b.set(3, 9, 'o');
    b.set(6, 9, 'o');

    // Plume.
    b.set(8, 0, 'r');
    b.set(7, 1, 'r');
    b.set(9, 1, 'r');
    b.set(7, 2, 'r');

    // Great helm with a forward visor.
    b.rect(8, 1, 8, 7, '#');
    b.hline(9, 14, 0, '#');
    b.rect(15, 2, 2, 5, '#');
    b.hline(10, 16, 3, 'o');
    b.set(15, 3, '#');
    b.hline(9, 15, 6, 'b');
    b.set(15, 4, 'g');
    b.rect(8, 8, 7, 2, '#');

    // Torso and tabard.
    b.rect(6, 10, 11, 9, '#');
    b.rect(8, 11, 7, 7, 'b');
    b.set(11, 12, 'g');
    b.set(10, 13, 'g');
    b.set(12, 13, 'g');
    b.set(11, 14, 'g');
    b.hline(7, 15, 18, 'g');

    // Arm to the reins.
    b.limb(15, 12, 21, 13, '#', 2);
    b.rect(21, 12, 3, 3, 'o');
    b.set(23, 13, '#');

    // Leg along the horse's flank.
    b.limb(10, 19, 9, 26, '#', 3);
    b.rect(8, 26, 6, 4, '#');
    b.set(9, 26, 'o');
    b.set(13, 29, 'o');
  });
}

function riderJumpDef(): SpriteDef {
  return makeDef(26, 32, (b) => {
    b.rect(2, 8, 7, 9, '#');
    b.rect(3, 9, 5, 6, 'b');
    b.set(5, 11, 'g');
    b.set(5, 12, 'g');

    b.set(8, 0, 'r');
    b.set(7, 1, 'r');
    b.set(9, 1, 'r');
    b.set(7, 2, 'r');
    b.rect(8, 1, 9, 8, '#');
    b.hline(9, 15, 0, '#');
    b.hline(11, 15, 4, 'o');
    b.set(14, 4, '#');
    b.hline(9, 16, 7, 'b');

    b.rect(7, 9, 11, 9, '#');
    b.rect(9, 10, 7, 8, 'b');
    b.set(12, 12, 'g');
    b.set(11, 13, 'g');
    b.set(13, 13, 'g');
    b.hline(8, 16, 17, 'g');

    b.limb(16, 12, 23, 13, '#', 2);
    b.rect(22, 12, 3, 2, 'o');

    // Legs kicked back in the jump.
    b.limb(10, 18, 5, 22, '#', 3);
    b.limb(5, 22, 2, 27, '#', 2);
    b.rect(0, 27, 4, 2, '#');
  });
}

function riderDuckDef(): SpriteDef {
  return makeDef(30, 22, (b) => {
    // Knight lying low along the horse's neck.
    b.rect(2, 10, 10, 8, '#');
    b.rect(4, 11, 7, 5, 'b');
    b.set(7, 13, 'g');

    b.rect(9, 3, 12, 8, '#');
    b.hline(10, 20, 2, '#');
    b.hline(15, 20, 5, 'o');
    b.set(19, 5, '#');
    b.hline(10, 21, 9, 'b');
    b.set(22, 8, 'g');

    // Plume streaming backward.
    b.set(8, 1, 'r');
    b.set(7, 2, 'r');
    b.set(9, 2, 'r');
    b.set(6, 3, 'r');
    b.set(5, 4, 'r');

    // Arm stretched to the reins.
    b.limb(21, 8, 27, 7, '#', 2);
    b.rect(27, 6, 3, 2, 'o');

    // Bent leg tucked up.
    b.limb(10, 15, 5, 19, '#', 3);
    b.rect(2, 18, 5, 3, '#');
  });
}

function knightStandDef(): SpriteDef {
  return makeDef(24, 34, (b) => {
    b.rect(1, 9, 7, 10, '#');
    b.rect(2, 10, 5, 7, 'b');
    b.set(4, 13, 'g');
    b.set(4, 14, 'g');
    b.set(2, 17, '#');
    b.set(6, 17, '#');
    b.set(4, 18, '#');

    b.set(10, 0, 'r');
    b.set(9, 1, 'r');
    b.set(11, 1, 'r');
    b.set(9, 2, 'r');
    b.rect(9, 1, 10, 9, '#');
    b.hline(10, 17, 0, '#');
    b.hline(13, 18, 4, 'o');
    b.set(17, 4, '#');
    b.hline(10, 19, 8, 'b');
    b.set(19, 6, 'g');

    b.rect(8, 10, 12, 10, '#');
    b.rect(10, 11, 8, 9, 'b');
    b.set(13, 13, 'g');
    b.set(12, 14, 'g');
    b.set(14, 14, 'g');
    b.set(13, 15, 'g');
    b.hline(9, 19, 19, 'g');

    b.limb(19, 12, 22, 18, '#', 2);
    b.rect(21, 18, 3, 2, 'o');

    b.rect(10, 20, 4, 9, '#');
    b.rect(15, 20, 4, 9, '#');
    b.rect(9, 29, 6, 3, '#');
    b.rect(15, 29, 6, 3, '#');
    b.set(9, 29, 'o');
    b.set(15, 29, 'o');
    b.set(14, 25, 'o');
    b.set(18, 25, 'o');
  });
}

function knightTumbleDef(): SpriteDef {
  return makeDef(24, 24, (b) => {
    b.rect(4, 4, 16, 14, '#');
    b.rect(6, 2, 12, 4, '#');
    b.rect(3, 8, 4, 6, '#');
    b.rect(17, 9, 4, 5, '#');
    b.hline(8, 15, 8, 'o');
    b.set(14, 8, '#');
    b.hline(6, 14, 14, 'b');
    b.set(11, 15, 'g');
    b.rect(1, 3, 3, 3, 'r');
    b.rect(7, 18, 4, 4, '#');
    b.rect(14, 17, 5, 3, '#');
  });
}

function knightDazedDef(): SpriteDef {
  return makeDef(30, 16, (b) => {
    b.rect(2, 5, 10, 8, '#');
    b.hline(3, 9, 4, 'o');
    b.set(8, 4, '#');
    b.rect(10, 8, 10, 6, '#');
    b.rect(12, 9, 6, 3, 'b');
    b.rect(20, 2, 3, 7, '#');
    b.rect(24, 1, 3, 6, '#');
    b.rect(19, 0, 4, 2, '#');
    b.rect(23, 0, 5, 2, '#');
    b.rect(0, 3, 3, 3, 'r');
  });
}

const PRINCESS_STAND = spriteFromRows([
  '.....g..g.....',
  '....gggggg....',
  '....g.gg.g....',
  '.....gggg.....',
  '....######....',
  '...##oooo##...',
  '...#o#oo#o#...',
  '...#oooooo#...',
  '....#oooo#....',
  '.....####.....',
  '...rrrrrrr....',
  '..rrrrrrrrr...',
  '..rrrbrrrrr...',
  '.rrrrrrrrrrr..',
  '.rrrrrrrrrrr..',
  '.rrrrrrrrrrr..',
  '..rrrrrrrrr...',
  '..rrrrrrrrr...',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '..rrrrrrrrr...',
  '..rrrrrrrrr...',
  '.###########..',
]);

const PRINCESS_HELD = spriteFromRows([
  '.....g..g.....',
  '....gggggg....',
  '....g.gg.g....',
  '.....gggg.....',
  '....######....',
  '...##oooo##...',
  '...#o#oo#o#...',
  '...#oooooo#...',
  '....#oooo#....',
  '.....####.....',
  '..r..rrrr..r..',
  '..r.rrrrrr.r..',
  '..rrrrbrrrrr..',
  '.rrrrrrrrrrr..',
  '.rrrrrrrrrrr..',
  '.rrrrrrrrrrr..',
  '..rrrrrrrrr...',
  '..rrrrrrrrr...',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '...rrrrrrr....',
  '..rrrrrrrrr...',
  '..rrrrrrrrr...',
  '.###########..',
]);

function dragonDef(frame: number): SpriteDef {
  return makeDef(68, 44, (b) => {
    if (frame === 0) {
      b.poly(
        [
          [30, 20],
          [13, 2],
          [17, 0],
          [31, 5],
          [40, 12],
          [42, 20],
        ],
        '#',
      );
      b.line(30, 20, 17, 2, 'o');
      b.line(34, 20, 25, 5, 'o');
      b.line(38, 20, 34, 9, 'o');
    } else {
      b.poly(
        [
          [30, 19],
          [9, 25],
          [13, 34],
          [26, 39],
          [38, 31],
          [42, 21],
        ],
        '#',
      );
      b.line(30, 20, 12, 28, 'o');
      b.line(34, 21, 22, 34, 'o');
      b.line(38, 22, 34, 33, 'o');
    }

    // Tail with a spade tip.
    b.limb(44, 25, 63, 16, '#', 4);
    b.limb(55, 21, 63, 16, '#', 2);
    b.poly(
      [
        [62, 11],
        [67, 16],
        [63, 21],
        [60, 16],
      ],
      '#',
    );

    const body: Array<[number, number, number]> = [
      [16, 25, 41],
      [17, 23, 43],
      [18, 22, 45],
      [19, 21, 46],
      [20, 21, 46],
      [21, 21, 46],
      [22, 22, 45],
      [23, 23, 44],
      [24, 24, 43],
      [25, 26, 41],
      [26, 28, 39],
      [27, 30, 37],
      [28, 32, 35],
    ];
    for (const [y, x1, x2] of body) b.hline(x1, x2, y, '#');

    // Neck.
    b.limb(24, 21, 11, 11, '#', 6);
    b.limb(22, 19, 12, 9, '#', 4);

    // Head: wedge snout, open jaw, brow, horn.
    b.poly(
      [
        [1, 9],
        [9, 6],
        [16, 7],
        [18, 12],
        [10, 13],
        [1, 14],
      ],
      '#',
    );
    b.poly(
      [
        [2, 16],
        [11, 14],
        [15, 17],
        [7, 20],
        [1, 18],
      ],
      '#',
    );
    b.line(12, 7, 19, 1, '#');
    b.line(13, 7, 20, 2, '#');
    b.set(8, 9, 'o');
    b.set(9, 9, '#');
    b.set(4, 11, 'o');
    b.set(6, 12, 'o');
    // Teeth.
    b.set(3, 15, 'o');
    b.set(6, 15, 'o');
    b.set(9, 15, 'o');
    b.set(5, 17, 'o');

    // Clawed legs.
    b.limb(31, 27, 29, 39, '#', 3);
    b.limb(40, 27, 42, 38, '#', 3);
    b.rect(26, 39, 5, 2, '#');
    b.rect(39, 38, 6, 2, '#');
    b.set(26, 39, 'o');
    b.set(41, 38, 'o');

    // Pale belly plates.
    b.hline(27, 33, 27, 'o');
    b.hline(28, 34, 29, 'o');
    b.hline(30, 35, 31, 'o');
    b.set(24, 25, 'o');
  });
}

function dragonSmallDef(): SpriteDef {
  return makeDef(42, 26, (b) => {
    b.poly(
      [
        [22, 12],
        [10, 0],
        [13, 0],
        [25, 6],
        [31, 11],
      ],
      '#',
    );
    b.poly(
      [
        [22, 13],
        [8, 20],
        [14, 24],
        [26, 20],
        [31, 13],
      ],
      '#',
    );
    b.hline(14, 26, 12, '#');
    b.hline(16, 28, 13, '#');
    b.hline(18, 27, 14, '#');
    b.limb(25, 13, 33, 9, '#', 2);
    b.poly(
      [
        [33, 7],
        [38, 10],
        [34, 13],
        [32, 10],
      ],
      '#',
    );
    b.poly(
      [
        [8, 8],
        [14, 7],
        [15, 12],
        [9, 13],
      ],
      '#',
    );
    b.set(11, 9, 'o');
    b.set(17, 16, 'o');
    b.set(20, 16, 'o');
    b.set(23, 16, 'o');
  });
}

function harpyDef(frame: number): SpriteDef {
  return makeDef(34, 28, (b) => {
    if (frame === 0) {
      b.poly(
        [
          [18, 13],
          [25, 2],
          [29, 0],
          [31, 4],
          [27, 7],
          [31, 9],
          [26, 13],
          [27, 16],
          [20, 18],
        ],
        '#',
      );
      b.line(18, 13, 28, 2, 'o');
      b.line(20, 15, 30, 5, 'o');
      b.line(22, 16, 28, 10, 'o');
    } else {
      b.poly(
        [
          [18, 14],
          [29, 17],
          [32, 22],
          [28, 25],
          [29, 27],
          [24, 26],
          [23, 29],
          [19, 20],
        ],
        '#',
      );
      b.line(19, 16, 29, 20, 'o');
      b.line(21, 18, 28, 24, 'o');
      b.line(22, 19, 24, 26, 'o');
    }

    // Tail feathers.
    b.line(23, 15, 32, 12, '#');
    b.line(24, 17, 33, 17, '#');
    b.line(23, 19, 31, 22, '#');

    // Bird body.
    b.poly(
      [
        [14, 11],
        [23, 11],
        [25, 17],
        [20, 22],
        [14, 20],
      ],
      '#',
    );
    b.set(16, 14, 'o');
    b.set(17, 16, 'o');
    b.set(18, 18, 'o');
    b.set(15, 10, 'b');
    b.set(16, 10, 'b');

    // Head in profile: dark hair, pale face, single eye, gold beak.
    b.rect(6, 2, 9, 8, '#');
    b.poly(
      [
        [7, 3],
        [11, 3],
        [11, 8],
        [9, 9],
        [7, 8],
        [6, 7],
        [7, 6],
      ],
      'o',
    );
    b.set(9, 5, '#');
    b.line(13, 2, 19, 1, '#');
    b.line(13, 4, 20, 5, '#');
    b.line(12, 7, 18, 9, '#');
    b.set(13, 3, 'r');
    b.set(12, 2, 'r');

    // Beak.
    b.poly(
      [
        [7, 6],
        [3, 7],
        [7, 9],
      ],
      'g',
    );
    b.set(7, 6, '#');

    // Talons.
    b.limb(16, 21, 15, 25, '#', 2);
    b.limb(20, 21, 21, 25, '#', 2);
    b.hline(12, 15, 26, '#');
    b.hline(19, 23, 26, '#');
    b.set(11, 26, 'o');
    b.set(24, 26, 'o');
  });
}

function eagleDef(frame: number): SpriteDef {
  return makeDef(34, 20, (b) => {
    if (frame === 0) {
      b.poly(
        [
          [17, 9],
          [9, 1],
          [13, 0],
          [22, 4],
          [29, 0],
          [30, 5],
          [23, 10],
        ],
        '#',
      );
      b.line(17, 7, 13, 1, 'o');
      b.line(21, 6, 28, 2, 'o');
    } else {
      b.poly(
        [
          [16, 10],
          [5, 16],
          [12, 18],
          [22, 15],
          [30, 18],
          [28, 11],
          [22, 10],
        ],
        '#',
      );
      b.line(16, 12, 8, 16, 'o');
      b.line(21, 12, 27, 15, 'o');
    }

    b.poly(
      [
        [14, 8],
        [24, 8],
        [26, 13],
        [20, 16],
        [14, 13],
      ],
      '#',
    );
    b.rect(7, 6, 8, 7, '#');
    b.rect(8, 7, 6, 4, 'o');
    b.set(12, 8, '#');
    b.poly(
      [
        [7, 9],
        [2, 10],
        [7, 12],
      ],
      '#',
    );
    b.set(7, 12, 'o');
    b.poly(
      [
        [25, 10],
        [33, 7],
        [33, 12],
        [26, 13],
      ],
      '#',
    );
    b.hline(18, 21, 17, '#');
    b.set(17, 17, 'o');
    b.set(22, 17, 'o');
  });
}

function prickleDef(variant: number): SpriteDef {
  const w = variant === 0 ? 26 : 20;
  const h = variant === 0 ? 38 : 30;
  return makeDef(w, h, (b) => {
    const stemX = Math.floor(w / 2) - 3;
    const top = variant === 0 ? 5 : 4;
    const bottom = h - 3;

    b.rect(stemX, top + 2, 7, bottom - top - 2, '#');
    b.hline(stemX + 1, stemX + 5, top, '#');
    b.hline(stemX + 1, stemX + 5, top + 1, '#');
    b.set(stemX + 2, top - 1, '#');
    b.set(stemX + 4, top - 1, '#');

    b.limb(stemX, top + 11, stemX - 6, top + 11, '#', 3);
    b.limb(stemX - 6, top + 11, stemX - 6, top + 3, '#', 3);
    b.limb(stemX + 7, top + 16, stemX + 11, top + 16, '#', 3);
    b.limb(stemX + 11, top + 16, stemX + 11, top + 9, '#', 3);

    for (let y = top + 3; y < bottom; y += 4) {
      b.set(stemX - 1, y, 'o');
      b.set(stemX + 7, y + 2, 'o');
    }
    for (let y = top + 2; y < top + 10; y += 3) {
      b.set(stemX - 7, y, 'o');
      b.set(stemX + 12, y + 6, 'o');
    }

    b.hline(stemX - 2, stemX + 8, bottom, '#');
    b.set(stemX + 3, top - 2, 'g');
    b.set(stemX + 4, top - 2, 'g');
    b.set(stemX + 3, top - 3, 'o');
  });
}

function fenceDef(): SpriteDef {
  return makeDef(44, 26, (b) => {
    b.rect(2, 5, 5, 21, '#');
    b.rect(37, 5, 5, 21, '#');
    b.set(2, 4, '#');
    b.set(3, 3, '#');
    b.set(6, 4, '#');
    b.set(37, 4, '#');
    b.set(38, 3, '#');
    b.set(41, 4, '#');
    b.rect(0, 8, 44, 4, '#');
    b.rect(0, 16, 44, 4, '#');
    b.hline(6, 36, 9, 'o');
    b.hline(6, 36, 17, 'o');
    b.set(9, 10, '+');
    b.set(33, 10, '+');
    b.set(9, 18, '+');
    b.set(33, 18, '+');
    b.set(4, 7, 'o');
    b.set(39, 7, 'o');
  });
}

function trapOpenDef(): SpriteDef {
  return makeDef(36, 20, (b) => {
    // Chain trailing away.
    b.hline(0, 8, 15, '#');
    b.set(2, 16, '#');
    b.set(5, 14, '#');
    // Base plate and spring.
    b.rect(9, 16, 18, 2, '#');
    b.set(11, 15, 'o');
    b.set(13, 15, 'o');
    b.set(22, 15, 'o');
    b.set(24, 15, 'o');
    // Open jaws, tall and toothy.
    b.limb(4, 16, 4, 7, '#', 2);
    b.limb(4, 7, 10, 2, '#', 2);
    b.limb(32, 16, 32, 7, '#', 2);
    b.limb(32, 7, 26, 2, '#', 2);
    // Teeth pointing into the open mouth.
    b.set(6, 7, 'o');
    b.set(8, 5, 'o');
    b.set(11, 3, 'o');
    b.set(30, 7, 'o');
    b.set(28, 5, 'o');
    b.set(25, 3, 'o');
    // Trigger plate.
    b.rect(15, 13, 6, 2, 'g');
    b.set(17, 12, '#');
    b.set(3, 5, 'o');
    b.set(33, 5, 'o');
  });
}

function trapSnapDef(): SpriteDef {
  return makeDef(36, 20, (b) => {
    b.hline(0, 8, 16, '#');
    b.rect(9, 16, 18, 3, '#');
    b.rect(6, 9, 24, 2, '#');
    b.rect(8, 11, 20, 2, '#');
    for (let x = 7; x < 30; x += 4) {
      b.set(x, 11, 'o');
      b.set(x + 2, 9, 'o');
    }
    b.rect(15, 13, 6, 2, 'g');
    b.set(3, 8, 'o');
    b.set(33, 8, 'o');
    b.set(5, 4, '+');
    b.set(30, 3, '+');
    b.set(17, 2, '+');
  });
}

function cloudDef(variant: number): SpriteDef {
  return makeDef(48, 16, (b) => {
    if (variant === 0) {
      b.line(5, 13, 42, 13, '#');
      b.line(42, 13, 42, 10, '#');
      b.line(42, 10, 39, 8, '#');
      b.line(39, 8, 36, 7, '#');
      b.line(36, 7, 35, 5, '#');
      b.line(35, 5, 32, 3, '#');
      b.line(32, 3, 29, 4, '#');
      b.line(29, 4, 28, 6, '#');
      b.line(28, 6, 25, 6, '#');
      b.line(25, 6, 24, 4, '#');
      b.line(24, 4, 20, 3, '#');
      b.line(20, 3, 17, 5, '#');
      b.line(17, 5, 15, 5, '#');
      b.line(15, 5, 12, 6, '#');
      b.line(12, 6, 10, 8, '#');
      b.line(10, 8, 7, 9, '#');
      b.line(7, 9, 6, 11, '#');
      b.line(6, 11, 5, 13, '#');
    } else {
      b.line(10, 12, 38, 12, '#');
      b.line(38, 12, 38, 9, '#');
      b.line(38, 9, 35, 7, '#');
      b.line(35, 7, 32, 6, '#');
      b.line(32, 6, 30, 4, '#');
      b.line(30, 4, 27, 3, '#');
      b.line(27, 3, 24, 4, '#');
      b.line(24, 4, 23, 6, '#');
      b.line(23, 6, 20, 5, '#');
      b.line(20, 5, 17, 6, '#');
      b.line(17, 6, 15, 8, '#');
      b.line(15, 8, 12, 9, '#');
      b.line(12, 9, 11, 11, '#');
      b.line(11, 11, 10, 12, '#');
    }
  });
}

const TUFT = spriteFromRows([
  '.......#....',
  '..#....#..#.',
  '..#...#...#.',
  '.#.#..#..#..',
  '.#.#..#.##..',
  '.#..#.#.#...',
  '#...#.#.#...',
]);

const FLOWER = spriteFromRows([
  '..b.b..',
  '.bb.bb.',
  'b..g..b',
  '.bgggb.',
  'b..g..b',
  '.bb.bb.',
  '..b.b..',
]);

const FLOWER_TWINKLE = spriteFromRows([
  '..b.b..',
  '.bb.bb.',
  'b..g..b',
  '.bgogb.',
  'b..g..b',
  '.bb.bb.',
  '..b.b..',
]);

function castleDef(): SpriteDef {
  return makeDef(104, 88, (b) => {
    b.hline(0, 103, 87, '#');
    b.hline(10, 92, 86, '+');
    b.rect(32, 26, 40, 61, '#');
    for (let x = 32; x < 72; x += 6) {
      b.rect(x, 20, 4, 7, '#');
    }
    b.rect(44, 62, 16, 25, 'o');
    b.rect(46, 58, 12, 6, 'o');
    b.set(45, 64, 'o');
    b.set(58, 64, 'o');
    b.rect(38, 34, 3, 7, 'o');
    b.rect(48, 34, 3, 7, 'o');
    b.rect(58, 34, 3, 7, 'o');
    b.rect(38, 46, 3, 7, 'o');
    b.rect(58, 46, 3, 7, 'o');
    b.rect(14, 34, 20, 53, '#');
    b.rect(70, 34, 20, 53, '#');
    for (let x = 14; x < 34; x += 5) {
      b.rect(x, 28, 3, 7, '#');
    }
    for (let x = 70; x < 90; x += 5) {
      b.rect(x, 28, 3, 7, '#');
    }
    b.rect(20, 44, 3, 6, 'o');
    b.rect(26, 52, 3, 6, 'o');
    b.rect(76, 44, 3, 6, 'o');
    b.rect(82, 52, 3, 6, 'o');
    b.vline(51, 4, 20, '#');
    b.poly(
      [
        [52, 4],
        [66, 8],
        [52, 12],
      ],
      'b',
    );
    b.set(55, 8, 'g');
    b.set(36, 52, '+');
    b.set(64, 56, '+');
    b.set(18, 60, '+');
    b.set(86, 64, '+');
  });
}

export function buildSpriteBank(p: Palette): SpriteBank {
  const bakeDef = (def: SpriteDef) => bake(def, p);
  return {
    horseGallop: [0, 1, 2, 3].map((i) => bakeDef(horseFrame(i))),
    horseJump: bakeDef(horseJumpDef()),
    horseRear: bakeDef(horseRearDef()),
    horseIdle: bakeDef(horseIdleDef()),
    rider: bakeDef(riderDef()),
    riderJump: bakeDef(riderJumpDef()),
    riderDuck: bakeDef(riderDuckDef()),
    knightStand: bakeDef(knightStandDef()),
    knightTumble: bakeDef(knightTumbleDef()),
    knightDazed: bakeDef(knightDazedDef()),
    princessStand: bakeDef(PRINCESS_STAND),
    princessHeld: bakeDef(PRINCESS_HELD),
    dragon: [0, 1].map((i) => bakeDef(dragonDef(i))),
    dragonSmall: bakeDef(dragonSmallDef()),
    harpy: [0, 1].map((i) => bakeDef(harpyDef(i))),
    eagle: [0, 1].map((i) => bakeDef(eagleDef(i))),
    prickle: [0, 1].map((i) => bakeDef(prickleDef(i))),
    fence: bakeDef(fenceDef()),
    trapOpen: bakeDef(trapOpenDef()),
    trapSnap: bakeDef(trapSnapDef()),
    cloud: [0, 1].map((i) => bakeDef(cloudDef(i))),
    tuft: [bakeDef(TUFT), bakeDef(TUFT)],
    castle: bakeDef(castleDef()),
    flower: bakeDef(FLOWER),
    flowerTwinkle: bakeDef(FLOWER_TWINKLE),
  };
}

/** Rebuilds the whole bank whenever the day/night palette has drifted enough. */
export class SpriteBankCache {
  private bank: SpriteBank;
  private key = '';

  constructor(palette: Palette) {
    this.bank = buildSpriteBank(palette);
  }

  get(palette: Palette, key: string): SpriteBank {
    if (key !== this.key) {
      this.bank = buildSpriteBank(palette);
      this.key = key;
    }
    return this.bank;
  }
}
