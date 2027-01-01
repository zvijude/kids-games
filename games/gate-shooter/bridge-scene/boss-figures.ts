import { Group } from 'three';
import { createBossBody, paintBossSkins, type BossBody } from './boss-body';
import { BOSS_LOOK_BY_KIND } from './boss-look-by-kind';
import type { BossView, BridgeWorldView } from './bridge-world-view';
import { poseBrute } from './brute-figure';
import { createChargerGeometries, createChargerParts, poseCharger, type ChargerParts } from './charger-figure';
import type { AnimatedModel } from './scene-models';
import { createThrowerGeometries, createThrowerParts, poseThrower, type ThrowerParts } from './thrower-figure';

const HIT_LIGHT_SECONDS = 0.12;

export type BossFigures = { root: Group; update(view: BridgeWorldView): void };

/** A figure can become a boss of any kind, since the same slot of the view holds another kind in another stage. */
type BossFigure = { body: BossBody; chargerParts: ChargerParts; throwerParts: ThrowerParts };

export function createBossFigures(model: AnimatedModel, count: number): BossFigures {
  const skins = paintBossSkins(model);
  const chargerGeometries = createChargerGeometries();
  const throwerGeometries = createThrowerGeometries();
  const figures = Array.from({ length: count }, (): BossFigure => {
    const body = createBossBody(model, skins);
    const chargerParts = createChargerParts(chargerGeometries);
    const throwerParts = createThrowerParts(throwerGeometries);
    body.root.add(chargerParts.root, throwerParts.root);
    return { body, chargerParts, throwerParts };
  });
  const root = new Group();
  for (const { body } of figures) root.add(body.root);
  return {
    root,
    update({ bosses }) {
      for (let index = 0; index < figures.length; index++) {
        const figure = figures[index]!;
        const boss = bosses[index]!;
        figure.body.root.visible = boss.isPresent;
        if (boss.isPresent) poseBoss(figure, boss);
      }
    },
  };
}

function poseBoss({ body, chargerParts, throwerParts }: BossFigure, boss: BossView): void {
  const material = body.materials[boss.kind];
  for (const mesh of body.meshes) mesh.material = material;
  chargerParts.root.visible = boss.kind === 'charger';
  throwerParts.root.visible = boss.kind === 'thrower';
  body.root.position.set(boss.x, 0, boss.z);
  if (boss.kind === 'charger') poseCharger(body, chargerParts, boss);
  else if (boss.kind === 'thrower') poseThrower(body, throwerParts, boss);
  else poseBrute(body, boss);
  const flash = Math.max(0, 1 - boss.secondsSinceHit / HIT_LIGHT_SECONDS);
  material.emissive.setRGB(...BOSS_LOOK_BY_KIND[boss.kind].hitLight).multiplyScalar(flash);
}
