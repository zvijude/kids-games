import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { BOSS_LOOK_BY_KIND } from './boss-look-by-kind';
import { HIGHEST_SOLDIER_POWER, type BossKind } from './bridge-world-view';
import { PANEL_COLORS } from './panel-colors';
import { RUNNER_COLORS } from './runner-figures';
import { readSoldierLook, SOLDIER_LOOK_BY_POWER } from './soldier-look-by-power';

/** How different two colours look: the distance between them in the Oklab space. */
function seenDifference(first: string, second: string): number {
  const [a, b] = [first, second].map((text) => {
    const { r, g, b: blue } = new Color(text);
    const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * blue);
    const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * blue);
    const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * blue);
    return [
      0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
      1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
      0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
    ];
  });
  return Math.hypot(...a!.map((value, index) => value - b![index]!));
}

const ZOMBIES = '#e80c0a';
const ROAD = '#a29e9f';
const RUNNERS = `rgb(${RUNNER_COLORS.skin.join(', ')})`;

function skinOf(kind: BossKind): string {
  return `rgb(${BOSS_LOOK_BY_KIND[kind].colors.skin.join(', ')})`;
}

describe('the main colours of the bosses', () => {
  it.each(['brute', 'charger', 'thrower'] satisfies BossKind[])('keeps the %s away from the others, the horde and the road', (kind) => {
    const others = Object.keys(BOSS_LOOK_BY_KIND).filter((other) => other !== kind) as BossKind[];
    for (const color of [...others.map(skinOf), ZOMBIES, ROAD]) {
      expect(seenDifference(skinOf(kind), color)).toBeGreaterThan(0.12);
    }
  });
});

describe('the main colour of the runners', () => {
  it.each([
    ['the zombies', ZOMBIES],
    ['the brutes', skinOf('brute')],
    ['the chargers', skinOf('charger')],
    ['the throwers', skinOf('thrower')],
    ['the road', ROAD],
  ])('is away from that of %s', (_, color) => {
    expect(seenDifference(RUNNERS, color)).toBeGreaterThan(0.14);
  });
});

describe('the main colours of the panels', () => {
  const colors = Object.entries(PANEL_COLORS).map(([name, { shine }]) => [name, shine[1]] as const);

  it.each(colors)('keeps the %s panel away from the other panels and from the road', (name, color) => {
    for (const other of [...colors.filter(([otherName]) => otherName !== name).map(([, otherColor]) => otherColor), ROAD]) {
      expect(seenDifference(color, other)).toBeGreaterThan(0.14);
    }
  });
});

describe('the look of the soldier by power', () => {
  it('has a look for every power, and every size is clearly larger than the one before it', () => {
    expect(SOLDIER_LOOK_BY_POWER).toHaveLength(HIGHEST_SOLDIER_POWER);
    for (let index = 1; index < SOLDIER_LOOK_BY_POWER.length; index++) {
      expect(SOLDIER_LOOK_BY_POWER[index]!.size / SOLDIER_LOOK_BY_POWER[index - 1]!.size).toBeGreaterThan(1.07);
    }
  });

  it('changes the colour clearly at every level', () => {
    for (let index = 1; index < SOLDIER_LOOK_BY_POWER.length; index++) {
      const difference = seenDifference(SOLDIER_LOOK_BY_POWER[index]!.uniform, SOLDIER_LOOK_BY_POWER[index - 1]!.uniform);
      expect(difference).toBeGreaterThan(0.25);
    }
  });

  it.each([
    ['the zombies', ZOMBIES, 0.25],
    ['the brutes', skinOf('brute'), 0.14],
    ['the chargers', skinOf('charger'), 0.14],
    ['the throwers', skinOf('thrower'), 0.14],
    ['the runners', RUNNERS, 0.14],
    ['the road', ROAD, 0.14],
  ])('keeps every colour away from that of %s', (_, color, least) => {
    for (const { uniform } of SOLDIER_LOOK_BY_POWER) expect(seenDifference(uniform, color)).toBeGreaterThan(least);
  });

  it('goes through the sizes between two levels while he changes', () => {
    const uniform = new Color();
    const between = readSoldierLook(3.5, uniform);
    expect(between).toBeGreaterThan(readSoldierLook(3, uniform));
    expect(between).toBeLessThan(readSoldierLook(4, uniform));
    expect(readSoldierLook(HIGHEST_SOLDIER_POWER, uniform)).toBe(SOLDIER_LOOK_BY_POWER.at(-1)!.size);
    expect(uniform.getHexString()).toBe(new Color(SOLDIER_LOOK_BY_POWER.at(-1)!.uniform).getHexString());
  });
});
