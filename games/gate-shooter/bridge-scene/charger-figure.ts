import { ExtrudeGeometry, Group, IcosahedronGeometry, Shape, TorusGeometry, Vector3, type BufferGeometry, type Mesh } from 'three';
import {
  actChange,
  bendAside,
  bendForward,
  cycle,
  fallingMoves,
  hangOnBone,
  moveBody,
  pointBone,
  smooth,
  type BossBody,
  type BossShape,
} from './boss-body';
import { createBossPart, mergeBossPart, taperedBar } from './boss-parts';
import { STRIPE_MARK_SECONDS, type BossAct, type BossView } from './bridge-world-view';

/** The charger: a low and wide bull that goes bent forward, all shoulders, neck and horns. */
const SHAPE: BossShape = {
  figure: [4.15, 3.6, 4.1],
  bones: {
    Abdomen: [1.35, 1, 1.5],
    Torso: [1.35, 1.05, 1.25],
    Head: [0.5, 0.52, 0.56],
    UpperArmL: [1.45, 0.85, 1.45],
    UpperArmR: [1.45, 0.85, 1.45],
    LowerArmL: [0.9, 0.75, 0.9],
    LowerArmR: [0.9, 0.75, 0.9],
    UpperLegL: [1.5, 1, 1.5],
    UpperLegR: [1.5, 1, 1.5],
  },
};

const WALK_CYCLES_PER_SECOND = 0.75;
const RUN_CYCLES_PER_SECOND = 2.6;
const BACKWARD_CYCLES_PER_SECOND = 1.3;
const SCRAPES_PER_SECOND = 2.2;
const SWAYS_PER_SECOND = 1.1;

/** Angles are in radians. */
type ChargerPose = {
  /** How far the back is bent toward the player. */
  bend: number;
  /** How far the head is bent on top of that: lowered, it points the horns at the player. */
  headBend: number;
  /** From 0, the arms hang, to 1, they are thrown back. */
  armsBack: number;
  /** How far the whole body is drawn back from where it stands. */
  drawnBack: number;
};
const POSE_BY_ACT: Record<Exclude<BossAct, 'throwing'>, ChargerPose> = {
  walking: { bend: 0.15, headBend: -0.35, armsBack: 0, drawnBack: 0 },
  standing: { bend: 0.1, headBend: -0.3, armsBack: 0, drawnBack: 0 },
  sidestepping: { bend: 0.25, headBend: -0.35, armsBack: 0.3, drawnBack: 0 },
  aiming: { bend: -0.3, headBend: 0.25, armsBack: 0.5, drawnBack: 0.7 },
  charging: { bend: 0.45, headBend: -0.15, armsBack: 1, drawnBack: 0 },
  stunned: { bend: -0.1, headBend: -0.1, armsBack: 0, drawnBack: 0 },
  backingOff: { bend: 0, headBend: -0.3, armsBack: 0, drawnBack: 0 },
};
/** The act that comes before each, whose pose goes over into its own. */
const ACT_BEFORE: Record<Exclude<BossAct, 'throwing'>, Exclude<BossAct, 'throwing'>> = {
  walking: 'backingOff',
  standing: 'walking',
  sidestepping: 'standing',
  aiming: 'sidestepping',
  charging: 'aiming',
  stunned: 'charging',
  backingOff: 'stunned',
};

export type ChargerParts = { root: Group; head: Mesh; shoulders: Mesh; stars: Mesh };
export type ChargerGeometries = { head: BufferGeometry; shoulders: BufferGeometry; stars: BufferGeometry };

export function createChargerParts(geometries: ChargerGeometries): ChargerParts {
  const head = createBossPart(geometries.head);
  const shoulders = createBossPart(geometries.shoulders);
  const stars = createBossPart(geometries.stars);
  const root = new Group();
  root.add(head, shoulders, stars);
  return { root, head, shoulders, stars };
}

export function poseCharger(body: BossBody, parts: ChargerParts, boss: BossView): void {
  const isStunned = boss.act === 'stunned' && boss.fallSeconds === null;
  parts.stars.visible = isStunned;
  if (boss.fallSeconds !== null) moveBody(body, SHAPE, fallingMoves(boss.fallSeconds));
  else poseLivingCharger(body, boss);
  const { root, bones } = body;
  root.updateMatrixWorld(true);
  hangOnBone(parts.head, bones.Head, body);
  hangOnBone(parts.shoulders, bones.Torso, body);
  if (isStunned) {
    parts.stars.position.copy(parts.head.position).y += 1.5;
    parts.stars.rotation.y = boss.actSeconds * 5;
  }
}

