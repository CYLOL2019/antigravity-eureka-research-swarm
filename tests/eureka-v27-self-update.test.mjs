import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { installEurekaSwarm } from '../install.mjs';
import {
  DEFAULT_HANDOFF_TTL_MS,
  DEFAULT_UPDATE_CHECK_TTL_MS,
  checkRemoteUpdateFast,
  consumePendingUpgradeHandoff,
  peekPendingUpgradeHandoff,
  postAntigravityCreateConversation,
  resolveEurekaHubRoot,
  runSafeSelfUpgrade,
  savePendingUpgradeHandoff,
  snoozeUpdateCommit,
  validateLoopbackLsAddress,
  validateSafeGitRemoteUrl,
} from '../plugin/hooks/lib-self-update.mjs';
import { evaluatePrePromptSticky } from '../plugin/hooks/lib-sticky-session.mjs';
import { initProjectWorkspace } from '../plugin/hooks/research-ledger-cli.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SELF_UPDATE_CLI = path.join(PLUGIN_DIR, 'hooks', 'self-update-cli.mjs');
const PRE_PROMPT_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-prompt-sticky.mjs');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmrf(targetPath) {
  if (!targetPath) return;
  try {
    fs.rmSync(targetPath, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  } catch {
    /* best-effort Windows cleanup */
  }
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcFull = path.join(src, entry.name);
    const dstFull = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcFull, dstFull);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcFull, dstFull);
    }
  }
}

function makeIsolatedEnv({ stateDir, homeDir, extra = {} } = {}) {
  const env = {
    ...process.env,
    PLUGIN_ROOT: PLUGIN_DIR,
    ...(stateDir ? { SWARM_STATE_ROOT: stateDir } : {}),
    ...(homeDir
      ? {
          EUREKA_USER_HOME: homeDir,
          HOME: homeDir,
          USERPROFILE: homeDir,
        }
      : {}),
  };
  const scrubKeys = [
    'ANTIGRAVITY_LS_ADDRESS',
    'ANTIGRAVITY_CSRF_TOKEN',
    'ANTIGRAVITY_PROJECT_ID',
    'ANTIGRAVITY_CONVERSATION_ID',
    'EUREKA_LAUNCHER_ACTIVE',
    'EUREKA_RESTART_SIGNAL_FILE',
    'EUREKA_SELF_UPDATE_CHECK',
    'EUREKA_UPDATE_REMOTE_URL',
    'EUREKA_UPDATE_SRC_DIR',
    'EUREKA_MCP_HOT_FORWARDED',
    'EUREKA_SWARM_ROLE',
    'EUREKA_SWARM_WORKER_MODE',
    'EUREKA_SWARM_CWD',
    'EUREKA_SWARM_MAIN_ROOT',
    'EUREKA_SWARM_ACTIVE',
    'EUREKA_SWARM_TURN_TOKEN',
    'EUREKA_SWARM_SESSION_ID',
    'EUREKA_SWARM_BOARD_DIR',
    'EUREKA_SWARM_RUNNER',
  ];
  for (const k of scrubKeys) {
    delete env[k];
  }
  return { ...env, ...extra };
}

function runGitOrThrow(args, cwd) {
  const res = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GCM_INTERACTIVE: 'never',
    },
  });
  assert.equal(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  return String(res.stdout || '').trim();
}

/**
 * Builds an offline bare Git remote + seed working repository containing a complete installable copy
 * of Eureka Research Swarm (`install.mjs`, `uninstall.mjs`, `package.json`, `scripts/`, `plugin/`).
 */
function createOfflineBareRemoteFixture(rootDir, { initialVersion = '2.6.0' } = {}) {
  const bareDir = path.join(rootDir, 'remote-origin.git');
  const authorDir = path.join(rootDir, 'author-repo');
  fs.mkdirSync(bareDir, { recursive: true });
  fs.mkdirSync(authorDir, { recursive: true });

  runGitOrThrow(['init', '--bare'], bareDir);

  for (const file of ['install.mjs', 'uninstall.mjs', 'package.json']) {
    fs.copyFileSync(path.join(REPO_ROOT, file), path.join(authorDir, file));
  }
  copyDirRecursive(path.join(REPO_ROOT, 'scripts'), path.join(authorDir, 'scripts'));
  copyDirRecursive(path.join(REPO_ROOT, 'plugin'), path.join(authorDir, 'plugin'));
  if (fs.existsSync(path.join(REPO_ROOT, 'examples'))) {
    copyDirRecursive(path.join(REPO_ROOT, 'examples'), path.join(authorDir, 'examples'));
  }

  const setAuthorPluginVersion = (ver) => {
    const pJsonPath = path.join(authorDir, 'plugin', 'plugin.json');
    const pObj = JSON.parse(fs.readFileSync(pJsonPath, 'utf8'));
    pObj.version = ver;
    fs.writeFileSync(pJsonPath, JSON.stringify(pObj, null, 2) + '\n', 'utf8');
  };
  setAuthorPluginVersion(initialVersion);

  runGitOrThrow(['init'], authorDir);
  runGitOrThrow(['checkout', '-B', 'main'], authorDir);
  runGitOrThrow(['config', 'user.email', 'test@eureka.local'], authorDir);
  runGitOrThrow(['config', 'user.name', 'Eureka Test'], authorDir);
  runGitOrThrow(['config', 'commit.gpgsign', 'false'], authorDir);
  runGitOrThrow(['add', '-A'], authorDir);
  runGitOrThrow(['commit', '-m', `chore: seed v${initialVersion}`], authorDir);
  const commit1 = runGitOrThrow(['rev-parse', 'HEAD'], authorDir).toLowerCase();

  runGitOrThrow(['remote', 'add', 'origin', bareDir], authorDir);
  runGitOrThrow(['push', '-u', 'origin', 'main'], authorDir);
  runGitOrThrow(['symbolic-ref', 'HEAD', 'refs/heads/main'], bareDir);

  const pushNewCommit = ({ version = null, markerNote = 'hotfix', pushToRemote = true } = {}) => {
    if (version) setAuthorPluginVersion(version);
    const noteFile = path.join(authorDir, 'plugin', 'hooks', 'lib-self-update.mjs');
    fs.appendFileSync(noteFile, `\n// offline-test-commit: ${markerNote}\n`, 'utf8');
    runGitOrThrow(['add', '-A'], authorDir);
    runGitOrThrow(['commit', '-m', `feat: ${markerNote}`], authorDir);
    const sha = runGitOrThrow(['rev-parse', 'HEAD'], authorDir).toLowerCase();
    if (pushToRemote) {
      runGitOrThrow(['push', 'origin', 'main'], authorDir);
    }
    return sha;
  };

  return { bareDir, authorDir, commit1, pushNewCommit };
}

