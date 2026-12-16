import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

// The longest a holder may take: starting the browser container on a machine that has yet to pull
// its image.
const LOCK_TIMEOUT_MS = 600_000;

/** Runs `critical` while no other process holds `name`, a directory in the system's temp folder,
 * since `mkdir` succeeds for one caller alone. A lock whose holder has exited, or older than any
 * holder could take, is one a killed run left behind. */
export async function withLock<T>(name: string, critical: () => Promise<T>): Promise<T> {
  const lock = join(tmpdir(), name);
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  for (;;) {
    try {
      await mkdir(lock);
      await writeFile(join(lock, 'pid'), String(process.pid));
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const held = await stat(lock).catch(() => undefined);
      if (
        held !== undefined &&
        (Date.now() - held.mtimeMs > LOCK_TIMEOUT_MS || (await holderExited(lock)))
      ) {
        await rm(lock, { recursive: true, force: true });
      } else if (Date.now() > deadline) {
        throw new Error(`Another run held ${lock} for too long. Delete it if no run is going.`);
      } else {
        await sleep(250);
      }
    }
  }
  try {
    return await critical();
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

// A lock without its holder's ID yet is one being taken this moment.
async function holderExited(lock: string): Promise<boolean> {
  const pid = Number(await readFile(join(lock, 'pid'), 'utf8').catch(() => ''));
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    // Signal 0 only asks whether the process exists.
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ESRCH';
  }
}
