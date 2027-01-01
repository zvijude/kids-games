import { createSeededRandom, GameSimulation } from './game-simulation';
import type { LevelDefinition, WorldPoint } from './level-definitions';
import { starsForInkUsed } from './star-rating';

const STEP_SECONDS = 1 / 60;
// Far beyond the longest run the rules allow: a run that reaches it never ends, and is counted as lost.
const LONGEST_RUN_STEPS = 30 * 60;
const SOLUTION_SEED_COUNT = 20;
const SOLUTION_POINT_JITTER_METERS = 0.12;
const NAIVE_SEED_COUNT = 10;

// Above the 0.25 m under which the simulation rejects a point as too close to the previous one.
const NAIVE_POINT_SPACING_METERS = 0.3;
const NAIVE_ARCH_RADIUS_METERS = 1;
const NAIVE_ARCH_LEG_METERS = 1.2;
const NAIVE_DOME_RADIUS_METERS = 1.5;
// A player who has ink left traces the same line again and again to make it heavy. The ink limit cuts these strokes off.
const NAIVE_HEAVY_ARCH_ROUND_TRIPS = 6;
const NAIVE_HEAVY_DOME_ROUND_TRIPS = 4;
const NAIVE_ROOF_WIDTH_METERS = 2.4;
const NAIVE_ROOF_HEIGHT_ABOVE_PET_METERS = 1;
const NAIVE_WALL_HEIGHT_METERS = 1.8;
const NAIVE_WALL_TOP_ABOVE_PET_METERS = 1.2;
const NAIVE_WALL_DISTANCE_FROM_PET_METERS = 0.9;

// For the level tests: a player found it boring to wait longer than this for the bees to come out.
export const MAXIMUM_HIVE_RELEASE_SECONDS = 1.5;

export type StrokeResult = { outcome: 'won' | 'lost'; allPointsAccepted: boolean; inkUsedMeters: number };
export type NaiveStroke = { name: string; stroke: WorldPoint[] };
export type LevelAcceptanceReport = {
  solutionWinRate: number;
  solutionAllPointsAccepted: boolean;
  solutionStars: 1 | 2 | 3;
  naiveWinRates: { name: string; winRate: number }[];
};

// A rejected point is skipped and the next one is tried, as with a finger that slides over an obstacle.
export function playStroke(levelDefinition: LevelDefinition, stroke: WorldPoint[], randomSeed: number): StrokeResult {
  const gameSimulation = new GameSimulation(levelDefinition, randomSeed);
  let allPointsAccepted = true;
  for (const point of stroke) {
    if (!gameSimulation.tryAddDrawnPoint(point)) allPointsAccepted = false;
  }
  gameSimulation.finishDrawing();
  for (let stepIndex = 0; stepIndex < LONGEST_RUN_STEPS && gameSimulation.phase === 'running'; stepIndex += 1) {
    gameSimulation.step(STEP_SECONDS);
    // From the moment a pet is hurt the level can only be lost. The seconds the game goes on showing after that were
    // almost half the time of the slowest report, which then passed its time limit on a busy machine.
    if (gameSimulation.petSnapshots().some(({ hurtCause }) => hurtCause !== null)) break;
  }
  return {
    outcome: gameSimulation.phase === 'won' ? 'won' : 'lost',
    allPointsAccepted,
    inkUsedMeters: gameSimulation.inkUsedMeters,
  };
}

export function strokeWinRate(
  levelDefinition: LevelDefinition,
  stroke: WorldPoint[],
  seedCount: number,
  pointJitterMeters: number,
): number {
  let winCount = 0;
  for (let randomSeed = 1; randomSeed <= seedCount; randomSeed += 1) {
    const jitteredStroke = strokeWithJitter(stroke, randomSeed, pointJitterMeters);
    if (playStroke(levelDefinition, jitteredStroke, randomSeed).outcome === 'won') winCount += 1;
  }
  return winCount / seedCount;
}

// What a player tries without thinking about the level.
export function naiveStrokes(levelDefinition: LevelDefinition): NaiveStroke[] {
  const hasSeveralPets = levelDefinition.petStarts.length > 1;
  return [
    { name: 'no line', stroke: [] },
    ...levelDefinition.petStarts.flatMap((petStart, petIndex) => {
      const petName = hasSeveralPets ? `dog ${petIndex + 1}` : 'dog';
      return [
        { name: `tight arch over ${petName}`, stroke: archOver(petStart, NAIVE_ARCH_RADIUS_METERS) },
        {
          name: `closed loop around ${petName}`,
          stroke: arcAround(petStart, NAIVE_ARCH_RADIUS_METERS, Math.PI, 3 * Math.PI),
        },
        { name: `flat roof over ${petName}`, stroke: flatRoofOver(petStart) },
        { name: `wall left of ${petName}`, stroke: wallBeside(petStart, -NAIVE_WALL_DISTANCE_FROM_PET_METERS) },
        { name: `wall right of ${petName}`, stroke: wallBeside(petStart, NAIVE_WALL_DISTANCE_FROM_PET_METERS) },
        {
          name: `heavy arch over ${petName}`,
          stroke: tracedBackAndForth(archOver(petStart, NAIVE_ARCH_RADIUS_METERS), NAIVE_HEAVY_ARCH_ROUND_TRIPS),
        },
        {
          name: `heavy dome over ${petName}`,
          stroke: tracedBackAndForth(archOver(petStart, NAIVE_DOME_RADIUS_METERS), NAIVE_HEAVY_DOME_ROUND_TRIPS),
        },
      ];
    }),
  ];
}

