import { CanvasTexture, SRGBColorSpace, type Object3D, type Texture } from 'three';
import { clone as cloneWithSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { forEachMesh, standardMaterialOf, type AnimatedModel } from './scene-models';

export type ZombieSkinColors = {
  /** Red, green and blue from 0 to 255. */
  skin: readonly [number, number, number];
  trousers: readonly [number, number, number];
};

/** A zombie to take the pictures of a crowd from. A copy, because the giant bosses are made of the same model. */
export function createPaintedZombie(model: AnimatedModel, colors: ZombieSkinColors): Object3D {
  const figure = cloneWithSkeleton(model.figure);
  forEachMesh(figure, (mesh) => {
    const material = standardMaterialOf(mesh).clone();
    mesh.material = material;
    material.map = paintZombieSkin(material.map, colors);
    material.metalness = 0;
    material.roughness = 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  return figure;
}

/** The model is a green zombie in blue trousers. This repaints both, and keeps the drawn light and dark of each. */
export function paintZombieSkin(original: Texture | null, colors: ZombieSkinColors): CanvasTexture {
  if (original === null) throw new Error('The zombie model has no texture');
  const image = original.image as ImageBitmap;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('The browser gave no 2d canvas');
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  for (let offset = 0; offset < data.length; offset += 4) {
    const red = data[offset]!;
    const green = data[offset + 1]!;
    const blue = data[offset + 2]!;
    const isSkin = green > red * 1.12 && green > blue * 1.12;
    const isTrousers = !isSkin && blue > red * 1.12;
    if (!isSkin && !isTrousers) continue;
    const target = isSkin ? colors.skin : colors.trousers;
    // The model's own green and blue are about this bright; lighter and darker spots stay lighter and darker.
    const shade = Math.max(green, blue) / (isSkin ? 175 : 115);
    for (let channel = 0; channel < 3; channel++) data[offset + channel] = target[channel]! * shade;
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = original.flipY;
  texture.wrapS = original.wrapS;
  texture.wrapT = original.wrapT;
  return texture;
}
