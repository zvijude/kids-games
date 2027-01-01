import { Color, Group, type MeshLambertMaterial } from 'three';
import { createBossBody, paintBossSkins, type BossBody } from './boss-body';
import { BOSS_LOOK_BY_KIND } from './boss-look-by-kind';
import { bossPartMaterial } from './boss-parts';
import { SOLDIER_Z } from './bridge-layout';
import type { BossView, BridgeWorldView } from './bridge-world-view';
import { poseBrute } from './brute-figure';
import { createChargerGeometries, createChargerParts, poseCharger, type ChargerParts } from './charger-figure';
import { frostAt, trembleAside } from './frost';
import type { AnimatedModel } from './scene-models';
import { createThrowerGeometries, createThrowerParts, poseThrower, type ThrowerParts } from './thrower-figure';

const HIT_LIGHT_SECONDS = 0.12;
/** Under frost the own colours of a boss are dimmed by the first, and the second is added as light. */
const FROZEN = { dimmed: new Color('#6fa8d8'), light: new Color('#2a70b0') };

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
    update({ bosses, freeze }) {
      // One material for the horns, plates and stones of all of them, so the frost comes to all at once.
      bossPartMaterial.emissive.setScalar(0);
      freezeMaterial(bossPartMaterial, frostAt(freeze, SOLDIER_Z));
      for (let index = 0; index < figures.length; index++) {
        const figure = figures[index]!;
        const boss = bosses[index]!;
        figure.body.root.visible = boss.isPresent;
        if (!boss.isPresent) continue;
        poseBoss(figure, boss);
        figure.body.root.position.x += trembleAside(freeze, index * 0.4);
        freezeMaterial(figure.body.materials[boss.kind], frostAt(freeze, boss.z));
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

const frozenLight = new Color();

/** Comes after the light of a hit was written to `emissive`, and adds to it. */
function freezeMaterial(material: MeshLambertMaterial, frost: number): void {
  material.color.setScalar(1).lerp(FROZEN.dimmed, frost);
  material.emissive.add(frozenLight.copy(FROZEN.light).multiplyScalar(frost));
}
