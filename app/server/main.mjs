// The local program of the app: `node main.mjs <command>`. It needs Node.js and no package.
// This file looks at the version before it loads another one, because an old Node.js cannot read those.
const NEEDED = 22;

if (Number(process.versions.node.split('.')[0]) < NEEDED) {
  console.error(`Bookmark Manager needs Node.js ${NEEDED} or later. This is ${process.versions.node}: ${process.execPath}`);
  process.exitCode = 1;
} else {
  import('./commands.mjs').then(({ run }) => run(process.argv.slice(2))).then((code) => { process.exitCode = code; });
}
