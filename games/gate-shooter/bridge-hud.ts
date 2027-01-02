import type { BridgeHudState } from './bridge-hud-state';

export type BridgeHud = { show(state: BridgeHudState): void };

/** Puts the hud in place of the loading line that index.html holds. */
export function createBridgeHud(
  hudElement: HTMLElement,
  actions: { restart(): void; openNextStage(): void },
): BridgeHud {
  const stageLabel = createDiv('hud-label outlined-lettering');
  const powerLabel = createDiv('hud-label outlined-lettering');
  const restartButton = createButton('icon-button restart-icon', '', actions.restart);
  restartButton.setAttribute('aria-label', 'להתחיל את השלב מחדש');
  // One above the other at the edge: between the edges the far road is seen, with the health of a boss that arrives.
  const labels = createDiv('hud-labels');
  labels.append(stageLabel, powerLabel);
  const topBar = createDiv('top-bar');
  topBar.append(labels, restartButton);

  const lossLine = createDiv('loss-line');
  const winTitle = createDiv('win-title outlined-lettering');
  winTitle.textContent = 'ניצחון!';
  const winCard = createDiv('win-card');
  winCard.append(winTitle, createButton('go-on-button', 'לשלב הבא', actions.openNextStage));
  const dragHint = createDiv('drag-hint outlined-lettering');
  dragHint.textContent = 'גררו ימינה ושמאלה';
  hudElement.replaceChildren(topBar, lossLine, winCard, dragHint);

  let shown: BridgeHudState | null = null;
  return {
    show(state) {
      // Called once a frame, and touches the page only for what changed.
      if (state.stageNumber !== shown?.stageNumber) stageLabel.textContent = `שלב ${state.stageNumber}`;
      if (state.soldierPower !== shown?.soldierPower) powerLabel.textContent = `כוח ${state.soldierPower}`;
      if (state.isDragHintShown !== shown?.isDragHintShown) dragHint.hidden = !state.isDragHintShown;
      if (state.isWinCardShown !== shown?.isWinCardShown) winCard.hidden = !state.isWinCardShown;
      if (shown === null || state.lossLine !== shown.lossLine) {
        lossLine.hidden = state.lossLine === null;
        lossLine.textContent = state.lossLine;
      }
      shown = state;
    },
  };
}

export function showLoadFailure(hudElement: HTMLElement, reload: () => void): void {
  const failureLine = createDiv('loading-line outlined-lettering');
  failureLine.textContent = 'המשחק לא נטען';
  hudElement.replaceChildren(failureLine, createButton('go-on-button', 'לנסות שוב', reload));
}

function createDiv(className: string): HTMLDivElement {
  const divElement = document.createElement('div');
  divElement.className = className;
  return divElement;
}

function createButton(className: string, buttonText: string, press: () => void): HTMLButtonElement {
  const buttonElement = document.createElement('button');
  buttonElement.type = 'button';
  buttonElement.className = className;
  buttonElement.textContent = buttonText;
  buttonElement.addEventListener('click', press);
  return buttonElement;
}
