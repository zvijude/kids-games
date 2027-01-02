import { MathUtils, type WebGLRenderer } from 'three';
import { DIVIDER_NEAR_Z, LEFT_LANE, RIGHT_LANE } from './bridge-layout';
import { FALLEN_ZOMBIE_SECONDS, RUNNER_ZOMBIE, type BridgeWorldView } from './bridge-world-view';
import { CharacterCrowd, photographCharacter } from './character-sprites';
import { frostAt, trembleAside } from './frost';
import { findClip, type AnimatedModel } from './scene-models';
import { createPaintedZombie, type ZombieSkinColors } from './zombie-skin';

const ZOMBIE_COLORS: ZombieSkinColors = { skin: [232, 12, 10], trousers: [120, 10, 18] };
const WALK_POSES = 10;
const FALL_POSES = 6;
const HEADINGS = [-0.38, 0.04, 0.42];
/** The angles at which the camera sees the bridge, from its far end to just in front of the soldier: see bridge-camera.ts. */
const ELEVATIONS = [0.56, 0.72, 0.92, 1.16];
const ZOMBIE_SCALE = 1.36;
const PICTURES_PER_ZOMBIE = 8;
/** Not wider: a bullet hits only 0.4 to each side of the zombie, and would be seen going through the outer ones. */
const KNOT_WIDTH = 1.4;
/** So far from the edge of the deck a drawn zombie keeps, so that its arms do not go through the rail. */
const EDGE_ROOM = 0.45;

export type ZombieHorde = { crowd: CharacterCrowd; update(view: BridgeWorldView): void };

/** All the zombies but the runners, which are drawn in runner-figures.ts. */
export function createZombieHorde(
  renderer: WebGLRenderer,
  model: AnimatedModel,
  zombieCapacity: number,
  fallenCapacity: number,
): ZombieHorde {
  const figure = createPaintedZombie(model, ZOMBIE_COLORS);
  const walk = findClip(model, 'Walk');
  const fall = findClip(model, 'Death');
  const sheet = photographCharacter(renderer, {
    figure,
    poses: [
      ...Array.from({ length: WALK_POSES }, (_, index) => ({ clip: walk, position: index / WALK_POSES, lean: 0 })),
      ...Array.from({ length: FALL_POSES }, (_, index) => ({ clip: fall, position: 0.12 + index * 0.13, lean: 0 })),
    ],
    elevations: ELEVATIONS,
    headings: HEADINGS,
    pictureSize: 2,
    middle: { y: 0.62, z: 0 },
    picturePixels: 128,
  });
  const crowd = new CharacterCrowd(sheet, (zombieCapacity + fallenCapacity) * PICTURES_PER_ZOMBIE, 0.55);

  function addZombie(
    x: number,
    y: number,
    z: number,
    variety: number,
    pose: number,
    brightness: number,
    frost: number,
  ): void {
    const heading = Math.floor(variety * 97) % HEADINGS.length;
    const mirror = Math.floor(variety * 211) % 2 === 0 ? 1 : -1;
    const scale = ZOMBIE_SCALE * (0.93 + 0.16 * ((variety * 37) % 1)) * mirror;
    crowd.add(x, y, z, scale, pose, heading, brightness * (0.98 + 0.34 * ((variety * 61) % 1)), frost);
  }

  /**
   * One zombie of the game is drawn as a knot of them: the horde the user approved is a dense carpet, and the game is
   * balanced for far fewer, since the road is short and they walk fast. The others trail behind it, so none of them
   * reaches the soldier or a container before it does.
   */
  function addKnot(
    x: number,
    y: number,
    z: number,
    variety: number,
    pose: number,
    brightness: number,
    frost: number,
  ): void {
    for (let member = 0; member < PICTURES_PER_ZOMBIE; member++) {
      const own = (variety + member * 0.317) % 1;
      const asideX = member === 0 ? 0 : ((own * 13) % 1) - 0.5;
      const behindZ = member === 0 ? 0 : 0.25 + member * 0.32 + ((own * 29) % 1) * 0.3;
      const memberZ = z - behindZ;
      // Nearer than the rail between the lanes the deck is one, and the horde may stand on all of it.
      const rightEdge = memberZ < DIVIDER_NEAR_Z ? LEFT_LANE.maxX : RIGHT_LANE.maxX;
      const keptX = MathUtils.clamp(x + asideX * KNOT_WIDTH, LEFT_LANE.minX + EDGE_ROOM, rightEdge - EDGE_ROOM);
      addZombie(keptX, y, memberZ, own, (pose < WALK_POSES ? (pose + member * 3) % WALK_POSES : pose), brightness, frost);
    }
  }

  return {
    crowd,
    update({ zombies, fallenZombies, freeze }) {
      crowd.begin();
      for (let index = 0; index < zombies.count; index++) {
        if (zombies.kind[index] === RUNNER_ZOMBIE) continue;
        const pose = Math.floor(zombies.stride[index]! * WALK_POSES) % WALK_POSES;
        const z = zombies.z[index]!;
        const variety = zombies.variety[index]!;
        addKnot(zombies.x[index]! + trembleAside(freeze, variety), 0, z, variety, pose, 1, frostAt(freeze, z));
      }
      for (let slot = 0; slot < fallenZombies.capacity; slot++) {
        const age = fallenZombies.ageSeconds[slot]! / FALLEN_ZOMBIE_SECONDS;
        if (age >= 1 || fallenZombies.kind[slot] === RUNNER_ZOMBIE) continue;
        const variety = fallenZombies.variety[slot]!;
        // Thrown up and back by the hit, and it sinks into the road at the end instead of vanishing.
        const flight = Math.min(1, age * 1.6);
        const y = Math.sin(flight * Math.PI) * (0.7 + variety * 1.1) - Math.max(0, age - 0.7) * 2.4;
        const z = fallenZombies.z[slot]! - flight * (0.6 + variety * 1.2);
        const thrownX = fallenZombies.x[slot]! + (variety - 0.5) * flight * 1.2;
        const pose = WALK_POSES + Math.min(FALL_POSES - 1, Math.floor(age * 1.7 * FALL_POSES));
        addKnot(thrownX, y, z, variety, pose, 1.05, frostAt(freeze, fallenZombies.z[slot]!));
      }
      crowd.end();
    },
  };
}
