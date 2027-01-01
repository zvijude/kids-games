import {
  AnimationMixer,
  Color,
  CustomBlending,
  DirectionalLight,
  DynamicDrawUsage,
  FrontSide,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  ZeroFactor,
  type AnimationClip,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { SUN_DIRECTION } from './bridge-layout';
import { FROST_COLORS } from './frost';

/**
 * A crowd is drawn as pictures of one real 3D character, taken once at load from the angles at which the fixed camera
 * sees the bridge. Hundreds of animated characters then cost one draw of flat quads.
 *
 * The picture sheet has a column for each pose of the animations, and a row for each pair of a viewing height and a
 * heading. The last rows are the character as the sun sees it: they cast its shadow.
 */
export type CharacterSheet = {
  texture: Texture;
  poseCount: number;
  elevations: readonly number[];
  headings: readonly number[];
  /** Side of the square that one picture covers, in units of the bridge. */
  pictureSize: number;
  /** The middle of the picture, from the feet: above them, and toward the camera. */
  middle: { y: number; z: number };
};

export type CharacterPhotoSession = {
  figure: Object3D;
  /** One column of the sheet for each: the clip, where in it, from 0 to 1, and how far the body leans to its front. */
  poses: readonly { clip: AnimationClip; position: number; lean: number }[];
  /** Angles above the horizon from which the camera looks at the character, in radians. */
  elevations: readonly number[];
  /** Turns of the character around itself, in radians; 0 faces the camera. */
  headings: readonly number[];
  pictureSize: number;
  middle: { y: number; z: number };
  /** Side of one picture in the sheet, in pixels. */
  picturePixels: number;
};

export function photographCharacter(renderer: WebGLRenderer, session: CharacterPhotoSession): CharacterSheet {
  const { figure, poses, elevations, headings, pictureSize, picturePixels } = session;
  const rowCount = (elevations.length + 1) * headings.length;
  // Each picture is taken into a small smoothed target and copied from there: a smoothed target of the size of the
  // whole sheet would be resolved again after each of the hundreds of pictures, which takes a phone seconds.
  const picture = new WebGLRenderTarget(picturePixels, picturePixels, {
    samples: 4,
    // Eight bits of linear light show bands in the dark parts.
    colorSpace: SRGBColorSpace,
  });
  const sheet = new WebGLRenderTarget(poses.length * picturePixels, rowCount * picturePixels, {
    depthBuffer: false,
    generateMipmaps: false,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    colorSpace: SRGBColorSpace,
  });
  renderer.initRenderTarget(sheet);
  const picturePlace = new Vector2();
  let remainingPictures = poses.length * rowCount;

  const studio = new Scene();
  studio.add(new HemisphereLight('#ffffff', '#5a4a52', 1.9));
  const sun = new DirectionalLight('#fff6e8', 3.4);
  sun.position.set(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).multiplyScalar(10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.normalBias = 0.03;
  const reach = pictureSize * 0.7;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 20 });
  studio.add(sun, figure);

  const half = pictureSize / 2;
  const camera = new OrthographicCamera(-half, half, half, -half, 0.1, 40);
  const middle = new Vector3(0, session.middle.y, session.middle.z);
  const viewDirections = elevations.map((elevation) => new Vector3(0, Math.sin(elevation), Math.cos(elevation)));
  viewDirections.push(new Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).normalize());

  renderer.setClearColor('#000000', 0);
  const mixer = new AnimationMixer(figure);
  const restTurn = figure.rotation.clone();
  for (const [column, pose] of poses.entries()) {
    mixer.stopAllAction();
    mixer.clipAction(pose.clip).play();
    // A hair before the end: the end of a looping clip is its beginning.
    mixer.setTime(pose.clip.duration * Math.min(pose.position, 0.999));
    figure.rotation.x = restTurn.x + pose.lean;
    for (const [directionIndex, direction] of viewDirections.entries()) {
      camera.position.copy(direction).multiplyScalar(20).add(middle);
      camera.lookAt(middle);
      for (const [headingIndex, heading] of headings.entries()) {
        figure.rotation.y = restTurn.y + heading;
        const row = directionIndex * headings.length + headingIndex;
        renderer.setRenderTarget(picture);
        renderer.render(studio, camera);
        remainingPictures -= 1;
        // The copy makes the smaller versions of the sheet only when this is set, and once is enough.
        sheet.texture.generateMipmaps = remainingPictures === 0;
        renderer.copyTextureToTexture(
          picture.texture,
          sheet.texture,
          null,
          picturePlace.set(column * picturePixels, row * picturePixels),
        );
      }
    }
  }
  renderer.setRenderTarget(null);
  figure.rotation.copy(restTurn);
  mixer.stopAllAction();
  studio.remove(figure);
  sun.dispose();
  picture.dispose();
  return {
    texture: sheet.texture,
    poseCount: poses.length,
    elevations,
    headings,
    pictureSize,
    middle: session.middle,
  };
}

/** The quads of one crowd. Call `begin`, then `add` for each character, then `end`, in every frame. */
export class CharacterCrowd {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly places: InstancedBufferAttribute;
  private readonly looks: InstancedBufferAttribute;
  private count = 0;