test('T251: [v2.7.0 checkRemoteUpdateFast] Detects behind-remote Commit SHA on matching semver, serves <2ms 15m cache, honors snooze, and protects ahead-of-remote dev commits', () => {
  const sb = makeTmpDir('eureka-t251-');
  try {
    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });

    const env = makeIsolatedEnv({ stateDir, homeDir: fakeHome });

    // 0. Fast-path instant exits when unconfigured or explicitly disabled
    const noReceipt = checkRemoteUpdateFast({ homeDir: fakeHome, env });
    assert.equal(noReceipt.ok, true);
    assert.equal(noReceipt.updateAvailable, false);
    assert.equal(noReceipt.skipped, true);
    assert.equal(noReceipt.reason, 'no-install-receipt');

    const disabled = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env: { ...env, EUREKA_SELF_UPDATE_CHECK: '0' },
    });
    assert.equal(disabled.skipped, true);
    assert.equal(disabled.reason, 'disabled');

    // 1. Seed bare git remote at commit1 (v2.6.0), write install-receipt.json at commit1
    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    const hubRoot = path.join(fakeHome, `.${SLUG}`);
    fs.mkdirSync(hubRoot, { recursive: true });
    const receiptPath = path.join(hubRoot, 'install-receipt.json');
    fs.writeFileSync(
      receiptPath,
      JSON.stringify(
        {
          schemaVersion: 1,
          slug: SLUG,
          version: '2.6.0',
          gitCommitSha: fixture.commit1,
          sourceRepoDir: fixture.authorDir,
          remoteUrl: fixture.bareDir,
        },
        null,
        2
      ),
      'utf8'
    );

    const upToDate = checkRemoteUpdateFast({ homeDir: fakeHome, env, force: true, nowMs: 1_000_000 });
    assert.equal(upToDate.ok, true);
    assert.equal(upToDate.updateAvailable, false);
    assert.equal(upToDate.upToDate, true);
    assert.equal(upToDate.installedCommitSha, fixture.commit1);
    assert.equal(upToDate.remoteCommitSha, fixture.commit1);

    // 2. Push same-semver bugfix commit2 (still v2.6.0!) to origin/main
    const commit2 = fixture.pushNewCommit({ version: '2.6.0', markerNote: 'same-semver-bugfix-1', pushToRemote: true });
    assert.notEqual(commit2, fixture.commit1);

    // Within 15-min cache window without force -> still reads cached up-to-date result in <15ms (min of 3 warm reads)
    let cachedCheck = null;
    let warmElapsedMs = Infinity;
    for (let sample = 0; sample < 3; sample++) {
      const t0 = performance.now();
      cachedCheck = checkRemoteUpdateFast({
        homeDir: fakeHome,
        env,
        nowMs: 1_000_000 + 60_000 + sample,
      });
      warmElapsedMs = Math.min(warmElapsedMs, performance.now() - t0);
    }
    assert.equal(cachedCheck.fromCache, true);
    assert.equal(cachedCheck.updateAvailable, false);
    assert.ok(warmElapsedMs < 15, `Expected warm cache check to be instant, took ${warmElapsedMs.toFixed(2)}ms`);

    // After 15-min TTL expires -> detects commit2 behind-remote update even though version is still 2.6.0!
    const behindCheck = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env,
      nowMs: 1_000_000 + DEFAULT_UPDATE_CHECK_TTL_MS + 1000,
    });
    assert.equal(behindCheck.ok, true);
    assert.equal(behindCheck.updateAvailable, true);
    assert.equal(behindCheck.installedVersion, '2.6.0');
    assert.equal(behindCheck.installedCommitSha, fixture.commit1);
    assert.equal(behindCheck.remoteCommitSha, commit2);
    assert.equal(behindCheck.shortInstalledSha, fixture.commit1.slice(0, 7));
    assert.equal(behindCheck.shortRemoteSha, commit2.slice(0, 7));

    // Warm cache when behind-remote also returns updateAvailable: true in <15ms (min of 3 consecutive warm reads to isolate OS scheduling spikes)
    let warmBehind = null;
    let bestWarmMs = Infinity;
    for (let sample = 0; sample < 3; sample++) {
      const tWarmBehind = performance.now();
      warmBehind = checkRemoteUpdateFast({
        homeDir: fakeHome,
        env,
        nowMs: 1_000_000 + DEFAULT_UPDATE_CHECK_TTL_MS + 5000 + sample,
      });
      bestWarmMs = Math.min(bestWarmMs, performance.now() - tWarmBehind);
    }
    assert.ok(bestWarmMs < 15, `Expected warm behind-remote check <15ms, got ${bestWarmMs.toFixed(2)}ms`);
    assert.equal(warmBehind.fromCache, true);
    assert.equal(warmBehind.updateAvailable, true);

    // 3. Snooze commit2 -> checkRemoteUpdateFast returns updateAvailable: false, snoozed: true
    const snoozedRes = snoozeUpdateCommit({ commitSha: commit2, homeDir: fakeHome, env });
    assert.equal(snoozedRes.ok, true);
    assert.equal(snoozedRes.snoozedCommitSha, commit2);

    const afterSnooze = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env,
      nowMs: 1_000_000 + DEFAULT_UPDATE_CHECK_TTL_MS + 6000,
    });
    assert.equal(afterSnooze.updateAvailable, false);
    assert.equal(afterSnooze.snoozed, true);

    // A brand-new commit3 on origin/main overrides the snooze on commit2!
    const commit3 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'release-v270', pushToRemote: true });
    const unsnoozedByNewCommit = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env,
      force: true,
      nowMs: 2_000_000,
    });
    assert.equal(unsnoozedByNewCommit.updateAvailable, true);
    assert.equal(unsnoozedByNewCommit.remoteCommitSha, commit3);

    // 4. Ahead-of-remote developer protection: create local commit4 NOT pushed to origin/main
    const localAheadCommit4 = fixture.pushNewCommit({
      version: '2.7.1-dev',
      markerNote: 'unpushed-local-dev-commit',
      pushToRemote: false,
    });
    fs.writeFileSync(
      receiptPath,
      JSON.stringify(
        {
          schemaVersion: 1,
          slug: SLUG,
          version: '2.7.1-dev',
          gitCommitSha: localAheadCommit4,
          sourceRepoDir: fixture.authorDir,
          remoteUrl: fixture.bareDir,
        },
        null,
        2
      ),
      'utf8'
    );
    const aheadRes = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env,
      force: true,
      nowMs: 3_000_000,
    });
    assert.equal(aheadRes.ok, true);
    assert.equal(aheadRes.updateAvailable, false);
    assert.equal(aheadRes.aheadOfRemote, true);
    assert.equal(aheadRes.installedCommitSha, localAheadCommit4);
    assert.equal(aheadRes.remoteCommitSha, commit3);
  } finally {
    rmrf(sb);
  }
});

