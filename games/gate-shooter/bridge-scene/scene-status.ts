const REFRESH_SECONDS = 0.5;

/** The small line at the top: how smoothly the scene runs on this phone. */
export type SceneStatus = {
  showLoading(): void;
  showFailure(): void;
  /** Call once a frame with the time since the frame before it. */
  countFrame(frameSeconds: number, zombieCount: number, drawCalls: number): void;
  showFrozen(zombieCount: number, drawCalls: number): void;
};

/** Also writes its numbers on the html element, where tools/take-scene-screenshots.mjs reads them. */
export function createSceneStatus(hudElement: HTMLElement): SceneStatus {
  const line = document.createElement('div');
  // Its own style and not a class in style.css: that file belongs to the game that the scene will replace.
  line.style.cssText =
    'padding:3px 12px;border-radius:999px;background:rgb(8 30 34 / 55%);font-size:13px;font-weight:600;' +
    'line-height:1.5;font-variant-numeric:tabular-nums';
  hudElement.replaceChildren(line);
  const { dataset } = document.documentElement;
  let frames = 0;
  let seconds = 0;

  return {
    showLoading() {
      line.textContent = 'טוען את הגשר…';
    },
    showFailure() {
      line.textContent = 'הגשר לא נטען. צריך לפתוח את הדף מחדש';
    },
    countFrame(frameSeconds, zombieCount, drawCalls) {
      frames += 1;
      seconds += frameSeconds;
      dataset.sceneState = 'ready';
      if (seconds < REFRESH_SECONDS) return;
      const framesPerSecond = Math.round(frames / seconds);
      line.textContent = `${framesPerSecond} תמונות בשנייה · ${zombieCount} זומבים`;
      dataset.framesPerSecond = String(framesPerSecond);
      dataset.drawCalls = String(drawCalls);
      frames = 0;
      seconds = 0;
    },
    showFrozen(zombieCount, drawCalls) {
      line.textContent = `תמונה קפואה · ${zombieCount} זומבים`;
      dataset.drawCalls = String(drawCalls);
      dataset.sceneState = 'ready';
    },
  };
}