  /** `footShade` darkens the characters toward the ground, where a dense crowd takes the light from itself. */
  constructor(sheet: CharacterSheet, capacity: number, footShade: number) {
    const geometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    geometry.setIndex(quad.getIndex());
    geometry.setAttribute('position', quad.getAttribute('position'));
    this.places = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage);
    this.looks = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage);
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('look', this.looks);

    const elevationCount = sheet.elevations.length;
    const uniforms = {
      sheet: { value: sheet.texture },
      sunDirection: { value: new Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).normalize() },
      elevations: { value: [...sheet.elevations] },
      footShade: { value: footShade },
      frostDark: { value: new Color(FROST_COLORS.dark) },
      frostLight: { value: new Color(FROST_COLORS.light) },
    };
    const defines = {
      ELEVATION_COUNT: elevationCount,
      HEADING_COUNT: sheet.headings.length.toFixed(1),
      POSE_COUNT: sheet.poseCount.toFixed(1),
      ROW_COUNT: ((elevationCount + 1) * sheet.headings.length).toFixed(1),
      PICTURE_SIZE: sheet.pictureSize.toFixed(4),
      MIDDLE: `vec3(0.0, ${sheet.middle.y.toFixed(4)}, ${sheet.middle.z.toFixed(4)})`,
    };
    const material = new ShaderMaterial({
      uniforms,
      defines,
      vertexShader: CROWD_VERTEX_SHADER,
      fragmentShader: CROWD_FRAGMENT_SHADER,
      alphaToCoverage: true,
      // The coverage must not reach the canvas as transparency, or the page shows through the edges.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: ZeroFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneFactor,
      // The shadow pass draws the back of things by default, and these quads turn their front to the sun.
      shadowSide: FrontSide,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new ShaderMaterial({
      uniforms,
      defines: { ...defines, AS_SHADOW: '' },
      vertexShader: CROWD_VERTEX_SHADER,
      fragmentShader: CROWD_FRAGMENT_SHADER,
    });
  }

  begin(): void {
    this.count = 0;
  }

  /**
   * `brightness` multiplies the colours of the picture, and `frost` turns them to ice, from 0 to 1. A negative `scale`
   * turns the character to its mirror image.
   */
  add(
    x: number,
    y: number,
    z: number,
    scale: number,
    pose: number,
    heading: number,
    brightness: number,
    frost: number,
  ): void {
    const index = this.count++;
    this.places.setXYZW(index, x, y, z, scale);
    this.looks.setXYZW(index, pose, heading, brightness, frost);
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    for (const attribute of [this.places, this.looks]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * 4);
      attribute.needsUpdate = true;
    }
  }
}

const CROWD_VERTEX_SHADER = /* glsl */ `
  attribute vec4 place;
  attribute vec4 look;
  uniform vec3 sunDirection;
  uniform float elevations[ELEVATION_COUNT];
  varying vec2 vSheetUv;
  varying float vBrightness;
  varying float vFrost;
  varying float vHeight;

  void main() {
    float size = abs(place.w);
    vec3 middle = place.xyz + MIDDLE * size;
    #ifdef AS_SHADOW
      vec3 towardViewer = sunDirection;
      float directionRow = float(ELEVATION_COUNT);
    #else
      vec3 towardViewer = normalize(cameraPosition - middle);
      float elevation = asin(towardViewer.y);
      float directionRow = 0.0;
      for (int i = 1; i < ELEVATION_COUNT; i++) {
        if (abs(elevations[i] - elevation) < abs(elevations[int(directionRow)] - elevation)) directionRow = float(i);
      }
    #endif
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), towardViewer));
    vec3 up = cross(towardViewer, right);
    vec3 corner = middle + (right * position.x + up * position.y) * PICTURE_SIZE * size;
    gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
    #ifndef AS_SHADOW
      // The picture stands on a plane through the middle of the body. Its depth is taken a little nearer, or the feet
      // of the characters would sink into the road.
      vec4 nearer = projectionMatrix * viewMatrix * vec4(corner + towardViewer * 0.55 * size, 1.0);
      gl_Position.z = nearer.z / nearer.w * gl_Position.w;
    #endif
    float mirror = place.w < 0.0 ? -1.0 : 1.0;
    vec2 cell = vec2(look.x, directionRow * HEADING_COUNT + look.y);
    vSheetUv = (cell + vec2(position.x * mirror + 0.5, position.y + 0.5)) / vec2(POSE_COUNT, ROW_COUNT);
    vBrightness = look.z;
    vFrost = look.w;
    vHeight = position.y + 0.5;
  }
`;

const CROWD_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D sheet;
  uniform float footShade;
  uniform vec3 frostDark;
  uniform vec3 frostLight;
  varying vec2 vSheetUv;
  varying float vBrightness;
  varying float vFrost;
  varying float vHeight;

  void main() {
    #ifdef AS_SHADOW
      if (texture2D(sheet, vSheetUv).a < 0.5) discard;
      gl_FragColor = vec4(1.0);
    #else
      // Sharper than the size on screen asks for: the multisampled edges take care of the flicker.
      vec4 picture = texture2D(sheet, vSheetUv, -0.6);
      float coverage = clamp((picture.a - 0.5) / max(fwidth(picture.a), 0.0001) + 0.5, 0.0, 1.0);
      if (coverage < 0.05) discard;
      vec3 color = picture.rgb / max(picture.a, 0.01) * vBrightness;
      // By its strongest channel: the red of the horde is dark in all the others.
      float light = max(color.r, max(color.g, color.b));
      color = mix(color, mix(frostDark, frostLight, smoothstep(0.1, 1.0, light)), vFrost);
      color *= mix(1.0 - footShade, 1.0, smoothstep(0.12, 0.62, vHeight));
      gl_FragColor = vec4(color, coverage);
      #include <colorspace_fragment>
    #endif
  }
`;
