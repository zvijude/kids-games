import { isLevelUnlocked, levelIndexToOpen } from './level-flow';
import type { SavedProgress } from './saved-progress';

const MAX_STARS = 3;

/** Closing the list shows the level under it again; the caller has already returned that level to its start. */
export function showLevelListScreen(
  levelListElement: HTMLElement,
  savedProgress: SavedProgress,
  levelCount: number,
  openLevel: (levelIndex: number) => void,
): void {
  const levelListTitle = document.createElement('h1');
  levelListTitle.className = 'level-list-title';
  levelListTitle.textContent = 'שלבים';

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'round-button level-list-close-button';
  closeButton.textContent = '✕';
  closeButton.setAttribute('aria-label', 'חזרה למשחק');
  closeButton.addEventListener('click', () => {
    levelListElement.hidden = true;
  });

  const levelListHeader = document.createElement('div');
  levelListHeader.className = 'level-list-header';
  levelListHeader.append(levelListTitle, closeButton);

  const levelGrid = document.createElement('div');
  levelGrid.className = 'level-grid';
  for (let levelIndex = 0; levelIndex < levelCount; levelIndex += 1) {
    const levelTile = createLevelTile(savedProgress, levelIndex);
    levelTile.addEventListener('click', () => {
      levelListElement.hidden = true;
      openLevel(levelIndex);
    });
    levelGrid.append(levelTile);
  }

  levelListElement.replaceChildren(levelListHeader, levelGrid);
  levelListElement.hidden = false;
  levelGrid.children[levelIndexToOpen(savedProgress, levelCount)]?.scrollIntoView({ block: 'center' });
}

function createLevelTile(savedProgress: SavedProgress, levelIndex: number): HTMLButtonElement {
  const levelNumber = document.createElement('div');
  levelNumber.className = 'level-tile-number';
  levelNumber.textContent = String(levelIndex + 1);

  const levelTile = document.createElement('button');
  levelTile.type = 'button';
  levelTile.className = 'level-tile';
  if (isLevelUnlocked(savedProgress, levelIndex)) {
    levelTile.append(levelNumber, createStarsRow(savedProgress.starsByLevelIndex[levelIndex] ?? 0));
  } else {
    levelTile.disabled = true;
    const levelLock = document.createElement('div');
    levelLock.className = 'level-tile-lock';
    levelLock.textContent = '🔒';
    levelTile.append(levelNumber, levelLock);
  }
  return levelTile;
}

export function createStarsRow(stars: number): HTMLElement {
  const starsRow = document.createElement('div');
  starsRow.className = 'stars-row';
  for (let starNumber = 1; starNumber <= MAX_STARS; starNumber += 1) {
    const isEarned = starNumber <= stars;
    const star = document.createElement('div');
    star.className = isEarned ? 'star-earned' : 'star-missing';
    star.textContent = '★';
    starsRow.append(star);
  }
  return starsRow;
}
