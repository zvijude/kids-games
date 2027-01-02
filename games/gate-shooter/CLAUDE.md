# Extending gate-shooter (bosses, stages, enemies, power-ups, panels)

What building the three bosses, the seven new things and the ten stages taught. Start a new boss, stage or challenge from here. General lessons for every game are in the skill `build-game`. In the code a gate is called "panel".

## Order of work

1. Rules, with a plain look, in no real stage. Seeded runs must stay identical (`tools/compare-seeded-runs.mjs`), so this step cannot break the balance.
2. Stages and balance. Touches `bridge-stage-plan.ts` and `scripted-players.ts`, and their tests.
3. Look and pictures. Touches `bridge-scene/`. No rule and no number of the balance changes: the seeded runs are identical again.

Several new things go through each step together: every step has a fixed cost (install, suite, measuring, pictures). Before a plan is written, its numbers (how long a boss holds the road, when a container breaks) are measured by the tools or read in the code and not estimated: a wrong estimate in a brief cost rounds of tuning.

## Tools (`tools/`, each has its usage at the top)

Never write another measuring script in a scratch folder: each of these was rewritten three to five times before it was kept here. What is missing is added to them.

- `measure-win-rates.mjs`: win rates of the scripted players by stage and seed, how long he is at the highest power, how crowded the picture is and which bosses attacked, with stage numbers and constants overridden without editing files, and a random search over one stage.
- `compare-seeded-runs.mjs`: proves that a change left the runs of the stages alone. Write the file before the first edit.
- `find-picture-moments.mjs`: the second at which each thing is best seen, as the picture tool plays. Moments move with every balance change, so it runs after the last one.
- `take-scene-screenshots.mjs`: headless pictures; `--shots` takes a list in one run, can set a state by hand that the good player never reaches and can cut out one part of the screen, and a contact sheet shows them in one look.
- `count-graphics-builds.mjs`: plays whole stages with the real renderer and lists every program and texture that was built after the first frame. None is allowed. Three layouts of all ten stages take ten minutes, so it runs in the background.
- `play-real-page.mjs`: plays the game as it opens on a phone, by real touch events, and stops when something else happens than a win through the clearing, the next stage, a loss after the last boss fell, the same stage again, and a page opened again at the saved stage. It leaves a picture of each and takes three to five minutes. It runs alone: on a busy machine the finger comes late.
- `headless-page.mjs` is no tool but what the last three share: a page of the local source in a browser with no window.

A page is played close to real time on the server only when one frame in 25 is really drawn. In it a layout is fixed by the seed given to `StageSession` and never by a constant `Math.random` in the page: three.js makes its ids from it, and the soldier comes out black.

Balance with these and run `pnpm exec vitest run` on the changed stage's `bridge-acceptance-stage-N.test.ts` and on `bridge-stage-plan.test.ts` when a candidate is chosen, before the whole suite: a search does not run the tests of the plan. The suite takes minutes, several times longer on a busy machine, so it runs once at the end, in the background. A test that failed on its time limit under load says nothing about the rules. Always `pnpm exec`, since `npx` fails here.

## Where a new thing goes

Type errors lead to most places. These give no error when forgotten:

- **Boss kind**: `BOSS_CAPACITY` (the warm-up world holds one of each kind at once, so a fourth kind needs a fourth place); the `else` in `advanceBosses` (`boss-rules.ts`) and in `poseBoss` (`boss-figures.ts`), which silently make an unknown kind a brute; `BOSS_KINDS` in `bridge-picture-request.ts`. Its rules go in a file of their own like `charger-rules.ts`, with its numbers on top. Its time on the road goes in `BOSS_APPROACHES`, held to the rules by a test in `boss-rules.test.ts`. A new cause of loss needs its line in `stage-flow.ts`.
- **Cargo of a container**: `CONTAINER_CAPACITY` (again one of each in the warm-up world); `holdsHordeBack` in `scripted-players.ts`.
- **Zombie kind**: its share in `StageStrength` and `giveKindsToZombies`; its health and armour in `zombie-rules.ts`; it stands in a freeze and falls to the bomb; its arrival in `secondsToArrival`; the warm-up world; `zombie-horde.ts` draws every zombie as a knot of eight (`PICTURES_PER_ZOMBIE`), so one that must read as a single figure is skipped there and drawn by its own file.
- **Panel kind**: `PANELS` in the warm-up world; a row of two halves takes two of `PANEL_CAPACITY`; what it does to the power does not go through `losePower`, which the barrier stops. At the highest power every kind is hidden (`hideOrShowPanels`): `visible` is 0 and the panel still comes down the road, so whoever asks whether a panel was taken or is gone looks at `isOnRoad` or at its place, and not at `visible` alone.
- **Anything that moves**: its previous place in `PreviousPlaces`, written also at birth, and a line in `readAt` (`drawn-world-view.ts`). An age that can stand still (freeze, a standing boss) is blended as a place, or it trembles at 90 and 120 Hz.
- **Anything that can appear**: `createWarmUpWorldView`, and the list in its test. The list does not prove that nothing is built in the middle of a stage: three.js shares one shadow material between the things of the scene, so their order decides which shadow programs are built, and a new thing can bring a freeze back with the list complete. After every new look, run `count-graphics-builds.mjs`.
- **The scripted good player** learns it with what a person would see and guess, never from the plan. He is the measure, so a thing he does not understand makes the stage look unfair.
- **A lazy player** for each new way to win without reading the road goes into `LAZY_PLAYERS`.

