// The command line options of the tools in this folder: --name=value, or --name alone.

/** A Map from name to value, where --name alone has the value ''. Stops at an option that is not in `knownNames`. */
export function readToolOptions(commandArguments, knownNames) {
  const options = new Map();
  for (const argument of commandArguments) {
    const [, name, value = ''] = /^--([^=]+)(?:=(.*))?$/s.exec(argument) ?? [];
    if (!knownNames.includes(name)) {
      throw new Error(`Unknown option ${argument}. The options are: ${knownNames.map((known) => `--${known}`).join(' ')}`);
    }
    options.set(name, value);
  }
  return options;
}

/** '4-6,9' is [4, 5, 6, 9]. */
export function readNumberList(text) {
  return text.split(',').flatMap((part) => {
    const [, firstText, lastText = firstText] = /^(\d+)(?:-(\d+))?$/.exec(part) ?? [];
    const first = Number(firstText);
    const last = Number(lastText);
    if (!(first >= 1 && last >= first)) throw new Error(`Not a list of whole numbers from 1 up like 4-6,9: ${text}`);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  });
}

/** The stages that --stages names, or all the `stageCount` rows of STAGE_STRENGTHS when it is not given. */
export function readStageNumbers(text, stageCount) {
  const stageNumbers = readNumberList(text ?? `1-${stageCount}`);
  for (const stageNumber of stageNumbers) {
    if (stageNumber > stageCount) throw new Error(`No stage ${stageNumber}: STAGE_STRENGTHS has ${stageCount} rows`);
  }
  return stageNumbers;
}
