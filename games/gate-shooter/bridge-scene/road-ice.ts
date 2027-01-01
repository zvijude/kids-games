import { DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, type Texture } from 'three';
import { createSeededRandom } from '../seeded-random';
import { BRIDGE_NEAR_Z, HIDDEN_FAR_Z, LEFT_LANE, SOLDIER_Z } from './bridge-layout';
import type { BridgeWorldView } from './bridge-world-view';
import { iceBreakingShare, iceReach } from './frost';

/** Under the marks of the bosses, which stay on the road while it is frozen. */
const ICE_Y = 0.02;
const ICE_RENDER_ORDER = 0.5;
const LANE_WIDTH = LEFT_LANE.maxX - LEFT_LANE.minX;
/** One picture of the floes covers a square of this side. */
const FLOE_PICTURE_SIZE = LANE_WIDTH;

export type RoadIce = { mesh: Mesh; update(view: BridgeWorldView): void };

/** The ice over the fight lane. The gate lane has none, since the gates go on. */
export function createRoadIce(noise: Texture): RoadIce {
  const uniforms = {
    noise: { value: noise },
    floes: { value: createFloeTexture() },
    reach: { value: 0 },
    breaking: { value: 0 },
  };
  const length = BRIDGE_NEAR_Z - HIDDEN_FAR_Z;
  const mesh = new Mesh(
    new PlaneGeometry(LANE_WIDTH, length).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms,
      defines: {
        HALF_LANE: (LANE_WIDTH / 2).toFixed(3),
        FLOE_PICTURE_SIZE: FLOE_PICTURE_SIZE.toFixed(3),
        SOLDIER_Z: SOLDIER_Z.toFixed(3),
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.position.set((LEFT_LANE.minX + LEFT_LANE.maxX) / 2, ICE_Y, (BRIDGE_NEAR_Z + HIDDEN_FAR_Z) / 2);
  mesh.renderOrder = ICE_RENDER_ORDER;
  return {
    mesh,
    update({ freeze }) {
      mesh.visible = freeze.secondsLeft > 0;
      uniforms.reach.value = iceReach(freeze);
      uniforms.breaking.value = iceBreakingShare(freeze);
    },
  };
}

const TEXTURE_SIDE = 256;
const FLOES = 22;

/**
 * The floes that the ice breaks into, as a picture that repeats without a seam: how far each point is from the crack
 * between two floes, and a number from 0 to 1 of each floe, by which it goes earlier or later than the others.
 */
function createFloeTexture(): DataTexture {
  const random = createSeededRandom(77);
  const middles = Array.from({ length: FLOES }, () => ({ x: random(), y: random(), turn: random() }));
  const data = new Uint8Array(TEXTURE_SIDE * TEXTURE_SIDE * 4);
  const acrossSeam = (distance: number): number => distance - Math.round(distance);
  for (let pixel = 0; pixel < TEXTURE_SIDE * TEXTURE_SIDE; pixel++) {
    const x = (pixel % TEXTURE_SIDE) / TEXTURE_SIDE;
    const y = Math.floor(pixel / TEXTURE_SIDE) / TEXTURE_SIDE;
    let nearest = Infinity;
    let second = Infinity;
    let turn = 0;
    for (const middle of middles) {
      const distance = Math.hypot(acrossSeam(x - middle.x), acrossSeam(y - middle.y));
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        turn = middle.turn;
      } else if (distance < second) {
        second = distance;
      }
    }
    data[pixel * 4] = Math.min(1, (second - nearest) * 8) * 255;
    data[pixel * 4 + 1] = turn * 255;
    data[pixel * 4 + 3] = 255;
  }
  const texture = new DataTexture(data, TEXTURE_SIDE, TEXTURE_SIDE, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vOnRoad;
  varying float vFromMiddle;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vOnRoad = place.xz;
    vFromMiddle = position.x;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D noise;
  uniform sampler2D floes;
  uniform float reach;
  uniform float breaking;
  varying vec2 vOnRoad;
  varying float vFromMiddle;
  void main() {
    vec4 cloud = texture2D(noise, vOnRoad * 0.045);
    vec2 floe = texture2D(floes, vOnRoad / FLOE_PICTURE_SIZE).rg;
    float front = reach - abs(vOnRoad.y - SOLDIER_Z) + (cloud.r - 0.5) * 5.0;
    if (front < 0.0) discard;

    vec3 color = mix(vec3(0.42, 0.76, 0.95), vec3(0.74, 0.93, 1.0), smoothstep(0.3, 0.75, cloud.g));
    float cover = 0.72;
    // Long pale streaks of light, as on a frozen pond.
    float streak = smoothstep(0.62, 0.8, texture2D(noise, vec2(vOnRoad.x + vOnRoad.y * 0.5, vOnRoad.y * 0.08) * 0.11).b);
    color = mix(color, vec3(0.97, 1.0, 1.0), streak * 0.6);
    // Snow along both rails.
    float snow = smoothstep(1.5, 0.3, HALF_LANE - abs(vFromMiddle) + (cloud.b - 0.5) * 2.2);
    color = mix(color, vec3(1.0), snow * 0.9);
    cover = mix(cover, 0.95, snow);
    // The line of the ice that runs up the road.
    float edge = 1.0 - smoothstep(0.0, 3.0, front);
    color = mix(color, vec3(1.0), edge);

    // Thin white cracks; in the last second they open and turn dark, and one floe after another is gone.
    float crack = 1.0 - smoothstep(0.05, 0.12, floe.r);
    color = mix(color, vec3(1.0), crack * 0.75);
    float opened = 0.1 + breaking * 0.4;
    float gap = (1.0 - smoothstep(opened * 0.7, opened, floe.r)) * step(0.001, breaking);
    color = mix(color, vec3(0.05, 0.22, 0.42), gap);
    cover = mix(cover, 0.8, max(crack, gap));
    cover *= 1.0 - smoothstep(floe.g * 0.85, floe.g * 0.85 + 0.15, breaking);
    gl_FragColor = vec4(color, cover);
  }
`;
