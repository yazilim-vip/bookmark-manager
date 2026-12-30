// Makes a release from the commit that is checked out:
//
//   node scripts/release.mjs <folder>            writes the package and the notes into the folder, without the network
//   node scripts/release.mjs <folder> --publish  also makes the tag and the release on GitHub, with the program gh
//
// The workflow release.yml runs the second one. Every file comes from the commit and not from the working folder, so
// the package, its version, the notes, and the tag always belong together.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const run = (program, ...args) => execFileSync(program, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

// The part of the changelog below the heading of this version.
export function notesOf(changelog, version) {
  const part = changelog.split(/^## /m).slice(1).find((text) => text.split('\n', 1)[0].trim() === `v${version}`);
  const notes = part?.slice(part.indexOf('\n')).trim();
  if (!notes) throw new Error(`CHANGELOG.md has no notes for v${version}. Add them below the heading "## v${version}".`);
  return `${notes}\n`;
}

export function prepare(folder) {
  const version = run('git', 'show', 'HEAD:app/version.txt').trim();
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`app/version.txt holds no version: ${version}`);
  const notes = notesOf(run('git', 'show', 'HEAD:CHANGELOG.md'), version);
  mkdirSync(folder, { recursive: true });
  const made = { tag: `v${version}`, commit: run('git', 'rev-parse', 'HEAD').trim(), zip: join(resolve(folder), 'bookmark-manager.zip'), notes: join(resolve(folder), 'notes.md') };
  writeFileSync(made.notes, notes);
  // autocrlf would change the ends of the lines on Windows.
  run('git', '-c', 'core.autocrlf=false', 'archive', '--format=zip', `--output=${made.zip}`, 'HEAD', 'app');
  return made;
}

// gh fills {owner} and {repo}. An error of gh stops the script, so a failed question never counts as "no release".
export function publish({ tag, commit, zip, notes }, gh = (...args) => run('gh', ...args)) {
  const lines = (...args) => gh('api', '--paginate', ...args).split('\n');
  if (lines('repos/{owner}/{repo}/releases', '--jq', '.[].tag_name').includes(tag)) {
    throw new Error(`The release ${tag} exists already. Raise the version in app/version.txt first.`);
  }
  // gh would take a tag that exists as it is, also when it names another commit.
  if (lines(`repos/{owner}/{repo}/git/matching-refs/tags/${tag}`, '--jq', '.[].ref').includes(`refs/tags/${tag}`)) {
    throw new Error(`The tag ${tag} exists already, without a release. Look at it, and remove it when it is wrong.`);
  }
  return gh('release', 'create', tag, zip, '--target', commit, '--title', tag, '--notes-file', notes).trim();
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder, option] = process.argv.slice(2);
  try {
    if (!folder || folder.startsWith('--') || (option && option !== '--publish')) throw new Error('Use: node scripts/release.mjs <folder> [--publish]');
    const made = prepare(folder);
    console.log(`${made.tag} from ${made.commit}: ${made.zip}`);
    if (option) console.log(publish(made));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
