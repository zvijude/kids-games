import { DodecahedronGeometry, Group, type BufferGeometry, type Mesh } from 'three';
import {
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
import { createBossPart, mergeBossPart } from './boss-parts';
import { createRockGeometry, HELD_ROCK_SCALE, ROCK_COLOR, ROCK_HELD_Y } from './boss-rock';
import type { BossView } from './bridge-world-view';

/** The thrower: a tall and narrow figure of stone with long and heavy arms. */
const SHAPE: BossShape = {
  figure: [3.3, 4.6, 3.3],
  bones: {
    Abdomen: [0.8, 1.1, 0.8],
    Torso: [1, 1, 0.9],
    Head: [0.5, 0.42, 0.5],
    UpperArmL: [1.1, 1.15, 1.1],
    UpperArmR: [1.1, 1.15, 1.1],
    LowerArmL: [1.5, 1.15, 1.5],
    LowerArmR: [1.5, 1.15, 1.5],
  },
};
const LEAN_BACK = -0.55;
const WALK_CYCLES_PER_SECOND = 0.65;

/** The moments of a throw, since the rocks left the hands; it is over before the rocks land. */
const ARMS_ARE_FORWARD = 0.14;
const ARMS_ARE_DOWN = 0.5;
const ROCK_IS_TAKEN = 0.75;
const ROCK_IS_UP = 1.35;
/** The middle of the rock when it is lifted off the road. */
const ROCK_LIFTED_FROM = { y: 1.1, z: 2 };

export type ThrowerParts = { root: Group; rock: Mesh; slabs: Mesh; leftGauntlet: Mesh; rightGauntlet: Mesh };
export type ThrowerGeometries = { rock: BufferGeometry; slabs: BufferGeometry; gauntlet: BufferGeometry };

export function createThrowerParts(geometries: ThrowerGeometries): ThrowerParts {
  const rock = createBossPart(geometries.rock);
  const slabs = createBossPart(geometries.slabs);
  const leftGauntlet = createBossPart(geometries.gauntlet);
  const rightGauntlet = createBossPart(geometries.gauntlet);
  const root = new Group();
  root.add(rock, slabs, leftGauntlet, rightGauntlet);
  return { root, rock, slabs, leftGauntlet, rightGauntlet };
}

export function poseThrower(body: BossBody, parts: ThrowerParts, boss: BossView): void {
  const { root, bones } = body;
  if (boss.fallSeconds !== null) {
    moveBody(body, SHAPE, fallingMoves(boss.fallSeconds));
    parts.rock.visible = false;
  } else {
    poseLivingThrower(body, parts, boss);
  }
  root.updateMatrixWorld(true);
  hangOnBone(parts.slabs, bones.Torso, body);
  hangOnBone(parts.leftGauntlet, bones.LowerArmL, body);
  hangOnBone(parts.rightGauntlet, bones.LowerArmR, body);
}

function poseLivingThrower(body: BossBody, { rock }: ThrowerParts, boss: BossView): void {
  const { bones } = body;
  const { raised, hasRock } = throwOf(boss);
  const isWalking = boss.act === 'walking';
  moveBody(body, SHAPE, {
    walk: { weight: isWalking ? 1 : 0.25, moment: cycle(boss.walkSeconds * WALK_CYCLES_PER_SECOND) },
    idle: { weight: isWalking ? 0 : 0.75, moment: cycle(boss.actSeconds) },
  });
  bendForward(bones.Abdomen, LEAN_BACK + (1 - raised) * 0.75);
  bendForward(bones.Head, -0.15);
  // From straight up over the head, through straight ahead, down to the road before its feet.
  const turn = raised * Math.PI * 0.5 - (1 - raised) * 0.9;
  for (const [side, upperArm, lowerArm] of [[1, bones.UpperArmL, bones.LowerArmL], [-1, bones.UpperArmR, bones.LowerArmR]] as const) {
    pointBone(upperArm, side * (0.35 + raised * 0.3), Math.sin(turn), Math.cos(turn));
    pointBone(lowerArm, side * (0.1 - raised * 0.35), Math.sin(turn), Math.cos(turn));
  }
  rock.visible = hasRock;
  if (!hasRock) return;
  rock.position.set(0, ROCK_LIFTED_FROM.y + (ROCK_HELD_Y - ROCK_LIFTED_FROM.y) * raised, ROCK_LIFTED_FROM.z * (1 - raised));
  rock.scale.setScalar(HELD_ROCK_SCALE);
}

/** `raised` is 1 while the arms are over the head and 0 while they reach down to the road. */
function throwOf({ act, actSeconds }: BossView): { raised: number; hasRock: boolean } {
  if (act !== 'throwing' || actSeconds >= ROCK_IS_UP) return { raised: 1, hasRock: true };
  if (actSeconds < ARMS_ARE_DOWN) {
    const forward = smooth(actSeconds / ARMS_ARE_FORWARD) * 0.5;
    const down = smooth((actSeconds - ARMS_ARE_FORWARD) / (ARMS_ARE_DOWN - ARMS_ARE_FORWARD)) * 0.5;
    return { raised: 1 - forward - down, hasRock: false };
  }
  const raised = smooth((actSeconds - ROCK_IS_TAKEN) / (ROCK_IS_UP - ROCK_IS_TAKEN));
  return { raised, hasRock: actSeconds >= ROCK_IS_TAKEN };
}

const LIGHT_STONE = '#86aab0';
const DARK_STONE = '#4b7480';

export function createThrowerGeometries(): ThrowerGeometries {
  return {
    rock: mergeBossPart([[createRockGeometry(), ROCK_COLOR]]),
    slabs: createSlabGeometry(),
    gauntlet: createGauntletGeometry(),
  };
}

/** Broken stones that grow out of its shoulders and its back. */
function createSlabGeometry(): BufferGeometry {
  const pieces: [BufferGeometry, string][] = [];
  for (const side of [-1, 1]) {
    pieces.push(
      [new DodecahedronGeometry(0.58).scale(1, 0.85, 1).rotateZ(side * 0.5).translate(side * 1, 0.95, -0.05), LIGHT_STONE],
      [new DodecahedronGeometry(0.4).scale(0.8, 1.3, 0.8).rotateZ(side * -0.5).translate(side * 0.75, 1.45, -0.4), DARK_STONE],
    );
  }
  return mergeBossPart(pieces);
}

/** The stone that has grown around each forearm: along the arm is up. */
function createGauntletGeometry(): BufferGeometry {
  return mergeBossPart([
    [new DodecahedronGeometry(0.5).scale(1, 1.25, 1).translate(0, 0.75, 0), LIGHT_STONE],
    [new DodecahedronGeometry(0.44).scale(1, 0.8, 1).rotateY(0.6).translate(0, 1.3, 0), DARK_STONE],
  ]);
}
