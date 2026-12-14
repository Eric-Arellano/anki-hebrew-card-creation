import { describe, expect, test } from 'vitest';
import { launchAgentPlist, selfUpdatePlist } from './launch-agent.ts';

describe('launchAgentPlist', () => {
  test('runs pnpm start from the clone, logging to one file', () => {
    const plist = launchAgentPlist({
      label: 'local.example',
      workingDirectory: '/opt/example/clone',
      nodeBin: '/opt/example/node/bin',
      logFile: '/opt/example/logs/example.log',
    });

    expect(plist).toEqual(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>local.example</string>
  <key>ProgramArguments</key>
  <array>
    <string>/opt/example/node/bin/pnpm</string>
    <string>start</string>
  </array>
  <key>WorkingDirectory</key>
  <string>/opt/example/clone</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/example/node/bin:/usr/bin:/bin</string>
  </dict>
  <key>StandardOutPath</key>
  <string>/opt/example/logs/example.log</string>
  <key>StandardErrorPath</key>
  <string>/opt/example/logs/example.log</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
</dict>
</plist>
`);
  });

  test('escapes a path that holds XML markup', () => {
    const plist = launchAgentPlist({
      label: 'local.example',
      workingDirectory: '/opt/example/Tom & <Jerry>',
      nodeBin: '/opt/example/node/bin',
      logFile: '/opt/example/logs/example.log',
    });

    expect(plist).toContain('<string>/opt/example/Tom &amp; &lt;Jerry&gt;</string>');
    expect(plist).not.toContain('Tom & <Jerry>');
  });
});

describe('selfUpdatePlist', () => {
  const plist = selfUpdatePlist({
    label: 'local.example.self-update',
    workingDirectory: '/opt/example/clone',
    nodeBin: '/opt/example/node/bin',
    logFile: '/opt/example/logs/example.log',
  });

  test('runs pnpm run self-update daily, not at load or on exit', () => {
    expect(plist).toContain('<string>run</string>\n    <string>self-update</string>');
    expect(plist).toContain('<key>StartCalendarInterval</key>');
    expect(plist).not.toContain('RunAtLoad');
    expect(plist).not.toContain('KeepAlive');
  });

  test('runs at low priority', () => {
    expect(plist).toContain('<key>ProcessType</key>\n  <string>Background</string>');
    expect(plist).toContain('<key>LowPriorityIO</key>\n  <true/>');
  });
});
