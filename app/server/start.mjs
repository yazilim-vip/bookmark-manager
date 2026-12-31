// The entry that starts the web part with the session of the user. The program only prints it and never writes it.
// `command` is a list: the program and its arguments. Each system has its own rules for a character such as `&`.
import { posix, win32 } from 'node:path';

const LABEL = 'vip.yazilim.bookmark-manager', UNIT = 'bookmark-manager.service';

export function launchAgent(command) {
  const signs = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
  const text = (value) => `<string>${value.replace(/[&<>]/g, (sign) => signs[sign])}</string>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  ${text(LABEL)}
  <key>ProgramArguments</key>
  <array>
${command.map((part) => `    ${text(part)}`).join('\n')}
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <dict>
    <key>SuccessfulExit</key>
    <false/>
  </dict>
  <key>ThrottleInterval</key>
  <integer>30</integer>
</dict>
</plist>
`;
}

// systemd replaces `%` in each part, and `$` in each part after the first one.
export function systemdUnit(command) {
  const parts = command.map((part, i) => {
    const text = part.replace(/[\\"]/g, '\\$&').replaceAll('\n', '\\n').replaceAll('%', '%%');
    return `"${i ? text.replaceAll('$', '$$$$') : text}"`;
  });
  return `[Unit]
Description=Bookmark Manager

[Service]
ExecStart=${parts.join(' ')}
Restart=on-failure
RestartSec=30

[Install]
WantedBy=default.target
`;
}

// The first line of `chcp` lets cmd read the next lines as UTF-8. `start` takes the first text in quotes as a title.
export function windowsScript(command) {
  const parts = command.map((part) => `"${part.replaceAll('%', '%%').replace(/\\+$/, '$&$&')}"`);
  return ['@echo off', 'chcp 65001 >nul', `start "Bookmark Manager" /min ${parts.join(' ')}`, ''].join('\r\n');
}

export function startEntry({ platform, env, home, uid, units, command }) {
  if (platform === 'darwin') {
    const path = posix.join(home, 'Library', 'LaunchAgents', `${LABEL}.plist`);
    return {
      path, content: launchAgent(command),
      activate: ['launchctl', 'bootstrap', `gui/${uid}`, path], remove: ['launchctl', 'bootout', `gui/${uid}/${LABEL}`],
    };
  }
  if (platform === 'win32') {
    const roaming = env.APPDATA || win32.join(home, 'AppData', 'Roaming');
    const path = win32.join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Bookmark Manager.cmd');
    // Without a word before the path, cmd removes the quotes around some paths.
    return {
      path, content: windowsScript(command),
      activate: ['cmd.exe', '/d', '/c', 'call', path], remove: ['cmd.exe', '/d', '/c', 'del', path],
    };
  }
  return {
    path: posix.join(units, UNIT), content: systemdUnit(command),
    activate: ['systemctl', '--user', 'enable', '--now', UNIT], remove: ['systemctl', '--user', 'disable', '--now', UNIT],
  };
}