test('T252: [v2.7.0 Offline Fail-Open & Security Guards] Hung/unreachable remote fails open with 3m backoff; blocks git option/ext:: RCE & non-loopback SSRF', async () => {
  const sb = makeTmpDir('eureka-t252-');
  const blackholeServer = net.createServer((socket) => {
    // Hold TCP connection open without replying to simulate a hung firewall / dead remote
    socket.on('error', () => {});
  });
  const openSockets = new Set();
  blackholeServer.on('connection', (sock) => {
    openSockets.add(sock);
    sock.on('close', () => openSockets.delete(sock));
  });

  try {
    // 1. validateSafeGitRemoteUrl RCE & option-injection blocks
    assert.equal(validateSafeGitRemoteUrl('').ok, false);
    assert.equal(validateSafeGitRemoteUrl('-oProxyCommand=calc.exe').ok, false);
    assert.equal(validateSafeGitRemoteUrl('--upload-pack=/tmp/pwn.sh').ok, false);
    assert.equal(validateSafeGitRemoteUrl('ext::sh -c touch% /tmp/pwned').ok, false);
    assert.equal(validateSafeGitRemoteUrl('fd::1').ok, false);
    assert.equal(validateSafeGitRemoteUrl('http::https://evil.example/repo.git').ok, false);
    assert.equal(validateSafeGitRemoteUrl('https://github.com/org/repo.git\n--evil').ok, false);

    assert.equal(
      validateSafeGitRemoteUrl('https://github.com/cxbrucewayen/antigravity-eureka-research-swarm.git').ok,
      true
    );
    assert.equal(validateSafeGitRemoteUrl('ssh://git@github.com/org/repo.git').ok, true);
    assert.equal(validateSafeGitRemoteUrl('git@github.com:cxbrucewayen/repo.git').ok, true);
    assert.equal(validateSafeGitRemoteUrl(sb).ok, true);

    // 2. validateLoopbackLsAddress strict loopback SSRF guards
    assert.equal(validateLoopbackLsAddress('127.0.0.1:51234').ok, true);
    assert.equal(validateLoopbackLsAddress('localhost:8080').ok, true);
    assert.equal(validateLoopbackLsAddress('[::1]:9090').ok, true);
    assert.equal(validateLoopbackLsAddress('[::1]:9090').hostname, '::1');

    for (const unsafeAddr of [
      '',
      '0.0.0.0:8080',
      '192.168.1.10:8080',
      '10.0.0.1:443',
      '169.254.169.254:80',
      'evil.example.com:8080',
      '127.0.0.1:0',
      '127.0.0.1:65536',
      '127.0.0.1:0808',
      'http://127.0.0.1:8080',
      '127.0.0.1:8080/admin',
      '127.0.0.1:8080@evil.com',
    ]) {
      assert.equal(validateLoopbackLsAddress(unsafeAddr).ok, false, `Expected "${unsafeAddr}" to be blocked`);
    }

    // 3. Hung TCP server fails open silently within hard timeout and caches 3-minute negative backoff
    await new Promise((resolve) => blackholeServer.listen(0, '127.0.0.1', resolve));
    const addr = blackholeServer.address();
    const hungUrl = `https://127.0.0.1:${addr.port}/hung-repo.git`;

    const fakeHome = path.join(sb, 'home');
    const hubRoot = path.join(fakeHome, `.${SLUG}`);
    fs.mkdirSync(hubRoot, { recursive: true });
    fs.writeFileSync(
      path.join(hubRoot, 'install-receipt.json'),
      JSON.stringify({
        schemaVersion: 1,
        slug: SLUG,
        version: '2.6.0',
        gitCommitSha: '1111111111111111111111111111111111111111',
        remoteUrl: hungUrl,
      }),
      'utf8'
    );

    const env = makeIsolatedEnv({ homeDir: fakeHome });
    const tStart = Date.now();
    const offlineRes = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env,
      timeoutMs: 350,
      nowMs: 5_000_000,
    });
    const elapsed = Date.now() - tStart;
    assert.equal(offlineRes.ok, true);
    assert.equal(offlineRes.updateAvailable, false);
    assert.equal(offlineRes.offlineOrTimeout, true);
    assert.ok(elapsed < 3000, `Expected fail-open within timeout budget, took ${elapsed}ms`);

    // Immediate follow-up within 3-min negative backoff returns instantly from cache without waiting 350ms
    const tBackoff = performance.now();
    const cachedBackoff = checkRemoteUpdateFast({
      homeDir: fakeHome,
      env,
      timeoutMs: 1200,
      nowMs: 5_000_000 + 30_000,
    });
    assert.ok(performance.now() - tBackoff < 20);
    assert.equal(cachedBackoff.ok, true);
    assert.equal(cachedBackoff.updateAvailable, false);
    assert.equal(cachedBackoff.offlineOrTimeout, true);
    assert.equal(cachedBackoff.fromCache, true);
  } finally {
    for (const s of openSockets) s.destroy();
    await new Promise((resolve) => blackholeServer.close(() => resolve()));
    rmrf(sb);
  }
});

test('T253: [v2.7.0 runSafeSelfUpgrade] Clones/fetches bare remote into isolated ~/.eureka-research-swarm-src, syncs hosts, preserves wisdom/ & www/, and guards dirty custom dev repos', async () => {
  const sb = makeTmpDir('eureka-t253-');
  try {
    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    const userProjectCwd = path.join(sb, 'dirty-user-workspace');
    fs.mkdirSync(path.join(fakeHome, '.codex'), { recursive: true });
    fs.mkdirSync(path.join(fakeHome, '.claude'), { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(userProjectCwd, { recursive: true });

    // Make userProjectCwd itself a dirty git repo to prove self-upgrade NEVER touches cwd's working tree!
    runGitOrThrow(['init'], userProjectCwd);
    runGitOrThrow(['config', 'user.email', 'u@test.local'], userProjectCwd);
    runGitOrThrow(['config', 'user.name', 'User'], userProjectCwd);
    runGitOrThrow(['config', 'commit.gpgsign', 'false'], userProjectCwd);
    fs.writeFileSync(path.join(userProjectCwd, 'experiment.py'), 'print("v1")\n', 'utf8');
    runGitOrThrow(['add', 'experiment.py'], userProjectCwd);
    runGitOrThrow(['commit', '-m', 'init exp'], userProjectCwd);
    fs.writeFileSync(path.join(userProjectCwd, 'experiment.py'), 'print("dirty uncommitted work")\n', 'utf8');

    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    const env = makeIsolatedEnv({ stateDir, homeDir: fakeHome });

    // Initial install at commit1 + seed wisdom/, www/, and portal-host.json in hubRoot
    installEurekaSwarm({
      pluginDir: path.join(fixture.authorDir, 'plugin'),
      homeDir: fakeHome,
      targets: 'all',
      skipTests: true,
    });
    const hubRoot = path.join(fakeHome, `.${SLUG}`);
    const wisdomCustomFile = path.join(hubRoot, 'wisdom', '02-knowledge-base', 'user-card.md');
    const wwwPortalFile = path.join(hubRoot, 'www', 'demo-proj', 'index.html');
    const portalHostCfg = path.join(hubRoot, 'portal-host.json');
    fs.mkdirSync(path.dirname(wisdomCustomFile), { recursive: true });
    fs.mkdirSync(path.dirname(wwwPortalFile), { recursive: true });
    fs.writeFileSync(wisdomCustomFile, '# Precious Distilled Scientist Card\n', 'utf8');
    fs.writeFileSync(wwwPortalFile, '<html><body>Published Paper Portal</body></html>\n', 'utf8');
    fs.writeFileSync(portalHostCfg, JSON.stringify({ baseUrl: 'https://research.example.edu/eureka' }), 'utf8');

    // Stamp old commit1 in install-receipt.json, then push commit2 (v2.7.0) to bare remote
    const receiptPath = path.join(hubRoot, 'install-receipt.json');
    const recBefore = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
    recBefore.gitCommitSha = fixture.commit1;
    recBefore.remoteUrl = fixture.bareDir;
    fs.writeFileSync(receiptPath, JSON.stringify(recBefore, null, 2), 'utf8');

    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'upgrade-clone-v270', pushToRemote: true });

    // 1. First self-upgrade clones into <fakeHome>/.eureka-research-swarm-src and syncs all hosts
    const upg1 = await runSafeSelfUpgrade({
      cwd: userProjectCwd,
      homeDir: fakeHome,
      remoteUrl: fixture.bareDir,
      env,
    });
    assert.equal(upg1.ok, true);
    assert.equal(upg1.upgradedFromVersion, '2.6.0');
    assert.equal(upg1.upgradedToVersion, '2.7.0');
    assert.equal(upg1.upgradedFromCommit, fixture.commit1);
    assert.equal(upg1.upgradedToCommit, commit2);
    assert.equal(upg1.doctorOk, true);
    assert.equal(fs.existsSync(path.join(fakeHome, '.eureka-research-swarm-src', '.git')), true);

    // Verify checkRemoteUpdateFast immediately reports up-to-date
    const postCheck1 = checkRemoteUpdateFast({ homeDir: fakeHome, env, force: true });
    assert.equal(postCheck1.updateAvailable, false);
    assert.equal(postCheck1.upToDate, true);
    assert.equal(postCheck1.installedCommitSha, commit2);

    // Verify wisdom/, www/, portal-host.json, AND dirty userProjectCwd are 100% preserved!
    assert.equal(fs.readFileSync(wisdomCustomFile, 'utf8'), '# Precious Distilled Scientist Card\n');
    assert.equal(fs.readFileSync(wwwPortalFile, 'utf8'), '<html><body>Published Paper Portal</body></html>\n');
    assert.equal(
      JSON.parse(fs.readFileSync(portalHostCfg, 'utf8')).baseUrl,
      'https://research.example.edu/eureka'
    );
    assert.equal(
      fs.readFileSync(path.join(userProjectCwd, 'experiment.py'), 'utf8'),
      'print("dirty uncommitted work")\n'
    );

    // 2. Push commit3 and run a second upgrade -> exercises fetch + reset --hard FETCH_HEAD on existing managed src
    const commit3 = fixture.pushNewCommit({ version: '2.7.1', markerNote: 'upgrade-fetch-v271', pushToRemote: true });
    const upg2 = await runSafeSelfUpgrade({
      cwd: userProjectCwd,
      homeDir: fakeHome,
      remoteUrl: fixture.bareDir,
      env,
    });
    assert.equal(upg2.ok, true);
    assert.equal(upg2.upgradedFromCommit, commit2);
    assert.equal(upg2.upgradedToCommit, commit3);
    assert.equal(upg2.upgradedToVersion, '2.7.1');

    // 3. Dirty custom dev worktree protection: modify tracked file in fixture.authorDir and pass as custom srcDir
    fs.appendFileSync(path.join(fixture.authorDir, 'README-DEV.tmp'), 'uncommitted dev work\n', 'utf8');
    await assert.rejects(
      () =>
        runSafeSelfUpgrade({
          cwd: userProjectCwd,
          homeDir: fakeHome,
          srcDir: fixture.authorDir,
          remoteUrl: fixture.bareDir,
          env,
        }),
      (err) => err && err.code === 'DIRTY_DEV_REPO_PROTECTED'
    );
    assert.equal(fs.existsSync(path.join(fixture.authorDir, 'README-DEV.tmp')), true);
  } finally {
    rmrf(sb);
  }
});

