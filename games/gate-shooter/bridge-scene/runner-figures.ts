import { MathUtils, type WebGLRenderer } from 'three';
import { FALLEN_ZOMBIE_SECONDS, RUNNER_REAR_SECONDS, RUNNER_ZOMBIE, type BridgeWorldView } from './bridge-world-view';
import { CharacterCrowd, photographCharacter } from './character-sprites';
import { frostAt, trembleAside } from './frost';
import { findClip, type AnimatedModel } from './scene-models';
import { createPaintedZombie, type ZombieSkinColors } from './zombie-skin';

/** Its skin is its main colour: soldier-look-by-power.test.ts keeps it away from all the others. */
export const RUNNER_COLORS: ZombieSkinColors = { skin: [255, 20, 200], trousers: [70, 16, 84] };
const WALK_POSES = 5;
const REAR_POSES = 3;
const RUN_POSES = 8;
const FALL_POSES = 4;
const FIRST_REAR_POSE = WALK_POSES;
const FIRST_RUN_POSE = FIRST_REAR_POSE + REAR_POSES;
const FIRST_FALL_POSE = FIRST_RUN_POSE + RUN_POSES;
/** Leaning to its front, in radians: bent while it walks, thrown back while it rears, and far forward in its run. */
const LEAN = { walking: 0.32, rearing: -0.3, running: 0.55 };
/** The same angles as those of the horde. All runners come straight at the player, so one heading is enough. */
const ELEVATIONS = [0.56, 0.72, 0.92, 1.16];
/** One large figure, where an ordinary zombie is drawn as a knot of eight. */
const SCALE = 2;
const REARING_SWELL = 0.28;
const RUN_CYCLES_PER_SECOND = 2.6;

export type RunnerFigures = { crowd: CharacterCrowd; update(view: BridgeWorldView): void };

export function createRunnerFigures(
  renderer: WebGLRenderer,
  model: AnimatedModel,
  zombieCapacity: number,
  fallenCapacity: number,
): RunnerFigures {
  const walk = findClip(model, 'Walk');
  const rear = findClip(model, 'Run_Attack');
  const run = findClip(model, 'Run');
  const fall = findClip(model, 'Death');
  const sheet = photographCharacter(renderer, {
    figure: createPaintedZombie(model, RUNNER_COLORS),
    poses: [
      ...Array.from({ length: WALK_POSES }, (_, index) => ({ clip: walk, position: index / WALK_POSES, lean: LEAN.walking })),
      // Both arms go up and wide.
      ...Array.from({ length: REAR_POSES }, (_, index) => ({ clip: rear, position: 0.1 + index * 0.09, lean: LEAN.rearing })),
      ...Array.from({ length: RUN_POSES }, (_, index) => ({ clip: run, position: index / RUN_POSES, lean: LEAN.running })),
      ...Array.from({ length: FALL_POSES }, (_, index) => ({ clip: fall, position: 0.15 + index * 0.2, lean: 0 })),
    ],
    elevations: ELEVATIONS,
    headings: [0],
    pictureSize: 2.3,
    middle: { y: 0.66, z: 0.1 },
    picturePixels: 128,
  });
  const crowd = new CharacterCrowd(sheet, zombieCapacity + fallenCapacity, 0.3);

  return {
    crowd,
    update({ zombies, fallenZombies, freeze }) {
      crowd.begin();
      for (let index = 0; index < zombies.count; index++) {
        if (zombies.kind[index] !== RUNNER_ZOMBIE) continue;
        const z = zombies.z[index]!;
        const variety = zombies.variety[index]!;
        const { pose, swell } = poseOf(zombies.secondsSinceReared[index]!, zombies.stride[index]!);
        const x = zombies.x[index]! + trembleAside(freeze, variety);
        crowd.add(x, 0, z, SCALE * (1 + swell), pose, 0, 1.1, frostAt(freeze, z));
      }
      for (let slot = 0; slot < fallenZombies.capacity; slot++) {
        const age = fallenZombies.ageSeconds[slot]! / FALLEN_ZOMBIE_SECONDS;
        if (age >= 1 || fallenZombies.kind[slot] !== RUNNER_ZOMBIE) continue;
        // Thrown up and back, and sunk into the road at the end, as the others.
        const flight = Math.min(1, age * 1.6);
        const y = Math.sin(flight * Math.PI) * 1.4 - Math.max(0, age - 0.7) * 2.8;
        const pose = FIRST_FALL_POSE + Math.min(FALL_POSES - 1, Math.floor(age * 1.7 * FALL_POSES));
        const z = fallenZombies.z[slot]!;
        crowd.add(fallenZombies.x[slot]!, y, z - flight * 1.6, SCALE, pose, 0, 1.1, frostAt(freeze, z));
      }
      crowd.end();
    },
  };
}

function poseOf(secondsSinceReared: number, stride: number): { pose: number; swell: number } {
  if (secondsSinceReared < 0) return { pose: Math.floor(stride * WALK_POSES) % WALK_POSES, swell: 0 };
  if (secondsSinceReared < RUNNER_REAR_SECONDS) {
    const way = secondsSinceReared / RUNNER_REAR_SECONDS;
    return {
      pose: FIRST_REAR_POSE + Math.floor(way * REAR_POSES),
      swell: Math.sin(MathUtils.smoothstep(way, 0, 1) * Math.PI) * REARING_SWELL,
    };
  }
  const cycle = (secondsSinceReared - RUNNER_REAR_SECONDS) * RUN_CYCLES_PER_SECOND;
  return { pose: FIRST_RUN_POSE + (Math.floor(cycle * RUN_POSES) % RUN_POSES), swell: 0 };
}
