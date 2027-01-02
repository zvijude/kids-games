import { BRIDGE_NEAR_Z, PANEL_SIZE, PANEL_X, SOLDIER_HALF_WIDTH, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import {
  HIGHEST_SOLDIER_POWER,
  LEFT_PANEL,
  PANEL_CAPACITY,
  PLUS_PANEL,
  RED_PANEL,
  RIGHT_PANEL,
  SHOOTABLE_PANEL,
  WHOLE_PANEL,
  type PanelKind,
  type PanelQueueView,
  type PanelSide,
} from '../bridge-scene/bridge-world-view';
import { PANEL_SPEED, type PanelRowContent } from './bridge-stage-plan';
import { LONG_AGO_SECONDS } from './empty-bridge-world-view';
import { STEP_SECONDS } from './game-step';

/** Right of this the soldier's body overlaps the panels. */
export const PANEL_TAKE_MIN_X = PANEL_X - PANEL_SIZE.width / 2 - SOLDIER_HALF_WIDTH;
/** A panel is taken while it goes through the soldier, so coming a moment late still takes it. */
const PANEL_TAKE_Z = { from: SOLDIER_Z - 0.6, to: SOLDIER_Z + 0.6 };
/** Of two halves he takes the one he stands in when their row passes his middle, and not the one he touches first. */
const HALF_TAKE_FROM_Z = SOLDIER_Z;

/** So many bullets add 1 to the number of a shootable panel. Bullets and not damage: it is as hard at every power. */
export const HITS_PER_PANEL_NUMBER = 12;
export const HIGHEST_SHOOTABLE_NUMBER = 4;

/** Nearer than this a hidden panel stays away for good: it would spring up right before him, too late to choose. */
const SHOWN_AGAIN_UNTIL_Z = SOLDIER_Z - 12;

/** What the rules know of each slot of `view.panels`, and the picture does not need. */
export type PanelSlots = {
  next: number;
  /** 1 while the slot holds a panel, also one that is hidden at the highest power and comes down the road unseen. */
  isOnRoad: Uint8Array;
  /** The same in both halves of a row, and in no other slot. */
  row: Uint32Array;
  nextRow: number;
  /** The bullets that met a shootable panel. */
  hits: Uint16Array;
};

export function createPanelSlots(): PanelSlots {
  return {
    next: 0,
    isOnRoad: new Uint8Array(PANEL_CAPACITY),
    row: new Uint32Array(PANEL_CAPACITY),
    nextRow: 0,
    hits: new Uint16Array(PANEL_CAPACITY),
  };
}

const PANELS_BY_CONTENT: Readonly<Record<PanelRowContent, readonly { kind: PanelKind; side: PanelSide }[]>> = {
  plus: [{ kind: PLUS_PANEL, side: WHOLE_PANEL }],
  shootable: [{ kind: SHOOTABLE_PANEL, side: WHOLE_PANEL }],
  redLeft: [{ kind: RED_PANEL, side: LEFT_PANEL }, { kind: PLUS_PANEL, side: RIGHT_PANEL }],
  redRight: [{ kind: PLUS_PANEL, side: LEFT_PANEL }, { kind: RED_PANEL, side: RIGHT_PANEL }],
};

/** `previousZ` gets the same first place, so that the picture does not blend it with the panel before it in the slot. */
export function enterPanelRow(
  panels: PanelQueueView,
  slots: PanelSlots,
  previousZ: Float32Array,
  content: PanelRowContent,
  z: number,
): void {
  for (const { kind, side } of PANELS_BY_CONTENT[content]) {
    const slot = slots.next;
    slots.next = (slot + 1) % PANEL_CAPACITY;
    slots.row[slot] = slots.nextRow;
    slots.hits[slot] = 0;
    slots.isOnRoad[slot] = 1;
    panels.visible[slot] = 1;
    panels.z[slot] = z;
    previousZ[slot] = z;
    panels.kind[slot] = kind;
    panels.side[slot] = side;
    panels.number[slot] = kind === RED_PANEL ? -1 : 1;
    panels.fillShare[slot] = 0;
    panels.secondsSinceNumberRose[slot] = LONG_AGO_SECONDS;
    panels.secondsSinceShownAgain[slot] = LONG_AGO_SECONDS;
  }
  slots.nextRow += 1;
}

/**
 * Moves the panels by one step, the hidden ones too. Returns the power that the soldier at x has after the ones he takes
 * in it.
 */
export function advancePanels(
  panels: PanelQueueView,
  slots: PanelSlots,
  soldier: { x: number; power: number },
  isTaking: boolean,
): number {
  for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
    if (slots.isOnRoad[slot] === 0) continue;
    panels.z[slot]! += PANEL_SPEED * STEP_SECONDS;
    panels.secondsSinceNumberRose[slot]! += STEP_SECONDS;
    panels.secondsSinceShownAgain[slot]! += STEP_SECONDS;
    if (panels.z[slot]! > BRIDGE_NEAR_Z) removeRow(panels, slots, slots.row[slot]!);
  }
  const power = isTaking && soldier.x > PANEL_TAKE_MIN_X ? powerAfterTaking(panels, slots, soldier) : soldier.power;
  hideOrShowPanels(panels, slots, power);
  return power;
}