function poseLivingCharger(body: BossBody, boss: BossView): void {
  const { act, actSeconds, walkSeconds } = boss;
  if (act === 'throwing') throw new Error('A charger throws nothing');
  const change = actChange(boss);
  const before = POSE_BY_ACT[ACT_BEFORE[act]];
  const now = POSE_BY_ACT[act];
  const between = (part: keyof ChargerPose): number => before[part] + (now[part] - before[part]) * change;

  const { root, bones } = body;
  const scrape = act === 'aiming' ? scrapeOf(actSeconds) : 0;
  moveBody(body, SHAPE, movesOf(act, actSeconds, walkSeconds, change, scrape));
  root.position.z -= between('drawnBack') + scrape * 0.18;
  const sway = act === 'stunned' ? Math.sin(actSeconds * SWAYS_PER_SECOND * Math.PI * 2) * smooth(actSeconds / 0.3) : 0;
  bendForward(bones.Abdomen, between('bend') + scrape * 0.1);
  bendAside(bones.Abdomen, sway * 0.3);
  bendForward(bones.Head, between('headBend'));
  bendAside(bones.Head, sway * 0.35);
  const armsBack = between('armsBack');
  for (const [side, upperArm, lowerArm] of [[1, bones.UpperArmL, bones.LowerArmL], [-1, bones.UpperArmR, bones.LowerArmR]] as const) {
    pointBone(upperArm, side * 0.75, -0.75 + armsBack * 0.35, 0.25 - armsBack * 0.95);
    pointBone(lowerArm, side * (0.15 + armsBack * 0.3), -0.9 + armsBack * 0.4, 0.35 - armsBack * 1.1);
  }
}

/** From 0 to 1 and back, one foot after the other, until it starts to run. */
function scrapeOf(actSeconds: number): number {
  const isOver = actSeconds > STRIPE_MARK_SECONDS - 0.1;
  return isOver ? 0 : 0.5 - 0.5 * Math.cos(actSeconds * SCRAPES_PER_SECOND * Math.PI * 2);
}

function movesOf(act: BossAct, actSeconds: number, walkSeconds: number, change: number, scrape: number): Parameters<typeof moveBody>[2] {
  const idle = { weight: 1, moment: cycle(actSeconds) };
  const walk = { weight: 1, moment: cycle(walkSeconds * WALK_CYCLES_PER_SECOND) };
  switch (act) {
    case 'standing':
    case 'stunned':
      return { idle: { ...idle, weight: change }, walk: { ...walk, weight: 1 - change } };
    case 'aiming':
      // The first part of a step, forth and back: a foot that scrapes the road.
      return { idle: { ...idle, weight: 1 - change * 0.7 }, run: { weight: change * 0.7, moment: 0.05 + scrape * 0.3 } };
    case 'charging':
      return { run: { weight: 1, moment: cycle(0.05 + actSeconds * RUN_CYCLES_PER_SECOND) } };
    case 'backingOff':
      return {
        idle: { ...idle, weight: 1 - change },
        walk: { weight: change, moment: 1 - cycle(actSeconds * BACKWARD_CYCLES_PER_SECOND) },
      };
    default:
      return { walk };
  }
}

const IVORY = '#f3e3bd';
const HORN_TIP = '#5d4a38';
const IRON = '#3b3a40';
const BRASS = '#d9a441';

export function createChargerGeometries(): ChargerGeometries {
  return { head: createHornGeometry(), shoulders: createShoulderGeometry(), stars: createStarGeometry() };
}

/** Horns that go out to both sides and then turn up, past the outline of the back also from above, and a nose ring. */
function createHornGeometry(): BufferGeometry {
  const pieces: [BufferGeometry, string][] = [];
  for (const side of [-1, 1]) {
    const points = [
      [0.3, 0.55, 0.1, 0.38], [1.1, 0.8, 0, 0.37], [1.85, 1.25, 0.05, 0.32], [2.35, 1.95, 0.25, 0.23], [2.4, 2.9, 0.6, 0.03],
    ].map(([x, y, z, radius]) => ({ place: new Vector3(side * x!, y, z), radius: radius! }));
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1]!;
      const to = points[index]!;
      pieces.push([taperedBar(from.place, to.place, from.radius, to.radius), index === points.length - 1 ? HORN_TIP : IVORY]);
    }
  }
  pieces.push([new TorusGeometry(0.2, 0.05, 6, 12).translate(0, -0.05, 1.05), BRASS]);
  return mergeBossPart(pieces);
}

/** Iron plates with spikes on both shoulders. */
function createShoulderGeometry(): BufferGeometry {
  const pieces: [BufferGeometry, string][] = [];
  for (const side of [-1, 1]) {
    pieces.push([new IcosahedronGeometry(0.85, 1).scale(1, 0.75, 1).translate(side * 1.35, 0.75, 0), IRON]);
    for (const [x, y, z] of [[1.3, 1.7, 0], [2.1, 1.35, 0.1], [1.45, 1.5, -0.65]]) {
      const tip = new Vector3(side * x!, y, z);
      const foot = new Vector3(side * 1.35, 0.75, 0).lerp(tip, 0.5);
      pieces.push([taperedBar(foot, tip, 0.2, 0.02), IVORY]);
    }
  }
  return mergeBossPart(pieces);
}

/** They go around the head while it is stunned. */
function createStarGeometry(): BufferGeometry {
  const pieces: [BufferGeometry, string][] = [];
  const outline = new Shape();
  for (let corner = 0; corner < 10; corner++) {
    const angle = (corner / 10) * Math.PI * 2 + Math.PI / 2;
    const reach = corner % 2 === 0 ? 0.62 : 0.27;
    outline.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  for (let place = 0; place < 4; place++) {
    const angle = (place / 4) * Math.PI * 2;
    const star = new ExtrudeGeometry(outline, { depth: 0.2, bevelEnabled: false }).rotateX(-Math.PI / 2);
    pieces.push([star.translate(Math.cos(angle) * 1.7, 0, Math.sin(angle) * 1.7), '#ffe14a']);
  }
  return mergeBossPart(pieces);
}
