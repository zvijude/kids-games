// Loads the rules of the bridge game (bridge-game/, without the picture) into the tools of this folder.
//
// Everything becomes one temporary JavaScript file, because worker threads need a file to load and because the numbers
// of the game can be replaced on the way into it. The file is removed when the process ends.
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const gameDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY_FILE = path.join(gameDirectory, 'entry-of-the-tools.ts');
const ENTRY_CODE = `
  export * from './bridge-scene/bridge-layout';
  export * from './bridge-scene/bridge-world-view';
  export * from './bridge-game/bridge-acceptance';
  export * from './bridge-game/bridge-simulation';
  export * from './bridge-game/bridge-stage-plan';
  export * from './bridge-game/game-step';
  export * from './bridge-game/scripted-players';
  export * from './bridge-game/zombie-rules';
`;
/** The game itself has no use for these outside their file, so the file does not export them. */
const STAGE_TABLE_EXPORT = '\nexport { PLAIN_STAGE, STAGE_STRENGTHS };\n';

/**
 * Returns the address of the file to import. `constantsText` replaces constants of the game:
 * 'FREEZE_SECONDS=3,ARMOUR_BULLETS=5'. Only what is declared as `const NAME = value;` in one line can be replaced.
 */
export async function bundleBridgeGame(constantsText = '') {
  const values = readConstants(constantsText);
  const replacedNames = new Set();
  // rolldown comes with vite and is no dependency of the project itself, so it is looked for from where vite is.
  const rolldownFile = createRequire(import.meta.resolve('vite')).resolve('rolldown');
  const { rolldown } = await import(pathToFileURL(rolldownFile).href);
  const bundle = await rolldown({
    input: ENTRY_FILE,
    plugins: [
      {
        name: 'bridge-game-for-the-tools',
        resolveId: (id) => (id === ENTRY_FILE ? ENTRY_FILE : null),
        load: (id) => (id === ENTRY_FILE ? ENTRY_CODE : null),
        transform(code, id) {
          let replaced = id.endsWith('bridge-stage-plan.ts') ? code + STAGE_TABLE_EXPORT : code;
          for (const [name, value] of values) {
            const declaration = new RegExp(`^((?:export )?const ${name}(?:: [^=\\n]+)?) = .*;$`, 'm');
            if (!declaration.test(replaced)) continue;
            replaced = replaced.replace(declaration, (_, beforeValue) => `${beforeValue} = ${value};`);
            replacedNames.add(name);
          }
          return replaced;
        },
      },
    ],
  });
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'bridge-game-'));
  process.on('exit', () => rmSync(temporaryDirectory, { recursive: true, force: true }));
  // Without these, a stop from outside would end the process without its 'exit' event.
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));
  const bundleFile = path.join(temporaryDirectory, 'bridge-game.mjs');
  await bundle.write({ file: bundleFile, format: 'esm' });
  for (const name of values.keys()) {
    if (!replacedNames.has(name)) throw new Error(`No file of the game has a line "const ${name} = value;"`);
  }
  return pathToFileURL(bundleFile).href;
}

function readConstants(constantsText) {
  const values = new Map();
  // A value may hold commas of its own, as in WAVE_SIZE_FACTOR={low:0.3,high:2}.
  for (const part of constantsText === '' ? [] : constantsText.split(/,(?=[A-Z][A-Z0-9_]*=)/)) {
    const [, name, value] = /^([A-Z][A-Z0-9_]*)=(.+)$/.exec(part) ?? [];
    if (name === undefined) throw new Error(`Not a constant like FREEZE_SECONDS=3: ${part}`);
    values.set(name, value);
  }
  return values;
}
