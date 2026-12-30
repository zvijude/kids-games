const DEFAULT_ZOMBIES = 500;
const MAX_ZOMBIES = 3000;
const DEFAULT_SQUAD_X = 0.35;

/** What the address of the page asks of the scene: `?look&zombies=800&seconds=9&squadX=4.6`. */
export type SceneRequest = {
  zombieCount: number;
  squadX: number;
  /** The moment to freeze at, for pictures; null when the scene runs. */
  frozenSeconds: number | null;
};

export function readSceneRequest(search: string): SceneRequest {
  const parameters = new URLSearchParams(search);
  const seconds = readNumber(parameters, 'seconds');
  return {
    zombieCount: Math.round(Math.min(MAX_ZOMBIES, Math.max(1, readNumber(parameters, 'zombies') ?? DEFAULT_ZOMBIES))),
    squadX: readNumber(parameters, 'squadX') ?? DEFAULT_SQUAD_X,
    frozenSeconds: seconds === null ? null : Math.max(0, seconds),
  };
}

function readNumber(parameters: URLSearchParams, name: string): number | null {
  const text = parameters.get(name);
  if (text === null || text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}
