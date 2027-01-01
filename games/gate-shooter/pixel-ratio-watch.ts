/** How many pixels are drawn along one CSS pixel. A phone that cannot hold the rate goes from one to the next. */
const PIXEL_RATIOS = [2, 1.5, 1.25] as const;

const WINDOW_SECONDS = 2;
/** Between the 16.7 ms of 60 frames a second and the 22 ms of a 90 Hz screen that shows every second one. */
const SLOW_FRAME_SECONDS = 0.02;
/** One long frame counts as no more than this, so that a single hitch does not blur the picture for good. */
const LONGEST_COUNTED_FRAME_SECONDS = 0.05;
/** The page was hidden or stood still. */
const PAUSE_SECONDS = 0.5;
/** After the opening, a pause or a change of the ratio the first frames are long for reasons of their own. */
const SETTLING_SECONDS = 1;

export type PixelRatioWatch = {
  pixelRatio: number;
  settlingSecondsLeft: number;
  /** Of the window that is measured now. */
  windowSeconds: number;
  countedSeconds: number;
  frames: number;
};

export function createPixelRatioWatch(devicePixelRatio: number): PixelRatioWatch {
  return {
    pixelRatio: Math.min(PIXEL_RATIOS[0], devicePixelRatio),
    settlingSecondsLeft: SETTLING_SECONDS,
    windowSeconds: 0,
    countedSeconds: 0,
    frames: 0,
  };
}

/**
 * Call it for every frame with the time since the one before. Returns true when the ratio went down. It never goes up
 * again: a phone that became fast only because of the lower ratio would go back and forth.
 */
export function watchFrameTime(watch: PixelRatioWatch, frameSeconds: number): boolean {
  if (frameSeconds > PAUSE_SECONDS) {
    settle(watch);
    return false;
  }
  if (watch.settlingSecondsLeft > 0) {
    watch.settlingSecondsLeft -= frameSeconds;
    return false;
  }
  watch.windowSeconds += frameSeconds;
  watch.countedSeconds += Math.min(LONGEST_COUNTED_FRAME_SECONDS, frameSeconds);
  watch.frames += 1;
  if (watch.windowSeconds < WINDOW_SECONDS) return false;

  const isSlow = watch.countedSeconds / watch.frames > SLOW_FRAME_SECONDS;
  const lowerRatio = PIXEL_RATIOS.find((ratio) => ratio < watch.pixelRatio);
  if (!isSlow || lowerRatio === undefined) {
    startWindow(watch);
    return false;
  }
  watch.pixelRatio = lowerRatio;
  settle(watch);
  return true;
}

function settle(watch: PixelRatioWatch): void {
  watch.settlingSecondsLeft = SETTLING_SECONDS;
  startWindow(watch);
}

function startWindow(watch: PixelRatioWatch): void {
  watch.windowSeconds = 0;
  watch.countedSeconds = 0;
  watch.frames = 0;
}