A new stage is a row in `STAGE_STRENGTHS` and a file `bridge-acceptance-stage-N.test.ts`. `STAGES`, `FIRST_STAGES` and the lists of stages with red panels in `bridge-stage-plan.test.ts` and `bridge-acceptance-red-panels.test.ts` name the stages by number and are extended with it. Stages past the last row repeat it and are saved by their number, so whoever already passed the last row would jump over the new ones. Changing the key in `shooter-saved-progress.ts` prevents it and sends every player back to stage 1, so Yehuda is asked first; bringing only those players back to the first new stage is the other way.

## The end of a stage

The death of the last boss is an event (`beginClearingRoad`) and not the win: from then on nobody enters, whoever is beyond the edge of the screen is gone, and the stage is won in the step in which the last zombie in sight is dead. Until then everything goes on as before, and he can still lose. The win is asked once, at the end of a step, so a zombie that takes his last level loses him the stage even when it was the last one. A test that needs a stage to go on plans no boss: such a stage never ends.

## The road, the camera and the speeds

They are one thing. `SEEN_FAR_Z` follows from the camera, `HIDDEN_FAR_Z` lies just beyond it, and a test holds the time from there to the soldier (`arrival-times.test.ts`: 15 seconds for a zombie, 30 for a boss). After a change of the camera:

- A boss that stands stands where its head and its health bar are under the bar of the screen: the thrower, the tallest, no farther than 26 units. The stands then change `BOSS_APPROACHES`, and the guesses of the good player in `scripted-players.ts`.
- The crowd is made of pictures taken at the angles `ELEVATIONS` (`zombie-horde.ts`, `runner-figures.ts`), which have to cover the angles at which the camera now sees the road.
- A boss walks faster than a container, or the container behind it catches it.
- A faster horde needs deeper waves (`WAVE_DEPTH_PER_ZOMBIE`, `CLUMP_REACH`) to leave the same seconds to shoot each of them: waves of the old depth at the new speed lost the good player more stages.
- A place that a test writes as a number is a place on the old road. In a new test it is counted from `HIDDEN_FAR_Z` or `SEEN_FAR_Z` when it means "not entered yet" or "not seen yet".

## What makes a boss or a challenge good here

- Every attack is marked on the road before it hits, by a mark that does not move once shown and stays long enough for `createSlowChildPlayer`. It aims at where the soldier is heading (`expectedSoldierX`): an attack on where he stands misses whoever just keeps moving.
- A thing matters only if ignoring it costs wins. Each gets a good player who ignores exactly that (`createMarkIgnoringPlayer`, `createColourBlindPlayer`) and has to win clearly less. A lazy player who loses anyway proves nothing about it.
- A new kind is met alone, one new thing in a stage, and comes again later. A rule and its opposite alternate: a challenge, then a help.
- A new thing must come into reach before the good player usually wins, in all played seeds.
- A charge takes all the power a soldier starts with, so gates come before the first one.

## Balance: what works and what does not

