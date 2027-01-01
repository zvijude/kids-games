import { LEVELS_76_TO_80 } from './levels-76-to-80';
import {
  pointsThrough,
  registerOpeningBeeLevelTests,
  tracedUntilInkRunsOut,
  type OpeningBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_76_TO_80.
const LEVEL_SOLUTIONS: OpeningBeeLevelSolution[] = [
  // 76: a ring that goes over both bowls, down both sides and under the whole slab.
  {
    solutionStroke: pointsThrough([{ x: 2.15, y: 4.7 }, { x: 1.35, y: 4.7 }, { x: 1.35, y: 8.75 }, { x: 7.65, y: 8.75 }, { x: 7.65, y: 5.3 }, { x: 4.9, y: 5.3 }, { x: 3.9, y: 4.7 }, { x: 2.45, y: 4.7 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 2.75, y: 8.75 }, { x: 1.35, y: 8.75 }, { x: 1.35, y: 4.7 }, { x: 3.9, y: 4.7 }, { x: 4.9, y: 5.3 }, { x: 7.65, y: 5.3 }, { x: 7.65, y: 8.75 }, { x: 6.25, y: 8.75 }]),
    lazyStrokes: [
      { name: 'hat with straight legs', stroke: pointsThrough([{ x: 1.35, y: 8.75 }, { x: 1.35, y: 4.7 }, { x: 3.9, y: 4.7 }, { x: 4.9, y: 5.3 }, { x: 7.65, y: 5.3 }, { x: 7.65, y: 8.75 }]) },
      { name: 'hat with two hooks almost to the slit', stroke: pointsThrough([{ x: 3.25, y: 8.75 }, { x: 1.35, y: 8.75 }, { x: 1.35, y: 4.7 }, { x: 3.9, y: 4.7 }, { x: 4.9, y: 5.3 }, { x: 7.65, y: 5.3 }, { x: 7.65, y: 8.75 }, { x: 5.75, y: 8.75 }]) },
      { name: 'hat with two hooks that reach the slit', stroke: pointsThrough([{ x: 3.65, y: 8.75 }, { x: 1.35, y: 8.75 }, { x: 1.35, y: 4.7 }, { x: 3.9, y: 4.7 }, { x: 4.9, y: 5.3 }, { x: 7.65, y: 5.3 }, { x: 7.65, y: 8.75 }, { x: 5.35, y: 8.75 }]) },
      { name: 'heavy hat with two hooks', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.75, y: 8.75 }, { x: 1.35, y: 8.75 }, { x: 1.35, y: 4.7 }, { x: 3.9, y: 4.7 }, { x: 4.9, y: 5.3 }, { x: 7.65, y: 5.3 }, { x: 7.65, y: 8.75 }, { x: 6.25, y: 8.75 }])) },
      { name: 'ring with a gap over the middle', stroke: pointsThrough([{ x: 3.9, y: 4.7 }, { x: 1.35, y: 4.7 }, { x: 1.35, y: 8.75 }, { x: 7.65, y: 8.75 }, { x: 7.65, y: 5.3 }, { x: 5.1, y: 5.3 }]) },
      { name: 'cradle under the slab with sides up to the horns', stroke: pointsThrough([{ x: 1.35, y: 4.7 }, { x: 1.35, y: 8.75 }, { x: 7.65, y: 8.75 }, { x: 7.65, y: 5.3 }]) },
      { name: 'lid on the horns', stroke: pointsThrough([{ x: 1.5, y: 4.9 }, { x: 3.9, y: 4.9 }, { x: 4.9, y: 5.3 }, { x: 7.5, y: 5.3 }]) },
    ],
  },
  // 77: a bar through the window with a long arm up along each cliff.
  {
    solutionStroke: pointsThrough([{ x: 1, y: 5.4 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 5.4 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 1, y: 6.2 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 6.2 }]),
    lazyStrokes: [
      { name: 'bar from cliff to cliff', stroke: pointsThrough([{ x: 1, y: 7.6 }, { x: 8, y: 7.6 }]) },
      { name: 'heavy bar from cliff to cliff', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1, y: 7.6 }, { x: 8, y: 7.6 }])) },
      { name: 'bar with two arms of half a meter', stroke: pointsThrough([{ x: 1, y: 7.0 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 7.0 }]) },
      { name: 'bar with two arms of less than a meter', stroke: pointsThrough([{ x: 1, y: 6.8 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 6.8 }]) },
      { name: 'bar with two arms of one meter', stroke: pointsThrough([{ x: 1, y: 6.6 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 6.6 }]) },
      { name: 'bar with a long arm on the left', stroke: pointsThrough([{ x: 1, y: 5.4 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }]) },
      { name: 'bar with a long arm on the right', stroke: pointsThrough([{ x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 5.4 }]) },
      { name: 'bar with two arms down', stroke: pointsThrough([{ x: 1, y: 9.1 }, { x: 1, y: 7.6 }, { x: 8, y: 7.6 }, { x: 8, y: 9.1 }]) },
    ],
  },
  // 78: from the roof down in front of the left cave, through the tunnel, and down in front of the right cave into the crack.
  {
    solutionStroke: pointsThrough([{ x: 3.35, y: 3.55 }, { x: 1.65, y: 3.55 }, { x: 1.65, y: 8.32 }, { x: 7.35, y: 8.32 }, { x: 7.35, y: 13.3 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 1.65, y: 10 }, { x: 1.65, y: 2.3 }, { x: 7.35, y: 2.3 }, { x: 7.35, y: 13.3 }]),
    lazyStrokes: [
      { name: 'hood with legs to the floors of the caves', stroke: pointsThrough([{ x: 1.65, y: 8 }, { x: 1.65, y: 2.3 }, { x: 7.35, y: 2.3 }, { x: 7.35, y: 12 }]) },
      { name: 'hood that touches the roof with long legs', stroke: pointsThrough([{ x: 1.65, y: 12 }, { x: 1.65, y: 3.1 }, { x: 7.35, y: 3.1 }, { x: 7.35, y: 13.3 }]) },
      { name: 'heavy hood that touches the roof', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.65, y: 10 }, { x: 1.65, y: 3.1 }, { x: 7.35, y: 3.1 }, { x: 7.35, y: 13.3 }])) },
      { name: 'hood with its right leg turned into the tunnel', stroke: pointsThrough([{ x: 1.65, y: 10 }, { x: 1.65, y: 3.1 }, { x: 7.35, y: 3.1 }, { x: 7.35, y: 8.32 }, { x: 6.4, y: 8.32 }]) },
      { name: 'the solution with a leg that ends above the floor of the right cave', stroke: pointsThrough([{ x: 3.35, y: 3.55 }, { x: 1.65, y: 3.55 }, { x: 1.65, y: 8.32 }, { x: 7.35, y: 8.32 }, { x: 7.35, y: 11.2 }]) },
      { name: 'the solution without its right leg', stroke: pointsThrough([{ x: 3.35, y: 3.55 }, { x: 1.65, y: 3.55 }, { x: 1.65, y: 8.32 }, { x: 7, y: 8.32 }]) },
      { name: 'line through the tunnel with its legs away from the mountain', stroke: pointsThrough([{ x: 1.2, y: 3.55 }, { x: 1.2, y: 8.32 }, { x: 7.8, y: 8.32 }, { x: 7.8, y: 13.3 }]) },
    ],
  },
  // 79: a bar from the right cliff to the pocket on the left, and from it a leg down the wall with a foot under the ledge.
  {
    solutionStroke: pointsThrough([{ x: 8, y: 7.37 }, { x: 0.7, y: 7.37 }, { x: 5.35, y: 7.37 }, { x: 5.35, y: 11.23 }, { x: 8.03, y: 11.23 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 0.7, y: 7.37 }, { x: 5.35, y: 7.37 }, { x: 5.35, y: 11.23 }, { x: 8.03, y: 11.23 }]),
    lazyStrokes: [
      { name: 'bar alone', stroke: pointsThrough([{ x: 8, y: 7.37 }, { x: 0.7, y: 7.37 }]) },
      { name: 'bar with a short peg in the shaft', stroke: pointsThrough([{ x: 8, y: 7.37 }, { x: 0.7, y: 7.37 }, { x: 6, y: 7.37 }, { x: 6, y: 9 }]) },
      { name: 'bar with a leg and no foot', stroke: pointsThrough([{ x: 8, y: 7.37 }, { x: 0.7, y: 7.37 }, { x: 5.35, y: 7.37 }, { x: 5.35, y: 11.23 }]) },
      { name: 'heavy bar with a leg and no foot', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8, y: 7.37 }, { x: 0.7, y: 7.37 }, { x: 5.35, y: 7.37 }, { x: 5.35, y: 11.23 }])) },
      { name: 'the solution with a bar that ends over the right pet', stroke: pointsThrough([{ x: 7.3, y: 7.37 }, { x: 0.7, y: 7.37 }, { x: 5.35, y: 7.37 }, { x: 5.35, y: 11.23 }, { x: 8.03, y: 11.23 }]) },
      { name: 'bar from the window to the cliff with the leg and the foot', stroke: pointsThrough([{ x: 8, y: 7.37 }, { x: 5.35, y: 7.37 }, { x: 5.35, y: 11.23 }, { x: 8.03, y: 11.23 }]) },
    ],
  },
  // 80: from the left pocket over the pit, under the nest, down in front of the ledge and under it into the pocket behind.
  {
    solutionStroke: pointsThrough([{ x: 0.52, y: 7.37 }, { x: 6.19, y: 7.37 }, { x: 6.19, y: 11.15 }, { x: 8.62, y: 11.15 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 0.52, y: 7.37 }, { x: 6.19, y: 7.37 }, { x: 6.19, y: 12.15 }]),
    lazyStrokes: [
      { name: 'bar alone', stroke: pointsThrough([{ x: 0.52, y: 7.37 }, { x: 6.19, y: 7.37 }]) },
      { name: 'bar with a leg to the floor of the cave', stroke: pointsThrough([{ x: 0.52, y: 7.37 }, { x: 6.19, y: 7.37 }, { x: 6.19, y: 10.4 }]) },
      { name: 'bar with a leg past the ledge', stroke: pointsThrough([{ x: 0.52, y: 7.37 }, { x: 6.19, y: 7.37 }, { x: 6.19, y: 11.15 }]) },
      { name: 'heavy bar with a leg past the ledge', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.52, y: 7.37 }, { x: 6.19, y: 7.37 }, { x: 6.19, y: 11.15 }])) },
      { name: 'the solution without the part over the pit', stroke: pointsThrough([{ x: 2.6, y: 7.37 }, { x: 6.19, y: 7.37 }, { x: 6.19, y: 11.15 }, { x: 8.62, y: 11.15 }]) },
      { name: 'line over the pit, over the tower and around the ledge', stroke: pointsThrough([{ x: 0.52, y: 7.37 }, { x: 1.9, y: 7.37 }, { x: 1.9, y: 3.5 }, { x: 4.1, y: 2.3 }, { x: 6.19, y: 3.9 }, { x: 6.19, y: 11.15 }, { x: 8.62, y: 11.15 }]) },
    ],
  },
];

registerOpeningBeeLevelTests(LEVELS_76_TO_80, 76, LEVEL_SOLUTIONS);
