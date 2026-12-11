// Shared planning-state lock. Assignment writes and claim acquisition both take
// the same backlog lock, so eligibility cannot change between validation and the
// claim write. Lock files carry an owner token; release only removes the lock the
// caller still owns, and stale recovery refuses to remove a lock held by a live
// process on this host.
import {
  mkdirSync, readFileSync, renameSync, statSync, unlinkSync, utimesSync, writeFileSync,
} from 'node:fs';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_STALE_MS = 30_000;
const DEFAULT_TIMEOUT_MS = 2_000;
const lockSleep = new Int32Array(new SharedArrayBuffer(4));

function readMetadata(lock) {
  try {
    return JSON.parse(readFileSync(lock, 'utf8'));
  } catch {
    return null;
  }
}

function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function staleSnapshot(lock, staleMs) {
  let stat;
  try {
    stat = statSync(lock);
  } catch {
    return null;
  }
  if (Date.now() - stat.mtimeMs <= staleMs) return null;
  const metadata = readMetadata(lock);
  // A live process on this host keeps ownership even if its heartbeat is late.
  if (metadata?.hostname === os.hostname() && processAlive(metadata.pid)) return null;
  return { metadata };
}

// Rename is atomic, so only one contender can recover a given lock. The token
// check ensures a lock replaced after the stale check is never removed.
function recoverStale(lock, expected) {
  const before = readMetadata(lock);
  if ((before?.token ?? null) !== (expected.metadata?.token ?? null)) return false;
  const tombstone = `${lock}.stale-${process.pid}-${randomUUID()}`;
  try {
    renameSync(lock, tombstone);
  } catch {
    return false;
  }
  const captured = readMetadata(tombstone);
  if ((captured?.token ?? null) !== (expected.metadata?.token ?? null)) {
    try {
      renameSync(tombstone, lock);
    } catch {
      // Another contender already owns the canonical path.
    }
    return false;
  }
  try {
    unlinkSync(tombstone);
  } catch {
    // The tombstone is already gone.
  }
  return true;
}

export function withFileLock(lockPath, action, {
  timeoutMs = DEFAULT_TIMEOUT_MS,
  staleMs = DEFAULT_STALE_MS,
  busyReason = 'another planning operation is in progress; retry in a moment',
  holdMs = 0,
} = {}) {
  mkdirSync(path.dirname(lockPath), { recursive: true });
  const started = Date.now();
  const token = `${process.pid}-${Date.now()}-${randomUUID()}`;
  for (;;) {
    try {
      writeFileSync(lockPath, JSON.stringify({
        token,
        pid: process.pid,
        hostname: os.hostname(),
        acquiredAt: new Date().toISOString(),
      }), { flag: 'wx' });
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') {
        return { ok: false, reason: `cannot lock planning state: ${error.message}` };
      }
      const stale = staleSnapshot(lockPath, staleMs);
      if (stale) {
        recoverStale(lockPath, stale);
        continue;
      }
      if (Date.now() - started >= timeoutMs) return { ok: false, reason: busyReason };
      Atomics.wait(lockSleep, 0, 0, 25);
    }
  }

  let inode;
  try {
    inode = statSync(lockPath).ino;
  } catch {
    inode = undefined;
  }
  const heartbeat = setInterval(() => {
    try {
      const stat = statSync(lockPath);
      if (inode !== undefined && stat.ino !== inode) {
        clearInterval(heartbeat);
        return;
      }
      if (readMetadata(lockPath)?.token !== token) {
        clearInterval(heartbeat);
        return;
      }
      utimesSync(lockPath, new Date(), new Date());
    } catch {
      clearInterval(heartbeat);
    }
  }, Math.max(1_000, Math.floor(staleMs / 3)));
  heartbeat.unref?.();

  try {
    if (holdMs > 0) Atomics.wait(lockSleep, 0, 0, holdMs);
    return action();
  } finally {
    clearInterval(heartbeat);
    try {
      if (readMetadata(lockPath)?.token === token) unlinkSync(lockPath);
    } catch {
      // The lock was already recovered or removed.
    }
  }
}

export function withPlanLock(file, action, options) {
  return withFileLock(`${file}.lock`, action, options);
}