export function levelAcceptanceReport(
  levelDefinition: LevelDefinition,
  solutionStroke: WorldPoint[],
): LevelAcceptanceReport {
  const exactSolutionResult = playStroke(levelDefinition, solutionStroke, 1);
  return {
    solutionWinRate: strokeWinRate(
      levelDefinition,
      solutionStroke,
      SOLUTION_SEED_COUNT,
      SOLUTION_POINT_JITTER_METERS,
    ),
    solutionAllPointsAccepted: exactSolutionResult.allPointsAccepted,
    solutionStars: starsForInkUsed(levelDefinition, exactSolutionResult.inkUsedMeters),
    naiveWinRates: naiveStrokes(levelDefinition).map(({ name, stroke }) => ({
      name,
      winRate: strokeWinRate(levelDefinition, stroke, NAIVE_SEED_COUNT, 0),
    })),
  };
}

function strokeWithJitter(stroke: WorldPoint[], randomSeed: number, pointJitterMeters: number): WorldPoint[] {
  // Negated, so the offsets do not follow the same random sequence as the bees of the run with this seed.
  const nextRandom = createSeededRandom(-randomSeed);
  return stroke.map((point) => {
    const offsetAngle = nextRandom() * 2 * Math.PI;
    const offsetMeters = nextRandom() * pointJitterMeters;
    return { x: point.x + Math.cos(offsetAngle) * offsetMeters, y: point.y + Math.sin(offsetAngle) * offsetMeters };
  });
}

function tracedBackAndForth(stroke: WorldPoint[], roundTripCount: number): WorldPoint[] {
  // The point at which the finger turns belongs to the pass that reached it.
  const wayBack = stroke.slice(0, -1).reverse();
  const wayForth = stroke.slice(1);
  const tracedStroke = [...stroke, ...wayBack];
  for (let roundTripIndex = 1; roundTripIndex < roundTripCount; roundTripIndex += 1) {
    tracedStroke.push(...wayForth, ...wayBack);
  }
  return tracedStroke;
}

function archOver(petStart: WorldPoint, radiusMeters: number): WorldPoint[] {
  const leftX = petStart.x - radiusMeters;
  const rightX = petStart.x + radiusMeters;
  const legBottomY = petStart.y + NAIVE_ARCH_LEG_METERS;
  const leftLeg = pointsAlongSegment({ x: leftX, y: legBottomY }, { x: leftX, y: petStart.y });
  const rightLeg = pointsAlongSegment({ x: rightX, y: petStart.y }, { x: rightX, y: legBottomY });
  // The legs already hold the two ends of the arc.
  return [...leftLeg, ...arcAround(petStart, radiusMeters, Math.PI, 2 * Math.PI).slice(1, -1),...rightLeg];
}

function flatRoofOver(petStart: WorldPoint): WorldPoint[] {
  const roofY = petStart.y - NAIVE_ROOF_HEIGHT_ABOVE_PET_METERS;
  return pointsAlongSegment(
    { x: petStart.x - NAIVE_ROOF_WIDTH_METERS / 2, y: roofY },
    { x: petStart.x + NAIVE_ROOF_WIDTH_METERS / 2, y: roofY },
  );
}

function wallBeside(petStart: WorldPoint, horizontalOffsetMeters: number): WorldPoint[] {
  const wallX = petStart.x + horizontalOffsetMeters;
  const wallTopY = petStart.y - NAIVE_WALL_TOP_ABOVE_PET_METERS;
  return pointsAlongSegment({ x: wallX, y: wallTopY }, { x: wallX, y: wallTopY + NAIVE_WALL_HEIGHT_METERS });
}

function pointsAlongSegment(segmentStart: WorldPoint, segmentEnd: WorldPoint): WorldPoint[] {
  const lengthMeters = Math.hypot(segmentEnd.x - segmentStart.x, segmentEnd.y - segmentStart.y);
  const intervalCount = Math.round(lengthMeters / NAIVE_POINT_SPACING_METERS);
  return Array.from({ length: intervalCount + 1 }, (_, pointIndex) => {
    const fraction = pointIndex / intervalCount;
    return {
      x: segmentStart.x + (segmentEnd.x - segmentStart.x) * fraction,
      y: segmentStart.y + (segmentEnd.y - segmentStart.y) * fraction,
    };
  });
}

// Angles grow clockwise on the screen, where y points down: from PI (left) through 1.5 PI (top) to 2 PI (right).
function arcAround(
  center: WorldPoint,
  radiusMeters: number,
  startAngleRadians: number,
  endAngleRadians: number,
): WorldPoint[] {
  const arcAngleRadians = endAngleRadians - startAngleRadians;
  const intervalCount = Math.round((arcAngleRadians * radiusMeters) / NAIVE_POINT_SPACING_METERS);
  return Array.from({ length: intervalCount + 1 }, (_, pointIndex) => {
    const angle = startAngleRadians + (arcAngleRadians * pointIndex) / intervalCount;
    return {
      x: center.x + Math.cos(angle) * radiusMeters,
      y: center.y + Math.sin(angle) * radiusMeters,
    };
  });
}
