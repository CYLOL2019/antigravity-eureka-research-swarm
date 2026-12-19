import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';

import { rebaseOntoProjectRoot } from '../plugin/hooks/lib-portal-renderer.mjs';
import { isTrustedSystemSymlink } from '../plugin/hooks/lib-swarm-scope.mjs';

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmrf(target) {
  try {
    fs.rmSync(target, { recursive: true, force: true, maxRetries: 4, retryDelay: 60 });
  } catch {
    /* ignore */
  }
}

function trySymlinkDir(target, linkPath) {
  try {
    fs.symlinkSync(target, linkPath, process.platform === 'win32' ? 'junction' : 'dir');
    return true;
  } catch {
    return false;
  }
}

const RUNS_AS_ROOT = typeof process.getuid === 'function' && process.getuid() === 0;

test('T288. [v2.8.2 Trusted OS Symlinks] isTrustedSystemSymlink accepts root-owned OS links (macOS /var, usr-merged /bin) only for non-root POSIX processes and always rejects user-planted links', () => {
  const sb = makeTmpDir('eureka-t288-');
  try {
    // A link the current user can create is never trusted, whoever runs the test.
    const realDir = path.join(sb, 'real');
    fs.mkdirSync(realDir);
    const userLink = path.join(sb, 'user-link');
    if (trySymlinkDir(realDir, userLink)) {
      assert.equal(isTrustedSystemSymlink(userLink), false);
      assert.equal(isTrustedSystemSymlink(userLink, fs.lstatSync(userLink)), false);
    }

    // Plain directories and missing paths are not "trusted symlinks".
    assert.equal(isTrustedSystemSymlink(realDir), false);
    assert.equal(isTrustedSystemSymlink(path.join(sb, 'does-not-exist')), false);

    if (process.platform === 'win32') return;

    // Root-owned links that sit directly in a root-owned, non-writable `/`.
    const systemLinks = ['/var', '/tmp', '/etc', '/bin', '/sbin', '/lib'].filter((p) => {
      try {
        const st = fs.lstatSync(p);
        const rootSt = fs.lstatSync('/');
        return st.isSymbolicLink() && st.uid === 0 && rootSt.uid === 0 && (rootSt.mode & 0o022) === 0;
      } catch {
        return false;
      }
    });
    for (const linkPath of systemLinks) {
      // Root could have planted any root-owned link, so nothing is trusted when running as root.
      assert.equal(isTrustedSystemSymlink(linkPath), !RUNS_AS_ROOT, `unexpected trust decision for ${linkPath}`);
    }
  } finally {
    rmrf(sb);
  }
});

test('T289. [v2.8.2 Same Directory, Two Spellings] rebaseOntoProjectRoot maps targets reached via an alias (macOS /private/var, Windows 8.3 short names) back under the project root and never lets a real escape through', (t) => {
  const sb = makeTmpDir('eureka-t289-');
  try {
    const realParent = path.join(sb, 'real');
    const projectReal = path.join(realParent, 'proj');
    const outsideReal = path.join(realParent, 'other');
    fs.mkdirSync(path.join(projectReal, 'work', 'deliverables'), { recursive: true });
    fs.mkdirSync(outsideReal, { recursive: true });

    // 1. Already inside (same spelling): unchanged.
    const inside = path.join(projectReal, 'work', 'deliverables', 'explore.html');
    assert.equal(rebaseOntoProjectRoot(projectReal, inside), inside);

    // 2. Genuinely outside: unchanged, so callers' OUTSIDE_PORTAL_ROOT guard still fires.
    const outside = path.join(outsideReal, 'explore.html');
    assert.equal(rebaseOntoProjectRoot(projectReal, outside), outside);

    const aliasParent = path.join(sb, 'alias');
    if (!trySymlinkDir(realParent, aliasParent)) {
      t.diagnostic('symlink/junction creation not permitted here; alias cases skipped');
      return;
    }
    const projectAlias = path.join(aliasParent, 'proj');

    // 3. Root spelled via the alias, target spelled via the real path (macOS /var vs /private/var).
    assert.equal(
      rebaseOntoProjectRoot(projectAlias, path.join(projectReal, 'work', 'deliverables', 'paper-kit', 'results', 'explore.html')),
      path.join(projectAlias, 'work', 'deliverables', 'paper-kit', 'results', 'explore.html')
    );

    // 4. The reverse direction (Windows: root as RUNNER~1, target as runneradmin, or vice versa).
    assert.equal(
      rebaseOntoProjectRoot(projectReal, path.join(projectAlias, 'work', 'deliverables', 'explore.html')),
      path.join(projectReal, 'work', 'deliverables', 'explore.html')
    );

    // 5. An alias that really points outside the project is left alone.
    const escape = path.join(aliasParent, 'other', 'explore.html');
    assert.equal(rebaseOntoProjectRoot(projectReal, escape), escape);
  } finally {
    rmrf(sb);
  }
});
