import { Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Texture } from 'three';
import { SUN_DIRECTION, WATER_Y } from './bridge-layout';

export type WaterSurface = { mesh: Mesh; update(seconds: number): void };

export function createWaterSurface(noise: Texture): WaterSurface {
  const uniforms = {
    noise: { value: noise },
    seconds: { value: 0 },
    sunDirection: { value: new Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).normalize() },
  };
  const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER });
  const mesh = new Mesh(new PlaneGeometry(260, 260).rotateX(-Math.PI / 2).translate(0, WATER_Y, -80), material);
  mesh.frustumCulled = false;
  // Last of all that is solid, after the bridge: its waves are costly, and the bridge hides most of them.
  mesh.renderOrder = 2;
  return {
    mesh,
    update(seconds) {
      uniforms.seconds.value = seconds;
    },
  };
}

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vPlace;
  void main() {
    vPlace = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D noise;
  uniform float seconds;
  uniform vec3 sunDirection;
  varying vec3 vPlace;

  // The slope of the small waves: two layers of the noise that slide over each other.
  vec2 waveSlope(vec2 place) {
    vec2 first = texture2D(noise, place * 0.085 + vec2(seconds * 0.012, seconds * 0.020)).rg;
    vec2 second = texture2D(noise, place.yx * 0.19 + vec2(-seconds * 0.022, seconds * 0.015)).ba;
    return first + second - 1.0;
  }

  void main() {
    vec2 place = vPlace.xz * vec2(1.0, 1.35);
    vec2 slope = waveSlope(place);
    vec3 normal = normalize(vec3(slope.x * 0.55, 1.0, slope.y * 0.55));
    vec3 towardCamera = normalize(cameraPosition - vPlace);

    float swell = texture2D(noise, place * 0.012 + vec2(0.0, seconds * 0.004)).r;
    vec3 deep = vec3(0.000, 0.050, 0.050);
    vec3 shallow = vec3(0.003, 0.098, 0.094);
    vec3 color = mix(deep, shallow, smoothstep(0.1, 0.9, swell * 0.4 + (slope.x + slope.y) * 0.55 + 0.32));

    // The far water mirrors more of the sky.
    float mirrored = pow(1.0 - max(dot(normal, towardCamera), 0.0), 4.0);
    color = mix(color, vec3(0.06, 0.25, 0.31), mirrored * 0.7);
    float glint = pow(max(dot(normal, normalize(towardCamera + sunDirection)), 0.0), 220.0);
    color += vec3(0.55, 0.80, 0.78) * glint * 0.35;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
