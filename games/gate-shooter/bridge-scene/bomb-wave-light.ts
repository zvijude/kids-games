import { CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from 'three';
import { BRIDGE_NEAR_Z, HIDDEN_FAR_Z, LEFT_LANE, RIGHT_LANE, SOLDIER_Z } from './bridge-layout';
import type { BridgeWorldView } from './bridge-world-view';

/** Over the marks of the bosses and the ice. Whoever stands on the road stands before it, so it hides no one. */
const LIGHT_Y = 0.06;
const LIGHT_RENDER_ORDER = 1.6;

export type BombWaveLight = { mesh: Mesh; update(view: BridgeWorldView): void };

/** The burning ring on the road that runs from the soldier. The flames that stand on it are in fire-effects.ts. */
export function createBombWaveLight(noise: Texture): BombWaveLight {
  const uniforms = { noise: { value: noise }, middle: { value: new Vector2() }, radius: { value: 0 } };
  const mesh = new Mesh(
    new PlaneGeometry(RIGHT_LANE.maxX - LEFT_LANE.minX, BRIDGE_NEAR_Z - HIDDEN_FAR_Z).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  mesh.position.set((RIGHT_LANE.maxX + LEFT_LANE.minX) / 2, LIGHT_Y, (BRIDGE_NEAR_Z + HIDDEN_FAR_Z) / 2);
  mesh.renderOrder = LIGHT_RENDER_ORDER;
  return {
    mesh,
    update({ bombWave }) {
      mesh.visible = bombWave.isActive;
      uniforms.middle.value.set(bombWave.x, SOLDIER_Z);
      uniforms.radius.value = SOLDIER_Z - bombWave.frontZ;
    },
  };
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vOnRoad;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vOnRoad = place.xz;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D noise;
  uniform vec2 middle;
  uniform float radius;
  varying vec2 vOnRoad;
  void main() {
    vec4 cloud = texture2D(noise, vOnRoad * 0.09);
    // Ragged on its outer side, and a long glow on the road that it has passed.
    float behind = radius - distance(vOnRoad, middle) + (cloud.r - 0.5) * 2.4;
    if (behind < -1.2) discard;
    float rim = smoothstep(-1.2, 0.0, behind);
    float core = rim * (1.0 - smoothstep(0.6, 2.6, behind));
    float tail = rim * exp(-max(0.0, behind) / 7.0) * (0.55 + 0.45 * cloud.g);
    vec3 color = mix(vec3(1.0, 0.40, 0.05), vec3(1.0, 0.93, 0.55), core);
    float cover = max(core, tail * 0.75);
    // Behind the soldier there is no one to fall, and there the ring only fades.
    cover *= 1.0 - smoothstep(-1.0, 5.0, vOnRoad.y - middle.y);
    gl_FragColor = vec4(color * cover, cover * 0.85);
  }
`;
