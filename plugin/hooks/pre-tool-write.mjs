#!/usr/bin/env node
/**
 * Universal 8-Host Pre-Write Ownership Hook (`pre-tool-write.mjs` v2.0).
 *
 * Supports explicit `--host <antigravity|claude|codex|gemini|cursor|vscode|windsurf|opencode>`
 * plus automatic stdin JSON protocol sniffing (defaulting to native Antigravity when omitted).
 * Enforces coexistence-safe Swarm file-ownership boundaries, Hard Kernel Invariants,
 * multi-file `apply_patch` / `MultiEdit` validation, raw experimental evidence immutability,
 * and session-scoped freeze strictly for sessions belonging to THIS plugin.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  detectHostDialect,
  encodePreWriteDecision,
  extractHookCommonContext,
  extractPreWriteTargets,
  parseHostFlag,
} from './lib-hook-adapter.mjs';
import {
  checkSwarmOwnership,
  inspectTranscriptSubagentIdentity,
  isSwarmClusterLeaseActive,
  ownershipFilePath,
  pluginSlug,
  projectFilePath,
  sanitizeId,
  stateRoot,
} from './lib-swarm-scope.mjs';
import { recordHostHookSessionStamp } from './lib-decision-gate.mjs';
import { recordWorkspaceWriteAttribution } from './lib-write-attribution.mjs';

function emitDecisionAndExit(host, decision) {
  const encoded = encodePreWriteDecision(host, decision);
  if (encoded.stderr) {
    process.stderr.write(encoded.stderr);
  }
  if (encoded.stdout) {
    process.stdout.write(encoded.stdout);
  }
  if (encoded.exitCode !== 0) {
    process.exit(encoded.exitCode);
  }
}

const WRITE_LIKE_TOOL_NAMES = new Set([
  'write',
  'edit',
  'multiedit',
  'notebookedit',
  'apply_patch',
  'patch',
  'write_file',
  'edit_file',
  'replace',
  'strreplace',
  'create_file',
  'replace_string_in_file',
  'multi_replace_string_in_file',
  'editnotebook',
  'pre_write_code',
  'beforefileedit',
]);

function isWriteOrPatchToolPayload(payload) {
  const candidates = [
    payload?.tool_name,
    payload?.tool,
    payload?.agent_action_name,
    payload?.hook_event_name === 'beforeFileEdit' ? 'beforefileedit' : '',
    payload?.toolCall?.name,
  ];
  return candidates.some((c) => typeof c === 'string' && WRITE_LIKE_TOOL_NAMES.has(c.trim().toLowerCase()));
}

function safeHasActiveWorkspaceGuard(cwd, sessionId) {
  if (process.env.EUREKA_SWARM_ACTIVE === '1' || process.env.EUREKA_SWARM_ROLE || process.env.EUREKA_SWARM_MAIN_ROOT) {
    return true;
  }
  const slug = pluginSlug();
  try {
    if (fs.existsSync(path.join(cwd, `.${slug}`, 'worktree-link.json'))) return true;
    if (fs.existsSync(ownershipFilePath(cwd))) return true;
    if (fs.existsSync(projectFilePath(cwd))) return true;
    if (isSwarmClusterLeaseActive(cwd, slug)) return true;
  } catch {
    return true;
  }
  if (sessionId) {
    const cleanId = sanitizeId(sessionId);
    if (fs.existsSync(path.join(stateRoot(), 'locks', `${cleanId}.json`))) return true;
    if (fs.existsSync(path.join(stateRoot(), 'freeze-sessions', `${cleanId}.txt`))) return true;
  }
  return false;
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  raw += chunk;
});
process.stdin.on('end', () => {
  let payload = {};
  const explicitHost = parseHostFlag(process.argv.slice(2));
  try {
    payload = JSON.parse(raw || '{}');
    const ctx = extractHookCommonContext(payload, process.argv.slice(2), explicitHost);
    const subInfo = ctx.transcriptPath
      ? inspectTranscriptSubagentIdentity(ctx.transcriptPath)
      : { isSubagent: false, role: null };
    const hasSubagentPayloadHint = Boolean(
      subInfo.isSubagent ||
        payload?.parent_thread_id ||
        payload?.parent_session_id ||
        payload?.parent_tool_use_id ||
        ctx.agentType
    );
    if (!hasSubagentPayloadHint) {
      recordHostHookSessionStamp(ctx.cwd, {
        host: ctx.host,
        sessionId: ctx.sessionId,
        transcriptPath: ctx.transcriptPath,
      });
    }
    const targets = extractPreWriteTargets(payload, ctx.host);

    if (targets.length === 0) {
      if (isWriteOrPatchToolPayload(payload) && safeHasActiveWorkspaceGuard(ctx.cwd, ctx.sessionId)) {
        emitDecisionAndExit(ctx.host, {
          allowed: false,
          reason: `[${pluginSlug()}-lock] Malformed or unparseable write/patch payload rejected while active guard is present (fail closed).`,
        });
        return;
      }
      emitDecisionAndExit(ctx.host, { allowed: true });
      return;
    }

    let resolvedRoleForAttr = subInfo.role || null;
    for (const target of targets) {
      const res = checkSwarmOwnership({
        conversationId: ctx.sessionId,
        transcriptPath: ctx.transcriptPath,
        filePath: target.filePath,
        cwd: ctx.cwd,
        toolName: target.toolName,
        appendMode: target.appendMode,
        agentType: ctx.agentType,
      });
      if (res.resolvedRole) resolvedRoleForAttr = res.resolvedRole;
      if (!res.allowed) {
        if (safeHasActiveWorkspaceGuard(ctx.cwd, ctx.sessionId)) {
          recordWorkspaceWriteAttribution(ctx.cwd, {
            actorRole: resolvedRoleForAttr,
            isForeground: !resolvedRoleForAttr && !hasSubagentPayloadHint,
            isSubagent: Boolean(resolvedRoleForAttr || hasSubagentPayloadHint),
            sessionId: ctx.sessionId,
            filePaths: [target.filePath],
            kind: 'write',
            allowed: false,
          });
        }
        emitDecisionAndExit(ctx.host, { allowed: false, reason: res.reason });
        return;
      }
    }

    if (safeHasActiveWorkspaceGuard(ctx.cwd, ctx.sessionId)) {
      recordWorkspaceWriteAttribution(ctx.cwd, {
        actorRole: resolvedRoleForAttr,
        isForeground: !resolvedRoleForAttr && !hasSubagentPayloadHint,
        isSubagent: Boolean(resolvedRoleForAttr || hasSubagentPayloadHint),
        sessionId: ctx.sessionId,
        filePaths: targets.map((t) => t.filePath),
        kind: 'write',
        allowed: true,
      });
    }

    emitDecisionAndExit(ctx.host, { allowed: true });
  } catch (err) {
    const fallbackHost = explicitHost || detectHostDialect(payload, process.argv.slice(2)) || 'antigravity';
    const cwd = payload?.cwd || process.cwd();
    const convId = String(payload?.conversationId || payload?.session_id || payload?.conversation_id || '');
    if (safeHasActiveWorkspaceGuard(cwd, convId)) {
      emitDecisionAndExit(fallbackHost, {
        allowed: false,
        reason: `[swarm-hook] Hook error while active guard is present (fail closed): ${err instanceof Error ? err.message : String(err)}`,
      });
    } else {
      emitDecisionAndExit(fallbackHost, { allowed: true });
    }
  }
});
