// What can go wrong. The web part sends the code to the page, and the commands and the tools say it with a text.
export class Problem extends Error {
  // `details` can hold `folder`, `place` (the folder as the user knows it), `name` of a file, `path` of the config,
  // and `reason`.
  constructor(code, details = {}) {
    super(code, { cause: details.cause });
    this.code = code;
    this.details = details;
  }
}

const TEXTS = {
  config: ({ path, reason }) => `The config ${path} cannot be used: ${reason}. No other folder is used in its place, and nothing was created.`,
  'not-mounted': () => 'No folder is mounted into the container, so there is no bookmark file. Start the container again with the bookmark folder of the computer mounted at /data.',
  gone: ({ place }) => `The bookmark folder ${place} does not exist. It was moved or deleted. Nothing was created.`,
  'no-file': ({ place }) => `The folder ${place} holds no bookmarks.jsonl. Nothing was created.`,
  link: ({ place, name }) => `${name} in ${place} is a link to another file. The program does not open a link.`,
  'not-readable': ({ place }) => `The bookmark file in ${place} cannot be read.`,
  busy: ({ place }) => `Another program blocks the bookmark file in ${place}. The change is not saved. Try it again later.`,
  'not-saved': ({ place, cause }) => `The change is not saved in ${place}${cause ? `: ${cause.message}` : ''}. The old file is complete.`,
  relative: ({ place }) => `"${place}" is not a full path.`,
  missing: ({ place }) => `The folder ${place} does not exist.`,
  'not-a-folder': ({ place }) => `${place} is not a folder.`,
  'not-writable': ({ place }) => `The program cannot write in the folder ${place}.`,
  app: ({ place }) => `The folder ${place} touches the folder of the app. An update replaces that folder.`,
  wrong: ({ reason }) => reason,
};

export function explain(error) {
  if (!(error instanceof Problem)) return error.message;
  const details = { ...error.details, place: error.details.place ?? error.details.folder };
  return TEXTS[error.code]?.(details) ?? error.code;
}