function powerAfterTaking(panels: PanelQueueView, slots: PanelSlots, soldier: { x: number; power: number }): number {
  let { power } = soldier;
  const side = soldier.x >= PANEL_X ? RIGHT_PANEL : LEFT_PANEL;
  for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
    if (panels.visible[slot] === 0) continue;
    const isWhole = panels.side[slot] === WHOLE_PANEL;
    const z = panels.z[slot]!;
    if (z < (isWhole ? PANEL_TAKE_Z.from : HALF_TAKE_FROM_Z) || z > PANEL_TAKE_Z.to) continue;
    if (!isWhole && panels.side[slot] !== side) continue;
    removeRow(panels, slots, slots.row[slot]!);
    // A red one never takes his last level: nothing but an enemy ends a stage.
    power = Math.min(HIGHEST_SOLDIER_POWER, Math.max(1, power + panels.number[slot]!));
  }
  return power;
}

function removeRow(panels: PanelQueueView, slots: PanelSlots, row: number): void {
  for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
    if (slots.row[slot] !== row) continue;
    slots.isOnRoad[slot] = 0;
    panels.visible[slot] = 0;
  }
}

/** At the highest power no panel can give anything, so none is seen. Once he lost some, those with time left are again. */
function hideOrShowPanels(panels: PanelQueueView, slots: PanelSlots, power: number): void {
  for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
    if (slots.isOnRoad[slot] === 0) continue;
    if (power === HIGHEST_SOLDIER_POWER) {
      panels.visible[slot] = 0;
    } else if (panels.visible[slot] === 0) {
      if (panels.z[slot]! > SHOWN_AGAIN_UNTIL_Z) {
        removeRow(panels, slots, slots.row[slot]!);
        continue;
      }
      panels.visible[slot] = 1;
      panels.secondsSinceShownAgain[slot] = 0;
    }
  }
}

/** A bullet that flew in this step from `fromZ` to `toZ` stops at the first shootable panel it meets and fills it. */
export function hitShootablePanel(
  panels: PanelQueueView,
  slots: PanelSlots,
  x: number,
  fromZ: number,
  toZ: number,
): boolean {
  if (Math.abs(x - PANEL_X) > PANEL_SIZE.width / 2) return false;
  // The panel too came nearer since the bullet was looked at in the step before.
  const nearestZ = fromZ + PANEL_SPEED * STEP_SECONDS;
  let met: number | undefined;
  for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
    if (panels.visible[slot] === 0 || panels.kind[slot] !== SHOOTABLE_PANEL) continue;
    const z = panels.z[slot]!;
    if (z >= toZ && z <= nearestZ && (met === undefined || z > panels.z[met]!)) met = slot;
  }
  if (met === undefined) return false;
  const hits = Math.min(slots.hits[met]! + 1, HITS_PER_PANEL_NUMBER * (HIGHEST_SHOOTABLE_NUMBER - 1));
  slots.hits[met] = hits;
  const number = 1 + Math.floor(hits / HITS_PER_PANEL_NUMBER);
  if (number > panels.number[met]!) panels.secondsSinceNumberRose[met] = 0;
  panels.number[met] = number;
  panels.fillShare[met] =
    number === HIGHEST_SHOOTABLE_NUMBER ? 1 : (hits % HITS_PER_PANEL_NUMBER) / HITS_PER_PANEL_NUMBER;
  return true;
}