- The health of the last boss is what beats the strongest lazy players, those that go through every gate and sweep between; past a point it hurts the good player as much. Fewer zombies in `lastWave` and a slower walk give the good player back what that health costs him.
- When the road or the speeds change, the fire comes first: with half more damage in a second (`SHOT_INTERVAL_SECONDS`, `BULLET_DAMAGE_BY_POWER`) the waves stayed at their full size at 1.4 times the walking speed. What was counted in shots or in damage follows it in the same change: hits of containers, `HITS_PER_PANEL_NUMBER`, `RUNNER_HEALTH`, `HELICOPTER_BOSS_DAMAGE`, health of bosses. The interval stays a whole number of steps, with the minigun too.
- A boss can die before it does anything, and no win rate shows it: `measure-win-rates.mjs` prints the wins in which each boss attacked. The first of two bosses gets health until it attacks in about half of the wins or more, and the last one pays for it with some of its own. In a fifth to two fifths of the layouts of stages 2, 6, 7, 8 and 10 it still dies first.
- On the short road a boss stands for a few seconds and no longer for half a minute, so whoever ignores the marks (`createMarkIgnoringPlayer`) wins almost as often as the good player.
- How many zombies are on the road follows from its length and the walking speed, and hardly from `lastWave`. How full it looks is the work of the renderer: see "Look".
- The gap between two bosses is measured between the starts of their attacks (`secondsBetweenBosses`), since each kind holds the road for another length of time.
- How often gates come is `panelPauseFactor` of each stage, times pauses of 12 to 16 seconds, and `mostRowsInBurst`, how many come together. Shorter pauses help the good player more than the lazy ones. A gate is in sight for 10 seconds only, so bursts of up to three rows leave the lane empty between them. To make him grow slower, fewer rows come together and fewer of them are shootable (`burstsPerShootablePanel`), and the pauses stay short: in stage 10 long pauses (1.65) kept the lane empty for 68% of the stage, and single gates with pauses of 0.73 for 41%, with the same time at the highest power. Tests hold both the share without a gate and the longest wait for one; `measure-win-rates.mjs` prints them.
- "grows 5 s then fights" is the lazy player that gains from every lesson. It reads the road as the good player does, so whatever he learns it learns too: after each change of `createReadingPlayer` it is measured first.
- Power is near its top late in a stage, so what changes power (red, shootable panels) matters in the first 40 seconds. No shootable panel in the first burst: whoever waits there fills it without deciding.
- A cargo that stops or kills the horde breaks last of three containers, or it is spent on an empty road. Two containers need about 8 s between them, and never two of one cargo at once.
- The stage cannot be made to leak a little: about 300 combinations were tried, and either nothing gets through or several arrive together and the stage is lost. Single losses come from runners and attacks, not from waves. When some ten rounds of search do not reach a target, it is reported and not searched further.
- Stages that are not being changed do not change: new draws from the plan's random come after the old ones, and only in stages that have the new thing.
- Twenty seeds are noisy (a tiny change moves a rate by up to 0.15). A candidate is chosen on other seeds too (21-100), and a stage that stands exactly on a limit is fragile. On 2027-01-02 none did in seeds 1-20 or 21-100; the nearest was stage 4 (good, 0.925 in seeds 21-100).
- A stage that holds the most new things is balanced first.

## Look: what cost rounds

- The first plain look of a new thing is photographed at phone size, in a dense wave, before it is polished: armour, runner and barrier were all but invisible there and were made again from nothing.
- A thing is seen in the horde by size, height and another main colour and not by detail. Colours are chosen by the distance measure in `soldier-look-by-power.test.ts` and not by eye.
- The colours of the soldier are one ladder from dark blue to gold, decided by Yehuda: the order is what tells which of two is the stronger, so the hue goes one way through all ten, and neighbours may be as near as 0.08. The first colours were the farthest from each other that could be found, and nobody could tell from them who is stronger. The ladder passes through most hues, so a new enemy, gate or boss is the one that looks for a free colour (red, pink, brown, violet and dark grey-blue are taken too).
- After a change of the road or the speeds, the crowd is compared with the old pictures: the short road left a quarter of the zombies in sight, and eight drawn for each, not four, brought the carpet back with no change of a rule. More for each go behind it and not to its sides, or bullets are seen going through them.
- What is drawn for each shot is shorter than the time between two shots (`FLASH_SECONDS`, `RECOIL_SECONDS`), and a tracer shorter than the way between two bullets of the minigun (`TRACER_LENGTH`): a faster fire turned the minigun into one line until they followed it.
- The body of the soldier hides what is low and right before him; a mark is drawn over the road, under the soldier, and is checked behind a panel and between the legs of the horde.
- Every kind of boss is told apart by its outline alone, is larger than the soldier at his highest power, and has its own height for the health bar.
- One texture and one material for each kind, made at the start, never for each place in a list.

## Keeping this file true

When a round of work here ends, what it taught is written above: by sharpening a line, or as a new one under its heading. A lesson that holds for every game goes to the skill `build-game` and not here. A line that the code no longer bears out is corrected in the change that made it false.