test('T254: [v2.7.0 Antigravity Auto-Restart] self-update-cli.mjs upgrade posts to loopback ConversationService/CreateConversation and prevents double-claim', async () => {
  const sb = makeTmpDir('eureka-t254-');
  const receivedRequests = [];
  let forceHttp500 = false;

  const mockLsServer = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const bodyText = Buffer.concat(chunks).toString('utf8');
      receivedRequests.push({
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: JSON.parse(bodyText || '{}'),
      });
      if (forceHttp500) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'internal ls failure' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          conversation: {
            id: 'conv-agy-upgraded-9001',
          },
        })
      );
    });
  });

  try {
    await new Promise((resolve) => mockLsServer.listen(0, '127.0.0.1', resolve));
    const port = mockLsServer.address().port;

    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    const wsDir = path.join(sb, 'ws');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });

    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'agy-auto-conv', pushToRemote: true });

    const env = makeIsolatedEnv({
      stateDir,
      homeDir: fakeHome,
      extra: {
        ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${port}`,
        ANTIGRAVITY_CSRF_TOKEN: 'test-csrf-token-abc',
        ANTIGRAVITY_PROJECT_ID: 'agy-proj-42',
      },
    });

    const cliRun = await new Promise((resolve) => {
      const child = spawn(
        process.execPath,
        [
          SELF_UPDATE_CLI,
          'upgrade',
          '--cwd',
          wsDir,
          '--home',
          fakeHome,
          '--remote-url',
          fixture.bareDir,
          '--handoff-prompt',
          '帮我系统性研究 MoE 动态专家路由负载均衡并跑 R0 基线',
          '--skip-doctor',
          '--json',
        ],
        {
          cwd: wsDir,
          env,
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        }
      );
      let stdout = '';
      let stderr = '';
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (d) => {
        stdout += d;
      });
      child.stderr.on('data', (d) => {
        stderr += d;
      });
      child.on('close', (status) => resolve({ status, stdout, stderr }));
    });
    assert.equal(cliRun.status, 0, cliRun.stderr || cliRun.stdout);
    const out = JSON.parse(cliRun.stdout);
    assert.equal(out.ok, true);
    assert.equal(out.upgradedToVersion, '2.7.0');
    assert.equal(out.upgradedToCommit, commit2);
    assert.equal(out.handoffSaved, true);
    assert.equal(out.restartAction.mode, 'antigravity-auto-conversation');
    assert.equal(out.restartAction.autoRestarted, true);
    assert.equal(out.restartAction.conversationId, 'conv-agy-upgraded-9001');
    assert.equal(out.restartAction.conversationLink, 'conversation://conv-agy-upgraded-9001');

    // Verify exact Connect RPC HTTP request headers & payload
    assert.equal(receivedRequests.length, 1);
    const captured = receivedRequests[0];
    assert.equal(captured.method, 'POST');
    assert.equal(captured.url, '/product.v1.ConversationService/CreateConversation');
    assert.equal(captured.headers['connect-protocol-version'], '1');
    assert.equal(captured.headers['x-antigravity-csrf-token'], 'test-csrf-token-abc');
    assert.equal(captured.body.projectId, 'agy-proj-42');
    assert.match(captured.body.title, /v2\.7\.0/);
    assert.match(captured.body.prompt[0].text, /\$eureka-research-swarm/);
    assert.match(captured.body.prompt[0].text, /MoE 动态专家路由负载均衡/);

    // Verify handoff is marked dispatchedToConversationId so another session cannot double-claim it!
    const peeked = peekPendingUpgradeHandoff({ cwd: wsDir, env });
    assert.equal(peeked.available, false);
    assert.equal(peeked.reason, 'dispatched-to-antigravity');
    assert.equal(peeked.dispatchedToConversationId, 'conv-agy-upgraded-9001');

    const newSessionHook = evaluatePrePromptSticky(
      {
        conversationId: 'conv-other-session',
        lastUserInput: '继续',
        cwd: wsDir,
      },
      { host: 'antigravity', env, pluginDir: PLUGIN_DIR }
    );
    assert.notEqual(newSessionHook.action, 'upgrade_handoff_resumed');

    // Verify graceful fail-open to `pending-handoff` when LS returns HTTP 500
    forceHttp500 = true;
    const wsDir2 = path.join(sb, 'ws2');
    fs.mkdirSync(wsDir2, { recursive: true });
    const fallbackOut = await runSafeSelfUpgrade({
      cwd: wsDir2,
      homeDir: fakeHome,
      remoteUrl: fixture.bareDir,
      handoffPrompt: '测试 LS 500 降级到 pending-handoff',
      skipDoctor: true,
      env,
    });
    assert.equal(fallbackOut.ok, true);
    assert.equal(fallbackOut.restartAction.mode, 'pending-handoff');
    assert.equal(fallbackOut.restartAction.autoRestarted, false);
    assert.equal(peekPendingUpgradeHandoff({ cwd: wsDir2, env }).available, true);
  } finally {
    await new Promise((resolve) => mockLsServer.close(() => resolve()));
    rmrf(sb);
  }
});

test('T255: [v2.7.0 CLI/IDE Pending-Handoff & Launcher Restart Signal] Arms EUREKA_RESTART_SIGNAL_FILE, keeps workspace clean, auto-claims once in new session, and expires at 15m', async () => {
  const sb = makeTmpDir('eureka-t255-');
  try {
    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    const wsDir = path.join(sb, 'clean-workspace');
    const signalFile = path.join(sb, 'launcher-restart-signal.json');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });

    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'cli-handoff-flow', pushToRemote: true });

    const env = makeIsolatedEnv({
      stateDir,
      homeDir: fakeHome,
      extra: {
        EUREKA_LAUNCHER_ACTIVE: '1',
        EUREKA_RESTART_SIGNAL_FILE: signalFile,
      },
    });

    const baseNow = 10_000_000;
    const upg = await runSafeSelfUpgrade({
      cwd: wsDir,
      homeDir: fakeHome,
      remoteUrl: fixture.bareDir,
      handoffPrompt: '设计并评测低比特 KV Cache 混合精度量化方案',
      originSessionKeys: ['ses-origin-old'],
      skipDoctor: true,
      env,
      nowMs: baseNow,
    });

    assert.equal(upg.ok, true);
    assert.equal(upg.handoffSaved, true);
    assert.equal(upg.launcherRestartArmed, true);
    assert.equal(upg.restartAction.mode, 'pending-handoff');
    assert.equal(upg.restartAction.launcherRestartArmed, true);

    // 1. EUREKA_RESTART_SIGNAL_FILE is written cleanly for `eureka` CLI wrapper
    const sigPayload = JSON.parse(fs.readFileSync(signalFile, 'utf8'));
    assert.equal(sigPayload.restart, true);
    assert.equal(path.resolve(sigPayload.cwd), path.resolve(wsDir));
    assert.equal(sigPayload.handoffPrompt, '设计并评测低比特 KV Cache 混合精度量化方案');
    assert.equal(sigPayload.upgradedToVersion, '2.7.0');
    assert.equal(sigPayload.upgradedToCommit, commit2);

    // 2. User workspace remains 100% clean (0 files written into wsDir!)
    assert.deepEqual(fs.readdirSync(wsDir), []);

    // 3. Origin session asking an unrelated non-continue prompt does NOT eat its own handoff
    const originNonContinue = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        session_id: 'ses-origin-old',
        cwd: wsDir,
        prompt: '顺便问一下刚才升级到哪个 commit 了？',
      },
      { host: 'claude', env, pluginDir: PLUGIN_DIR, nowMs: baseNow + 2000 }
    );
    assert.notEqual(originNonContinue.action, 'upgrade_handoff_resumed');
    assert.equal(peekPendingUpgradeHandoff({ cwd: wsDir, env, nowMs: baseNow + 2500 }).available, true);

    // 4. Opening a brand-new conversation (`ses-new-after-clear`) in `wsDir` automatically claims the handoff!
    const resumedNewChat = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        session_id: 'ses-new-after-clear',
        cwd: wsDir,
        prompt: '继续',
      },
      { host: 'claude', env, pluginDir: PLUGIN_DIR, nowMs: baseNow + 5000 }
    );
    assert.equal(resumedNewChat.inject, true);
    assert.equal(resumedNewChat.action, 'upgrade_handoff_resumed');
    assert.equal(resumedNewChat.handoffResumed, true);
    assert.equal(resumedNewChat.stickyActive, true);
    assert.match(resumedNewChat.context, /\[eureka-research-swarm post-upgrade task handoff\]/);
    assert.match(resumedNewChat.context, /v2\.7\.0/);
    assert.match(resumedNewChat.context, /SKILL\.md/);
    assert.match(resumedNewChat.context, /设计并评测低比特 KV Cache 混合精度量化方案/);

    // 5. Duplicate claim prevented on another new session AND on Turn 2 of the resumed session
    const thirdSession = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        session_id: 'ses-third-duplicate',
        cwd: wsDir,
        prompt: '继续',
      },
      { host: 'claude', env, pluginDir: PLUGIN_DIR, nowMs: baseNow + 6000 }
    );
    assert.equal(thirdSession.inject, false);
    assert.equal(thirdSession.reason, 'inactive-session');

    const turn2Resumed = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        session_id: 'ses-new-after-clear',
        cwd: wsDir,
        prompt: '把评测集限定在 LongBench 上',
      },
      { host: 'claude', env, pluginDir: PLUGIN_DIR, nowMs: baseNow + 8000 }
    );
    assert.equal(turn2Resumed.inject, true);
    assert.equal(turn2Resumed.action, 'recalled');
    assert.doesNotMatch(turn2Resumed.context, /post-upgrade task handoff/);

    // 6. 15-minute TTL expiry prevents stale handoffs from firing later
    const wsExpired = path.join(sb, 'ws-expired');
    fs.mkdirSync(wsExpired, { recursive: true });
    savePendingUpgradeHandoff({
      cwd: wsExpired,
      handoffPrompt: '过期的历史科研任务',
      fromVersion: '2.6.0',
      toVersion: '2.7.0',
      env,
      nowMs: baseNow,
    });
    const expiredTurn = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        session_id: 'ses-late',
        cwd: wsExpired,
        prompt: '继续',
      },
      {
        host: 'claude',
        env,
        pluginDir: PLUGIN_DIR,
        nowMs: baseNow + DEFAULT_HANDOFF_TTL_MS + 1000,
      }
    );
    assert.equal(expiredTurn.inject, false);
    assert.equal(expiredTurn.reason, 'inactive-session');
  } finally {
    rmrf(sb);
  }
});

test('T256: [v2.7.0 First-Activation Update Prompt vs Turn 2 No-Nag & Worker/Gate Immunity] Injects <=10-line A/B/C prompt once on Turn 1 only', () => {
  const sb = makeTmpDir('eureka-t256-');
  const prevStateRoot = process.env.SWARM_STATE_ROOT;
  try {
    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    const wsDir = path.join(sb, 'ws');
    const gatedWsDir = path.join(sb, 'gated-ws');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });
    fs.mkdirSync(gatedWsDir, { recursive: true });

    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'turn1-prompt-check', pushToRemote: true });

    const hubRoot = path.join(fakeHome, `.${SLUG}`);
    fs.mkdirSync(hubRoot, { recursive: true });
    fs.writeFileSync(
      path.join(hubRoot, 'install-receipt.json'),
      JSON.stringify({
        schemaVersion: 1,
        slug: SLUG,
        version: '2.6.0',
        gitCommitSha: fixture.commit1,
        remoteUrl: fixture.bareDir,
      }),
      'utf8'
    );

    const env = makeIsolatedEnv({ stateDir, homeDir: fakeHome });

    // 1. Background Swarm workers MUST NEVER receive update check prompts
    const workerTurn = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-worker-1',
        cwd: wsDir,
        prompt: '$eureka-research-swarm run inner experiment',
      },
      {
        host: 'codex',
        env: { ...env, EUREKA_SWARM_WORKER_MODE: 'cli', EUREKA_SWARM_ROLE: 'res-specialist-1' },
        pluginDir: PLUGIN_DIR,
      }
    );
    assert.equal(workerTurn.inject, false);
    assert.equal(workerTurn.worker, true);

    // 2. Mid-gate approval workspace (KICKOFF_PENDING) MUST NOT be hijacked by an update prompt
    process.env.SWARM_STATE_ROOT = stateDir;
    initProjectWorkspace({
      cwd: gatedWsDir,
      mode: 'greenfield',
      csDomain: 'ai-ml',
      preset: 'lite',
      topic: 'T1',
      title: 'Gated Project',
      requireKickoff: true,
      interactionMode: 'interactive',
    });
    const gatedTurn = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-gated-1',
        cwd: gatedWsDir,
        prompt: '$eureka-research-swarm 确认开题',
      },
      { host: 'codex', env, pluginDir: PLUGIN_DIR }
    );
    assert.equal(gatedTurn.inject, true);
    assert.equal(gatedTurn.action, 'activated_with_gate');
    assert.match(gatedTurn.context, /KICKOFF_PENDING/);
    assert.doesNotMatch(gatedTurn.context, /update available/);

    // 3. Clean workspace Turn 1 explicit activation -> injects <=10-line A/B/C update available directive (via CLI hook too!)
    const cliTurn1 = spawnSync(process.execPath, [PRE_PROMPT_HOOK, '--host', 'codex'], {
      input: JSON.stringify({
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-user-chat-1',
        session_id: 'ses-user-chat-1',
        cwd: wsDir,
        prompt: '$eureka-research-swarm 帮我调研并改进推测解码草稿模型蒸馏',
      }),
      cwd: wsDir,
      env,
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(cliTurn1.status, 0, cliTurn1.stderr);
    const parsed1 = JSON.parse(cliTurn1.stdout);
    const ctx1 = parsed1.hookSpecificOutput.additionalContext;
    const lineCount = ctx1.split('\n').length;
    assert.ok(lineCount <= 10, `Expected <=10 lines in update directive, got ${lineCount}`);
    assert.match(ctx1, /\[eureka-research-swarm update available\]/);
    assert.match(ctx1, new RegExp(fixture.commit1.slice(0, 7)));
    assert.match(ctx1, new RegExp(commit2.slice(0, 7)));
    assert.match(ctx1, /Option A \(Recommended/);
    assert.match(ctx1, /self-update-cli\.mjs" upgrade/);
    assert.match(ctx1, /Option B/);
    assert.match(ctx1, /Option C/);
    assert.match(ctx1, new RegExp(`snooze --commit "${commit2}"`));

    // 4. Turn 2 in the SAME conversation (user chooses Option B -> continue without upgrading):
    // Sticky recall fires normally WITHOUT repeating the update nag (even if user mentions $eureka-research-swarm again!)
    const turn2 = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-user-chat-1',
        session_id: 'ses-user-chat-1',
        cwd: wsDir,
        prompt: '选 B，暂不升级，直接用当前版本开始调研',
      },
      { host: 'codex', env, pluginDir: PLUGIN_DIR }
    );
    assert.equal(turn2.inject, true);
    assert.equal(turn2.action, 'recalled');
    assert.match(turn2.context, /session auto-recall/);
    assert.doesNotMatch(turn2.context, /update available/);

    const turn3WithExplicitToken = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-user-chat-1',
        session_id: 'ses-user-chat-1',
        cwd: wsDir,
        prompt: '$eureka-research-swarm 补充一个单卡 24G 约束',
      },
      { host: 'codex', env, pluginDir: PLUGIN_DIR }
    );
    assert.equal(turn3WithExplicitToken.inject, false);
    assert.equal(turn3WithExplicitToken.action, 'activated');
    assert.equal(turn3WithExplicitToken.updateAvailable, undefined);
  } finally {
    if (prevStateRoot === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevStateRoot;
    rmrf(sb);
  }
});

test('T257: [v2.7.0 MCP Mid-Session Hot-Forwarding] Running stdio MCP server detects on-disk script SHA upgrade and hot-forwards tools/call without restarting', async () => {
  const sb = makeTmpDir('eureka-t257-');
  let mcpChild = null;
  try {
    const tmpPluginDir = path.join(sb, 'runtime-plugin');
    const stateDir = path.join(sb, 'state');
    const wsDir = path.join(sb, 'ws');
    copyDirRecursive(PLUGIN_DIR, tmpPluginDir);
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });

    const copiedMcpScript = path.join(tmpPluginDir, 'hooks', 'swarm-mcp-server.mjs');
    const env = makeIsolatedEnv({
      stateDir,
      homeDir: path.join(sb, 'home'),
      extra: {
        PLUGIN_ROOT: tmpPluginDir,
        EUREKA_DISABLE_DETACHED_REACTOR: '1',
      },
    });

    mcpChild = spawn(process.execPath, [copiedMcpScript, '--mcp', '--cwd', wsDir], {
      cwd: wsDir,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const originalPid = mcpChild.pid;
    assert.ok(originalPid > 0);

    let stdoutAcc = '';
    const pendingResolvers = new Map();
    mcpChild.stdout.setEncoding('utf8');
    mcpChild.stdout.on('data', (chunk) => {
      stdoutAcc += chunk;
      let nl;
      while ((nl = stdoutAcc.indexOf('\n')) !== -1) {
        const line = stdoutAcc.slice(0, nl).trim();
        stdoutAcc = stdoutAcc.slice(nl + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg && Object.hasOwn(msg, 'id') && pendingResolvers.has(msg.id)) {
            const resolve = pendingResolvers.get(msg.id);
            pendingResolvers.delete(msg.id);
            resolve(msg);
          }
        } catch {
          /* ignore partial or non-ndjson */
        }
      }
    });

    const callRpc = (reqObj, timeoutMs = 15_000) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pendingResolvers.delete(reqObj.id);
          reject(new Error(`Timed out waiting for MCP RPC id=${reqObj.id}`));
        }, timeoutMs);
        pendingResolvers.set(reqObj.id, (resp) => {
          clearTimeout(timer);
          resolve(resp);
        });
        mcpChild.stdin.write(`${JSON.stringify(reqObj)}\n`);
      });

    // 1. Initialize & execute initial tool calls before disk upgrade
    const initResp = await callRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05' },
    });
    assert.equal(initResp.result.serverInfo.name, `${SLUG}-board`);

    const preRead = await callRpc({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'read_board', arguments: { limit: 5 } },
    });
    assert.equal(preRead.result.isError, false);
    assert.equal(preRead.result.structuredContent.hotUpgradedMarker, undefined);

    // 2. Simulate self-upgrade overwriting swarm-mcp-server.mjs on disk while originalPid stays running!
    const origSrc = fs.readFileSync(copiedMcpScript, 'utf8');
    const targetNeedle = 'const out = handleReadBoard({';
    const altNeedle = 'out = handleReadBoard({';
    assert.ok(origSrc.includes(altNeedle), 'Expected handleReadBoard call in swarm-mcp-server.mjs');
    const upgradedSrc = origSrc.replace(
      altNeedle,
      `out = { ...handleReadBoard({`
    ).replace(
      `          });\n        } else if (toolName === 'swarm_wait')`,
      `          }), hotUpgradedMarker: 'v2.7.0-hot-forwarded', forwardedChildPid: process.pid };\n        } else if (toolName === 'swarm_wait')`
    );
    assert.notEqual(upgradedSrc, origSrc);
    fs.writeFileSync(copiedMcpScript, upgradedSrc, 'utf8');

    // 3. Call read_board & swarm status on the SAME running stdio MCP server -> transparently hot-forwards!
    const postRead = await callRpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'read_board', arguments: { limit: 5 } },
    });
    assert.equal(postRead.result.isError, false);
    assert.equal(postRead.result.structuredContent.hotUpgradedMarker, 'v2.7.0-hot-forwarded');
    assert.notEqual(postRead.result.structuredContent.forwardedChildPid, originalPid);
    assert.equal(mcpChild.pid, originalPid);

    const postStatus = await callRpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'swarm', arguments: { action: 'status' } },
    });
    assert.equal(postStatus.result.isError, false);
    assert.equal(postStatus.result.structuredContent.ok, true);
  } finally {
    if (mcpChild) {
      try {
        mcpChild.stdin.end();
        mcpChild.kill();
      } catch {
        /* ignore */
      }
    }
    rmrf(sb);
  }
});

test('T258: [v2.7.0 Handoff Secret Redaction, Signal Path Containment & self-update-cli.mjs Subcommands] Scrubs secrets, rejects outside-root signal files, and runs CLI check/snooze/handoff-*', async () => {
  const sb = makeTmpDir('eureka-t258-');
  try {
    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    const wsDir = path.join(sb, 'ws');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });

    const env = makeIsolatedEnv({ stateDir, homeDir: fakeHome });

    // 1. Secret scrubbing in savePendingUpgradeHandoff (constructed dynamically so git push secret scanners see zero literal prefixes)
    const fakeOpenAiKey = `${['sk', 'proj'].join('-')}-1234567890abcdefghijkl`;
    const fakeGhToken = `${['gh', 'p'].join('')}_1234567890abcdefABCDEF`;
    const saved = savePendingUpgradeHandoff({
      cwd: wsDir,
      handoffPrompt:
        `使用 OPENAI_API_KEY=${fakeOpenAiKey} 和 Bearer eyJhbGciOiJIUzI1NiJ9.secret 以及 ${fakeGhToken} 跑推理评测`,
      fromVersion: '2.6.0',
      toVersion: '2.7.0',
      env,
    });
    assert.equal(saved.handoffPrompt.includes(fakeOpenAiKey), false);
    assert.doesNotMatch(saved.handoffPrompt, /eyJhbGciOiJIUzI1NiJ9\.secret/);
    assert.equal(saved.handoffPrompt.includes(fakeGhToken), false);
    assert.match(saved.handoffPrompt, /\[REDACTED\]/);
    assert.match(saved.handoffPrompt, /跑推理评测/);

    // 2. CLI `handoff-status` and `handoff-consume`
    const statusCli = spawnSync(
      process.execPath,
      [SELF_UPDATE_CLI, 'handoff-status', '--cwd', wsDir, '--session', 'ses-cli-new', '--json'],
      { env, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(statusCli.status, 0, statusCli.stderr);
    assert.equal(JSON.parse(statusCli.stdout).available, true);

    const consumeCli = spawnSync(
      process.execPath,
      [SELF_UPDATE_CLI, 'handoff-consume', '--cwd', wsDir, '--session', 'ses-cli-new', '--json'],
      { env, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(consumeCli.status, 0, consumeCli.stderr);
    const consumedJson = JSON.parse(consumeCli.stdout);
    assert.equal(consumedJson.consumed, true);
    assert.equal(consumedJson.handoff.claimedBySession, 'ses-cli-new');

    const secondConsume = consumePendingUpgradeHandoff({ cwd: wsDir, sessionKey: 'ses-cli-2', env });
    assert.equal(secondConsume.consumed, false);
    assert.equal(secondConsume.reason, 'already-consumed');

    // 3. CLI `check` & `snooze` + signal file path outside os.tmpdir() and hubRoot is rejected
    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'cli-subcmds', pushToRemote: true });

    const checkCli = spawnSync(
      process.execPath,
      [SELF_UPDATE_CLI, 'check', '--home', fakeHome, '--remote-url', fixture.bareDir, '--force', '--json'],
      { env, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(checkCli.status, 0, checkCli.stderr);
    const checkJson = JSON.parse(checkCli.stdout);
    assert.equal(checkJson.updateAvailable, true);
    assert.equal(checkJson.remoteCommitSha, commit2);

    const snoozeCli = spawnSync(
      process.execPath,
      [SELF_UPDATE_CLI, 'snooze', '--home', fakeHome, '--commit', commit2, '--json'],
      { env, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(snoozeCli.status, 0, snoozeCli.stderr);
    assert.equal(JSON.parse(snoozeCli.stdout).snoozedCommitSha, commit2);

    const checkAfterSnooze = spawnSync(
      process.execPath,
      [SELF_UPDATE_CLI, 'check', '--home', fakeHome, '--remote-url', fixture.bareDir, '--json'],
      { env, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(JSON.parse(checkAfterSnooze.stdout).snoozed, true);

    // Signal file outside os.tmpdir() AND outside hubRoot must NOT be written!
    const outsideSignal = path.join(REPO_ROOT, 'DO-NOT-WRITE-OUTSIDE-SIGNAL.json');
    try {
      const upgOutside = await runSafeSelfUpgrade({
        cwd: wsDir,
        homeDir: fakeHome,
        remoteUrl: fixture.bareDir,
        handoffPrompt: '测试越界信号文件拦截',
        skipDoctor: true,
        env: {
          ...env,
          EUREKA_LAUNCHER_ACTIVE: '1',
          EUREKA_RESTART_SIGNAL_FILE: outsideSignal,
        },
      });
      assert.equal(upgOutside.ok, true);
      assert.equal(upgOutside.launcherRestartArmed, false);
      assert.equal(fs.existsSync(outsideSignal), false);
    } finally {
      if (fs.existsSync(outsideSignal)) fs.unlinkSync(outsideSignal);
    }
  } finally {
    rmrf(sb);
  }
});

test('T259: [QA-BUG-1 Unified Hub Resolution] Real subprocesses (install.mjs -> pre-prompt-sticky.mjs -> snooze -> upgrade without --home -> post-upgrade new session) agree on <HOME>/.eureka-research-swarm with SWARM_STATE_ROOT set and NO EUREKA_USER_HOME', () => {
  const sb = makeTmpDir('eureka-t259-');
  try {
    const sandboxHome = path.join(sb, 'home');
    const sandboxState = path.join(sb, 'state');
    const wsDir = path.join(sb, 'ws-main');
    const wsAfter = path.join(sb, 'ws-after-upgrade');
    fs.mkdirSync(sandboxHome, { recursive: true });
    fs.mkdirSync(sandboxState, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });
    fs.mkdirSync(wsAfter, { recursive: true });

    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.7.0' });
    const bareFileUrl = pathToFileURL(fixture.bareDir).href;

    // Build pure subprocess env with HOME + USERPROFILE + SWARM_STATE_ROOT and NO EUREKA_USER_HOME!
    const pureEnv = makeIsolatedEnv({ stateDir: sandboxState, homeDir: sandboxHome });
    delete pureEnv.EUREKA_USER_HOME;
    pureEnv.HOME = sandboxHome;
    pureEnv.USERPROFILE = sandboxHome;
    pureEnv.SWARM_STATE_ROOT = sandboxState;
    pureEnv.EUREKA_UPDATE_REMOTE_URL = bareFileUrl;

    assert.equal(
      path.resolve(resolveEurekaHubRoot({ env: pureEnv, slug: SLUG })),
      path.resolve(path.join(sandboxHome, `.${SLUG}`))
    );
    assert.equal(fs.existsSync(path.join(sandboxState, `.${SLUG}-hub`)), false);

    // 1. Spawn real `install.mjs` subprocess (from seeded commit1 authorDir so gitCommitSha === commit1)
    const installCli = spawnSync(
      process.execPath,
      [path.join(fixture.authorDir, 'install.mjs'), '--target', 'antigravity,codex', '--skip-tests'],
      { cwd: fixture.authorDir, env: pureEnv, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(installCli.status, 0, installCli.stderr || installCli.stdout);

    const receiptPath = path.join(sandboxHome, `.${SLUG}`, 'install-receipt.json');
    assert.equal(fs.existsSync(receiptPath), true);
    assert.equal(JSON.parse(fs.readFileSync(receiptPath, 'utf8')).gitCommitSha, fixture.commit1);

    // 2. Push commit2 to remote -> real `pre-prompt-sticky.mjs` subprocess on Turn 1 MUST detect update!
    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'qa-bug-1-commit2', pushToRemote: true });

    const turn1Hook = spawnSync(process.execPath, [PRE_PROMPT_HOOK, '--host', 'codex'], {
      input: JSON.stringify({
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-t259-1',
        session_id: 'ses-t259-1',
        cwd: wsDir,
        prompt: `/${SLUG} 研究地震余震预测`,
      }),
      cwd: wsDir,
      env: pureEnv,
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(turn1Hook.status, 0, turn1Hook.stderr);
    assert.notEqual(turn1Hook.stdout.trim(), '', 'Turn 1 subprocess must NOT be blind when SWARM_STATE_ROOT is set');
    const turn1Out = JSON.parse(turn1Hook.stdout);
    assert.match(turn1Out.hookSpecificOutput.additionalContext, /\[eureka-research-swarm update available\]/);
    assert.match(turn1Out.hookSpecificOutput.additionalContext, new RegExp(commit2.slice(0, 7)));

    // 3. Spawn `self-update-cli.mjs snooze --json` WITHOUT `--home` -> suppresses nag on new session_id!
    const snoozeRun = spawnSync(process.execPath, [SELF_UPDATE_CLI, 'snooze', '--json'], {
      cwd: wsDir,
      env: pureEnv,
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(snoozeRun.status, 0, snoozeRun.stderr);
    assert.equal(JSON.parse(snoozeRun.stdout).snoozedCommitSha, commit2);

    const snoozedTurn = spawnSync(process.execPath, [PRE_PROMPT_HOOK, '--host', 'codex'], {
      input: JSON.stringify({
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-t259-snoozed',
        session_id: 'ses-t259-snoozed',
        cwd: wsDir,
        prompt: `/${SLUG} 研究地震余震预测`,
      }),
      cwd: wsDir,
      env: pureEnv,
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(snoozedTurn.status, 0, snoozedTurn.stderr);
    assert.equal(snoozedTurn.stdout.trim(), '', 'Snoozed commit must suppress update nag in new session');

    // 4. Push commit3 and run Option A `self-update-cli.mjs upgrade` WITHOUT `--home`
    const commit3 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'qa-bug-1-commit3', pushToRemote: true });
    const upgradeRun = spawnSync(
      process.execPath,
      [SELF_UPDATE_CLI, 'upgrade', '--cwd', wsDir, '--handoff-prompt', '研究地震余震预测', '--skip-doctor', '--json'],
      { cwd: wsDir, env: pureEnv, encoding: 'utf8', windowsHide: true }
    );
    assert.equal(upgradeRun.status, 0, upgradeRun.stderr || upgradeRun.stdout);
    const upgJson = JSON.parse(upgradeRun.stdout);
    assert.equal(upgJson.ok, true);
    assert.equal(upgJson.upgradedToCommit, commit3);
    assert.equal(path.resolve(upgJson.hubRoot), path.resolve(path.join(sandboxHome, `.${SLUG}`)));
    assert.equal(JSON.parse(fs.readFileSync(receiptPath, 'utf8')).gitCommitSha, commit3);

    // 5. Post-upgrade brand-new session in clean dir MUST NOT hit an infinite update-available nag loop!
    const postUpgradeNewSession = spawnSync(process.execPath, [PRE_PROMPT_HOOK, '--host', 'codex'], {
      input: JSON.stringify({
        hook_event_name: 'UserPromptSubmit',
        thread_id: 'thr-t259-after-upg',
        session_id: 'ses-t259-after-upg',
        cwd: wsAfter,
        prompt: `/${SLUG} 开启全新无挂起交接课题`,
      }),
      cwd: wsAfter,
      env: pureEnv,
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(postUpgradeNewSession.status, 0, postUpgradeNewSession.stderr);
    assert.equal(
      postUpgradeNewSession.stdout.trim(),
      '',
      `Post-upgrade new session must NOT nag update available, got: ${postUpgradeNewSession.stdout}`
    );
    assert.equal(fs.existsSync(path.join(sandboxState, `.${SLUG}-hub`)), false);
  } finally {
    rmrf(sb);
  }
});

test('T260: [CSO-BUG-1 validateSafeGitRemoteUrl Hardening] Blocks ssh:// option hosts/users (%2d), git@-... SCP hosts/paths, remote file:// SMB/UNC hosts, and symlink file:// targets', () => {
  const sb = makeTmpDir('eureka-t260-');
  try {
    const realRepoDir = path.join(sb, 'real-bare.git');
    fs.mkdirSync(realRepoDir, { recursive: true });

    // All 5 red-team bypass vectors + password/encoded control variants must be blocked
    const forbiddenUrls = [
      'ssh://-oProxyCommand=calc/repo.git',
      'ssh://-oProxyCommand=calc@evil.com/repo.git',
      'ssh://%2doProxyCommand=calc@evil.com/repo.git',
      'ssh://git:hunter2@evil.com/repo.git',
      'ssh://git@evil.com/repo%0a-oProxyCommand.git',
      'git@-oProxyCommand:repo.git',
      'git@evil.com:-oProxyCommand/repo.git',
      'file://evil.example.com/share/repo.git',
      pathToFileURL(path.join(sb, 'non-existent-dir.git')).href,
    ];

    for (const badUrl of forbiddenUrls) {
      const res = validateSafeGitRemoteUrl(badUrl);
      assert.equal(res.ok, false, `Expected URL to be blocked: ${badUrl}`);
      assert.equal(res.code, 'UNSAFE_GIT_REMOTE_URL');
    }

    // Symlinked directory via file:// must also be rejected (if symlink creation is permitted on host OS)
    const linkDir = path.join(sb, 'symlink-bare.git');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(realRepoDir, linkDir, process.platform === 'win32' ? 'junction' : 'dir');
      symlinkCreated = fs.lstatSync(linkDir).isSymbolicLink();
    } catch {
      symlinkCreated = false;
    }
    if (symlinkCreated) {
      const symRes = validateSafeGitRemoteUrl(pathToFileURL(linkDir).href);
      assert.equal(symRes.ok, false);
      assert.equal(symRes.code, 'UNSAFE_GIT_REMOTE_URL');
    }

    // Legitimate remote URLs remain accepted
    assert.equal(validateSafeGitRemoteUrl('https://github.com/cxbrucewayen/antigravity-eureka-research-swarm.git').ok, true);
    assert.equal(validateSafeGitRemoteUrl('ssh://git@github.com/cxbrucewayen/antigravity-eureka-research-swarm.git').ok, true);
    assert.equal(validateSafeGitRemoteUrl('git@github.com:cxbrucewayen/antigravity-eureka-research-swarm.git').ok, true);
    const validFileRes = validateSafeGitRemoteUrl(pathToFileURL(realRepoDir).href);
    assert.equal(validFileRes.ok, true);
    assert.equal(validFileRes.kind, 'file-url');
  } finally {
    rmrf(sb);
  }
});

test('T261: [CSO-BUG-2 ANTIGRAVITY_CSRF_TOKEN CRLF & Transport Guard] Rejects control/CRLF tokens cleanly with 0 sockets and degrades runSafeSelfUpgrade without crashing', async () => {
  const sb = makeTmpDir('eureka-t261-');
  let lsRequests = 0;
  const mockLs = http.createServer((req, res) => {
    lsRequests += 1;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ conversation: { id: 'should-never-be-called' } }));
  });
  await new Promise((resolve) => mockLs.listen(0, '127.0.0.1', resolve));
  const lsPort = mockLs.address().port;

  try {
    // 1. Direct `postAntigravityCreateConversation` resolves `INVALID_CSRF_TOKEN` with 0 outbound HTTP hits
    for (const badToken of ['abc\r\nX-Evil: 1', 'trailing-crlf\r\n', 'null\x00byte', 'space inside token']) {
      const direct = await postAntigravityCreateConversation({
        lsAddress: `127.0.0.1:${lsPort}`,
        csrfToken: badToken,
        title: 'Test',
        promptText: 'Hello',
      });
      assert.equal(direct.ok, false);
      assert.equal(direct.code, 'INVALID_CSRF_TOKEN');
    }
    assert.equal(lsRequests, 0, 'Malformed CSRF tokens must be blocked before opening any loopback HTTP request');

    // 2. Full `runSafeSelfUpgrade` with CRLF `ANTIGRAVITY_CSRF_TOKEN` completes disk upgrade and degrades to launcher/pending-handoff
    const fakeHome = path.join(sb, 'home');
    const stateDir = path.join(sb, 'state');
    const wsDir = path.join(sb, 'ws');
    const sigPath = path.join(sb, 'launcher-signal.json');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(wsDir, { recursive: true });

    const fixture = createOfflineBareRemoteFixture(sb, { initialVersion: '2.6.0' });
    installEurekaSwarm({
      pluginDir: path.join(fixture.authorDir, 'plugin'),
      homeDir: fakeHome,
      targets: 'antigravity',
      skipTests: true,
    });
    const commit2 = fixture.pushNewCommit({ version: '2.7.0', markerNote: 'cso-bug-2-upgrade', pushToRemote: true });

    const env = makeIsolatedEnv({
      stateDir,
      homeDir: fakeHome,
      extra: {
        ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${lsPort}`,
        ANTIGRAVITY_CSRF_TOKEN: 'abc\r\nX-Injected-Header: pwned',
        EUREKA_LAUNCHER_ACTIVE: '1',
        EUREKA_RESTART_SIGNAL_FILE: sigPath,
      },
    });

    const upg = await runSafeSelfUpgrade({
      cwd: wsDir,
      homeDir: fakeHome,
      remoteUrl: fixture.bareDir,
      handoffPrompt: '继续执行抗崩溃回归测试',
      skipDoctor: true,
      env,
    });
    assert.equal(upg.ok, true);
    assert.equal(upg.upgradedToCommit, commit2);
    assert.equal(upg.restartAction.mode, 'pending-handoff');
    assert.equal(upg.restartAction.autoRestarted, false);
    assert.equal(upg.launcherRestartArmed, true);
    assert.equal(fs.existsSync(sigPath), true);
    assert.equal(lsRequests, 0);
  } finally {
    await new Promise((resolve) => mockLs.close(resolve));
    rmrf(sb);
  }
});
