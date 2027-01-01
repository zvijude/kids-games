import { describe, expect, it } from 'vitest';
import { createPixelRatioWatch, watchFrameTime, type PixelRatioWatch } from './pixel-ratio-watch';

/** Repeats the frame times, in milliseconds, for so many seconds. */
function play(watch: PixelRatioWatch, seconds: number, ...frameMilliseconds: number[]): void {
  let played = 0;
  for (let frame = 0; played < seconds; frame++) {
    const frameSeconds = frameMilliseconds[frame % frameMilliseconds.length]! / 1000;
    watchFrameTime(watch, frameSeconds);
    played += frameSeconds;
  }
}

describe('watchFrameTime', () => {
  it('starts at the ratio of the screen, and at 2 on a sharper one', () => {
    expect(createPixelRatioWatch(3).pixelRatio).toBe(2);
    expect(createPixelRatioWatch(1).pixelRatio).toBe(1);
  });

  it.each([
    ['120 Hz', [8.33]],
    ['a 120 Hz screen that holds only 60', [16.7]],
    ['60 Hz that misses one frame of ten', [16.7, 16.7, 16.7, 16.7, 16.7, 16.7, 16.7, 16.7, 16.7, 33.3]],
  ])('stays sharp at %s', (_, frames) => {
    const watch = createPixelRatioWatch(3);
    play(watch, 60, ...frames);
    expect(watch.pixelRatio).toBe(2);
  });

  it.each([
    ['30 frames a second', [33.3]],
    ['a 90 Hz screen that holds only 45', [22.2]],
    ['a 60 Hz screen that misses every third frame', [16.7, 33.3]],
    ['a very slow phone', [150]],
  ])('goes down step by step at %s', (_, frames) => {
    const watch = createPixelRatioWatch(3);
    const ratios = new Set<number>();
    for (let second = 0; second < 20; second++) {
      play(watch, 1, ...frames);
      ratios.add(watch.pixelRatio);
    }
    expect([...ratios]).toEqual([2, 1.5, 1.25]);
  });

  it('needs about two slow seconds', () => {
    const watch = createPixelRatioWatch(2);
    play(watch, 3, 16.7);
    play(watch, 1, 30);
    expect(watch.pixelRatio).toBe(2);
    play(watch, 3, 30);
    expect(watch.pixelRatio).toBe(1.5);
  });

  it('never goes up again', () => {
    const watch = createPixelRatioWatch(2);
    play(watch, 4, 30);
    expect(watch.pixelRatio).toBe(1.5);
    play(watch, 60, 8.33);
    expect(watch.pixelRatio).toBe(1.5);
  });

  it('never raises a screen whose own ratio is lower', () => {
    const watch = createPixelRatioWatch(1);
    play(watch, 20, 40);
    expect(watch.pixelRatio).toBe(1);
  });

  it('does not count the first frames, a hidden page and the frames after it, or a few hitches', () => {
    const watch = createPixelRatioWatch(2);
    watchFrameTime(watch, 0.4);
    play(watch, 0.5, 45);
    play(watch, 5, 16.7);
    for (let pause = 0; pause < 20; pause++) {
      watchFrameTime(watch, 30);
      play(watch, 0.9, 40);
      play(watch, 1.5, 16.7);
      watchFrameTime(watch, 0.2);
      watchFrameTime(watch, 0.2);
    }
    expect(watch.pixelRatio).toBe(2);
  });
});
