import {
  CatmullRomCurve3,
  CylinderGeometry,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintGeometry } from './scene-models';
import { createSteelPlateGeometry } from './steel-plate';

/** The cargos that are no weapon: each works by itself at the moment its container breaks. */
export type PowerUpCargo = 'freeze' | 'bomb' | 'barrier';

/** What stands on the roof of the container: an ice crystal, a round bomb with a burning fuse, and steel plates. */
export function createPowerUpCargoFigures(): Record<PowerUpCargo, Mesh> {
  return {
    freeze: createCargoFigure(createCrystalPieces(), '#0c2c48', true),
    bomb: createCargoFigure(createBombPieces(), '#0a0a10', false),
    barrier: createCargoFigure(createPlatePieces(), '#10161c', false),
  };
}

function createCargoFigure(pieces: BufferGeometry[], emissive: string, flatShading: boolean): Mesh {
  const mesh = new Mesh(mergeGeometries(pieces), new MeshLambertMaterial({ vertexColors: true, emissive, flatShading }));
  mesh.castShadow = true;
  return mesh;
}

/** A tall crystal with smaller ones that lean out of its foot. */
function createCrystalPieces(): BufferGeometry[] {
  const crystal = (color: string, radius: number, height: number, leanX: number, leanZ: number): BufferGeometry[] => {
    const sides = 6;
    const body = new CylinderGeometry(radius, radius * 0.72, height * 0.62, sides).translate(0, height * 0.31, 0);
    const tip = new CylinderGeometry(0, radius, height * 0.38, sides).translate(0, height * 0.81, 0);
    return [[body, color] as const, [tip, '#d2f3ff'] as const].map(([piece, pieceColor]) =>
      paintGeometry(
        piece.rotateY(0.3).rotateX(leanX).rotateZ(leanZ).translate(0, -0.75, 0).toNonIndexed(),
        pieceColor,
      ),
    );
  };
  return [
    ...crystal('#3aa5f5', 0.8, 3.4, 0.05, 0),
    ...crystal('#5bbcff', 0.55, 2.5, 0.1, 0.62),
    ...crystal('#5bbcff', 0.56, 2.6, 0.1, -0.58),
    ...crystal('#8ad4ff', 0.42, 1.8, 0.75, 0.22),
    ...crystal('#8ad4ff', 0.4, 1.7, 0.7, -0.35),
  ];
}

function createBombPieces(): BufferGeometry[] {
  const fuse = new CatmullRomCurve3([
    new Vector3(0.42, 1.25, 0),
    new Vector3(0.6, 1.62, 0.05),
    new Vector3(0.95, 1.7, 0.1),
    new Vector3(1.2, 1.95, 0.12),
  ]);
  return [
    paintGeometry(new SphereGeometry(1.15, 24, 16).translate(0, 0.3, 0).toNonIndexed(), '#262a3a'),
    // The shine on a round and polished thing.
    paintGeometry(new SphereGeometry(0.3, 12, 8).scale(1, 0.7, 0.4).rotateX(-0.7).translate(-0.45, 1, 0.78).toNonIndexed(), '#dfe6ff'),
    paintGeometry(new CylinderGeometry(0.34, 0.38, 0.4, 14).rotateZ(-0.35).translate(0.38, 1.35, 0).toNonIndexed(), '#8a93ab'),
    paintGeometry(new TubeGeometry(fuse, 10, 0.1, 6).toNonIndexed(), '#f0d9a8'),
    paintGeometry(new IcosahedronGeometry(0.34, 0).translate(1.25, 2.02, 0.12), '#ff7a1a'),
    paintGeometry(new IcosahedronGeometry(0.2, 0).translate(1.25, 2.1, 0.32), '#fff2a0'),
  ];
}

/** Three plates in a bow, as they will stand before the soldier. */
function createPlatePieces(): BufferGeometry[] {
  return [-1, 0, 1].map((side) =>
    createSteelPlateGeometry(1.4, 2.1)
      .rotateX(-0.12)
      .rotateY(side * 0.5)
      .translate(side * 1.25, -0.6, side === 0 ? 0.35 : 0),
  );
}
