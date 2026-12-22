// The launchd agent that keeps `pnpm start` running on macOS, for someone who won't keep a terminal
// open. `scripts/launch-agent.ts` fills in this machine's paths at install time, so the plist is
// never committed: every path in it is absolute, and most sit under the home folder.

// The repo's old name. Installed agents go by this label, so changing it would make their next
// self-update fail at its restart.
export const LAUNCH_AGENT_LABEL = 'local.anki-hebrew-card-creation';
export const SELF_UPDATE_LABEL = `${LAUNCH_AGENT_LABEL}.self-update`;

export type LaunchAgent = {
  label: string;
  workingDirectory: string;
  /** The directory holding `node` and `pnpm`. */
  nodeBin: string;
  logFile: string;
};

function escapeXml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** The plist for a user agent that runs `pnpm start` at login, and again whenever it exits. */
export function launchAgentPlist({
  label,
  workingDirectory,
  nodeBin,
  logFile,
}: LaunchAgent): string {
  const [labelXml, directoryXml, binXml, logXml] = [label, workingDirectory, nodeBin, logFile].map(
    escapeXml,
  );
  // launchd starts an agent with almost no PATH. `pnpm start` runs its command through `/bin/sh`,
  // which needs `nodeBin` to find `node`, and the system's own directories.
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${labelXml}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${binXml}/pnpm</string>
    <string>start</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${directoryXml}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${binXml}:/usr/bin:/bin</string>
  </dict>
  <key>StandardOutPath</key>
  <string>${logXml}</string>
  <key>StandardErrorPath</key>
  <string>${logXml}</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
</dict>
</plist>
`;
}

/**
 * The plist for a user agent that runs `pnpm run self-update` once a day at 04:00. If the Mac is
 * asleep then, launchd runs it once on wake rather than skipping the day. `Background` and
 * `LowPriorityIO` keep a rebuild from slowing whatever the human is doing. A day is often enough
 * because the check itself is one `git fetch`; a rebuild happens only when there is something new.
 */
export function selfUpdatePlist({
  label,
  workingDirectory,
  nodeBin,
  logFile,
}: LaunchAgent): string {
  const [labelXml, directoryXml, binXml, logXml] = [label, workingDirectory, nodeBin, logFile].map(
    escapeXml,
  );
  // `git` lives in /usr/bin, so the same PATH as the server's agent is enough.
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${labelXml}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${binXml}/pnpm</string>
    <string>run</string>
    <string>self-update</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${directoryXml}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${binXml}:/usr/bin:/bin</string>
  </dict>
  <key>StandardOutPath</key>
  <string>${logXml}</string>
  <key>StandardErrorPath</key>
  <string>${logXml}</string>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>4</integer>
    <key>Minute</key>
    <integer>0</integer>
  </dict>
  <key>ProcessType</key>
  <string>Background</string>
  <key>LowPriorityIO</key>
  <true/>
</dict>
</plist>
`;
}
