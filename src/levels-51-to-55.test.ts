import { LEVELS_51_TO_55 } from './levels-51-to-55';
import {
  pointsThrough,
  registerLiftingBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_51_TO_55.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 51: a bar under both openings, with a foot in the pocket of the cliff and an arm down beside the block of the pet.
  {
    solutionStroke: pointsThrough([{ x: 1.2, y: 8.7 }, { x: 1.2, y: 7.95 }, { x: 6, y: 7.95 }, { x: 6, y: 10.7 }]),
    lazyStrokes: [
      { name: 'flat lid over the upper opening', stroke: pointsThrough([{ x: 2.3, y: 6 }, { x: 5.6, y: 5.8 }]) },
      { name: 'heavy flat lid over the upper opening', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.3, y: 6 }, { x: 5.6, y: 5.8 }])) },
      { name: 'plug in the upper opening', stroke: pointsThrough([{ x: 2.4, y: 5.9 }, { x: 4.6, y: 5.7 }, { x: 3.3, y: 5.8 }, { x: 3.3, y: 8.4 }]) },
      { name: 'the solution without its arm, that closes only the upper opening', stroke: pointsThrough([{ x: 1.1, y: 8 }, { x: 6, y: 8 }]) },
      { name: 'curtain hooked under the rock, that closes only the side opening', stroke: pointsThrough([{ x: 4.8, y: 7.8 }, { x: 6, y: 7.8 }, { x: 6, y: 10.7 }]) },
      { name: 'caught under the rock only, leans on the cliff', stroke: pointsThrough([{ x: 2.3, y: 7 }, { x: 2.8, y: 7.95 }, { x: 6, y: 7.95 }, { x: 6, y: 10.7 }]) },
      { name: 'caught under the rock only, ends short of the cliff', stroke: pointsThrough([{ x: 2.5, y: 7.95 }, { x: 6, y: 7.95 }, { x: 6, y: 10.7 }]) },
      { name: 'arch over the pet', stroke: pointsThrough([{ x: 3.2, y: 10.2 }, { x: 3.2, y: 8.3 }, { x: 5.5, y: 8.3 }, { x: 5.5, y: 10.4 }]) },
    ],
  },
  // 52: a bar whose ends lie in the slots under both ledges.
  {
    solutionStroke: pointsThrough([{ x: 1.7, y: 9.15 }, { x: 7.1, y: 8.65 }]),
    lazyStrokes: [
      { name: 'lid on both ledges', stroke: pointsThrough([{ x: 2.7, y: 7.4 }, { x: 6, y: 6.55 }]) },
      { name: 'heavy lid on both ledges', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.7, y: 7.4 }, { x: 6, y: 6.55 }])) },
      { name: 'plug in the gap', stroke: pointsThrough([{ x: 2.8, y: 7.4 }, { x: 6, y: 6.55 }, { x: 4.4, y: 7 }, { x: 4.4, y: 9.5 }]) },
      { name: 'caught under the left ledge, lies on the right ledge', stroke: pointsThrough([{ x: 1.7, y: 9.15 }, { x: 3.4, y: 9.05 }, { x: 4.9, y: 6.55 }, { x: 6.4, y: 6.45 }]) },
      { name: 'caught under the left ledge, ends short of the right one', stroke: pointsThrough([{ x: 1.7, y: 9.15 }, { x: 4.75, y: 8.87 }]) },
      { name: 'caught under the right ledge, lies on the left ledge', stroke: pointsThrough([{ x: 7.1, y: 8.65 }, { x: 5, y: 8.65 }, { x: 3.2, y: 7.3 }, { x: 2.7, y: 7.3 }]) },
      { name: 'cap over the hive', stroke: pointsThrough([{ x: 2.9, y: 13 }, { x: 3, y: 11.6 }, { x: 5.4, y: 11.6 }, { x: 5.5, y: 13 }]) },
      { name: 'hood over the pet down to the gap', stroke: pointsThrough([{ x: 1, y: 6.6 }, { x: 1.2, y: 5.9 }, { x: 2.7, y: 5.9 }, { x: 3.3, y: 7 }, { x: 3.3, y: 9 }]) },
    ],
  },
  // 53: a post that stands in the crack of the floor and reaches into the crack of the roof.
  {
    solutionStroke: pointsThrough([{ x: 4.85, y: 6.4 }, { x: 4.85, y: 9.6 }]),
    lazyStrokes: [
      { name: 'line that leans on the hill in front of the mouth', stroke: pointsThrough([{ x: 6.3, y: 5.2 }, { x: 7.3, y: 9.4 }]) },
      { name: 'curtain outside the lip', stroke: pointsThrough([{ x: 6.5, y: 5.8 }, { x: 6.5, y: 8.65 }]) },
      { name: 'post inside the cave with a hook along the roof', stroke: pointsThrough([{ x: 2.7, y: 7 }, { x: 4, y: 7.3 }, { x: 4, y: 8.62 }]) },
      { name: 'in the crack of the roof only, too short for the floor', stroke: pointsThrough([{ x: 4.85, y: 6.4 }, { x: 4.85, y: 8.5 }]) },
      { name: 'in the crack of the roof only, stands on the ground outside', stroke: pointsThrough([{ x: 4.85, y: 6.4 }, { x: 4.85, y: 7.7 }, { x: 5.8, y: 8.45 }]) },
      { name: 'in the crack of the floor only, leans on the lip outside', stroke: pointsThrough([{ x: 6.3, y: 6.5 }, { x: 6.3, y: 7.6 }, { x: 4.85, y: 8.9 }, { x: 4.85, y: 9.6 }]) },
      { name: 'hood over the pet', stroke: pointsThrough([{ x: 0.8, y: 7.16 }, { x: 1.7, y: 6.76 }, { x: 2.5, y: 6.96 }, { x: 2.6, y: 8.06 }]) },
      { name: 'line on the side hive', stroke: pointsThrough([{ x: 7, y: 6.6 }, { x: 8.7, y: 6.6 }]) },
    ],
  },
  // 54: a bar under the roof, from the step at its high end to the pocket under the rock beyond the gap.
  {
    solutionStroke: pointsThrough([{ x: 1.6, y: 5.15 }, { x: 7.15, y: 10.7 }]),
    lazyStrokes: [
      { name: 'lid over the gap', stroke: pointsThrough([{ x: 3.6, y: 5.3 }, { x: 7.5, y: 8.47 }]) },
      { name: 'heavy lid over the gap', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.6, y: 5.3 }, { x: 7.5, y: 8.47 }])) },
      { name: 'under the gap, away from the step', stroke: pointsThrough([{ x: 3.5, y: 7.05 }, { x: 7.15, y: 10.7 }]) },
      { name: 'caught under the right rock, lies on the roof', stroke: pointsThrough([{ x: 7.15, y: 10.7 }, { x: 5, y: 8.55 }, { x: 4.8, y: 6.2 }, { x: 3.7, y: 5.6 }]) },
      { name: 'caught under the roof, lies on the right rock', stroke: pointsThrough([{ x: 1.6, y: 5.15 }, { x: 4.7, y: 8.25 }, { x: 6.5, y: 7.89 }, { x: 7.7, y: 8.59 }]) },
      { name: 'caught under the roof, ends just past the edge of the right rock', stroke: pointsThrough([{ x: 1.6, y: 5.15 }, { x: 4.7, y: 8.25 }, { x: 6.7, y: 8.01 }]) },
      { name: 'caught under the roof, ends short of the right rock', stroke: pointsThrough([{ x: 1.6, y: 5.15 }, { x: 5.8, y: 9.35 }]) },
      { name: 'flat bar in the pit', stroke: pointsThrough([{ x: 3.1, y: 9.6 }, { x: 6.7, y: 9.7 }]) },
    ],
  },
  // 55: a bar under the slab with a leg down in each of the two ditches.
  {
    solutionStroke: pointsThrough([{ x: 2.5, y: 10.8 }, { x: 2.5, y: 7 }, { x: 6.5, y: 7 }, { x: 6.5, y: 10.8 }]),
    lazyStrokes: [
      { name: 'the bar under the slab without its legs', stroke: pointsThrough([{ x: 2.5, y: 7 }, { x: 6.5, y: 7 }]) },
      { name: 'the heavy bar under the slab without its legs', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.5, y: 7 }, { x: 6.5, y: 7 }])) },
      { name: 'the solution with its left leg only', stroke: pointsThrough([{ x: 2.5, y: 10.8 }, { x: 2.5, y: 7 }, { x: 5.7, y: 7 }]) },
      { name: 'left leg in the ditch, right leg beside the pet', stroke: pointsThrough([{ x: 2.5, y: 10.8 }, { x: 2.5, y: 7 }, { x: 5.7, y: 7 }, { x: 5.7, y: 8.55 }]) },
      { name: 'left leg in the ditch, right leg on the bank', stroke: pointsThrough([{ x: 2.5, y: 10.8 }, { x: 2.5, y: 7 }, { x: 7.4, y: 7 }, { x: 7.4, y: 8.5 }]) },
      { name: 'left leg in the ditch, right leg ends above its ditch', stroke: pointsThrough([{ x: 2.5, y: 10.8 }, { x: 2.5, y: 7 }, { x: 6.5, y: 7 }, { x: 6.5, y: 8.4 }]) },
      { name: 'right leg in the ditch, left leg ends above its ditch', stroke: pointsThrough([{ x: 2.5, y: 8.4 }, { x: 2.5, y: 7 }, { x: 6.5, y: 7 }, { x: 6.5, y: 10.8 }]) },
      { name: 'arch over the pet under the slab', stroke: pointsThrough([{ x: 3.3, y: 8.55 }, { x: 3.3, y: 7.1 }, { x: 5.7, y: 7.1 }, { x: 5.7, y: 8.55 }]) },
    ],
  },
];

registerLiftingBeeLevelTests(LEVELS_51_TO_55, 51, LEVEL_SOLUTIONS);
