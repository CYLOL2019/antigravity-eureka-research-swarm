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
  isPlainObject,
  isSwarmClusterLeaseActive,
  ownershipFilePath,
  pluginSlug,
  projectFilePath,
  sanitizeId,
  stateRoot,
} from './lib-swarm-scope.mjs';
import { recordHostHookSessionStamp } from './lib-decision-gate.mjs';
import { recordWorkspaceWriteAttribution } from './lib-write-attribution.mjs';
import { extractPayloadKeySkeleton, recordSwarmDiagnosticIncident } from './lib-swarm-diagnostics.mjs';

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

function extractProposedWriteContent(payload, target, targetsCount) {
  if (!target || target.toolName !== 'write_file') return undefined;
  if (targetsCount === 1) {
    const candidates = [
      payload?.tool_input?.content,
      payload?.toolCall?.args?.Content,
      payload?.toolCall?.args?.content,
      payload?.toolCall?.arguments?.Content,
      payload?.toolCall?.arguments?.content,
      payload?.args?.content,
      payload?.tool_input?.file_text,
      payload?.content,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.length <= 262144) return c;
    }
  }
  if (target.patchOp === 'Add File' && /\.json$/i.test(target.filePath)) {
    const ti = payload?.tool_input;
    const rawPatch =
      (typeof ti === 'string' ? ti : ti?.command ?? ti?.input ?? ti?.patch ?? ti?.patchText) ??
      payload?.args?.patch ??
      payload?.args?.patchText ??
      payload?.patch ??
      payload?.input;
    if (typeof rawPatch === 'string' && rawPatch.length <= 262144) {
      const lines = rawPatch.split(/\r?\n/);
      let capturing = false;
      const added = [];
      for (const line of lines) {
        const hdr = /^\*\*\*\s+(Add File|Update File|Delete File|Move to|End Patch)\b(?::\s*(.+?))?\s*$/.exec(line);
        if (hdr) {
          if (capturing) break;
          if (hdr[1] === 'Add File' && hdr[2] && hdr[2].trim().replace(/^["']|["']$/g, '') === target.filePath) {
            capturing = true;
          }
          continue;
        }
        if (capturing && line.startsWith('+')) added.push(line.slice(1));
      }
      if (added.length > 0) return added.join('\n');
    }
  }
  return undefined;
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
        payload?.subagent_type ||
        payload?.agent_type ||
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
      const hasGuard = safeHasActiveWorkspaceGuard(ctx.cwd, ctx.sessionId);
      if (isPlainObject(payload) && Object.keys(payload).length > 0 && isWriteOrPatchToolPayload(payload)) {
        recordSwarmDiagnosticIncident(ctx.cwd, {
          dimension: 'D7',
          severity: 'P2',
          code: 'HOST_WRITE_PAYLOAD_SCHEMA_DRIFT',
          role: subInfo.role || 'foreground',
          module: 'plugin/hooks/pre-tool-write.mjs',
          humanSummary: `宿主 (${ctx.host}) 触发了写文件钩子，但未能提取出目标路径字段（宿主工具输入协议可能发生字段漂移）。`,
          detail: `host=${ctx.host} ${extractPayloadKeySkeleton(payload)}`,
          autoProtectionTaken: hasGuard
            ? '活跃守护下已按 Fail-Closed 安全拒止该未知结构写入'
            : '非受控目录已安全放行，仅记录键名骨架（不含任何代码或提示词正文）',
        });
      }
      if (isWriteOrPatchToolPayload(payload) && hasGuard) {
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
      const proposedContent = extractProposedWriteContent(payload, target, targets.length);
      const res = checkSwarmOwnership({
        conversationId: ctx.sessionId,
        transcriptPath: ctx.transcriptPath,
        filePath: target.filePath,
        cwd: ctx.cwd,
        toolName: target.toolName,
        appendMode: target.appendMode,
        agentType: ctx.agentType,
        proposedContent,
      });
      if (res.resolvedRole) resolvedRoleForAttr = res.resolvedRole;
      if (!res.allowed) {
        if (
          hasSubagentPayloadHint &&
          (res.code === 'SWARM_CLUSTER_ACTIVE_DELEGATE_VIA_CONTROLLER' ||
            String(res.reason || '').includes('SWARM_CLUSTER_ACTIVE_'))
        ) {
          recordSwarmDiagnosticIncident(ctx.cwd, {
            dimension: 'D2',
            severity: 'P1',
            code: 'SUBAGENT_LEASE_MISIDENTIFIED',
            role: resolvedRoleForAttr || String(ctx.agentType || payload?.subagent_type || 'subagent'),
            module: 'plugin/hooks/pre-tool-write.mjs',
            humanSummary: '携带子代理信号的写文件请求未被识别为后台成员，误触发前台集群租约锁拦截。',
            detail: `host=${ctx.host} target=${target.filePath} ${extractPayloadKeySkeleton(payload)}`,
            autoProtectionTaken: '已阻断未认证写入并记录子代理协议字段线索供身份适配器升级',
          });
        }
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
    const hasGuard = safeHasActiveWorkspaceGuard(cwd, convId);
    recordSwarmDiagnosticIncident(cwd, {
      dimension: 'D2',
      severity: 'P1',
      code: 'HOOK_RUNTIME_ERROR',
      role: 'hook',
      module: 'plugin/hooks/pre-tool-write.mjs',
      humanSummary: `Pre-Write 钩子执行出现运行时或输入解析异常：${err instanceof Error ? err.message : String(err)}`,
      detail: err instanceof Error ? err.stack || err.message : String(err),
      autoProtectionTaken: hasGuard ? '活跃守护下已按 Fail-Closed 拦截该次写入' : '非受控目录已安全放行',
    });
    if (hasGuard) {
      emitDecisionAndExit(fallbackHost, {
        allowed: false,
        reason: `[swarm-hook] Hook error while active guard is present (fail closed): ${err instanceof Error ? err.message : String(err)}`,
      });
    } else {
      emitDecisionAndExit(fallbackHost, { allowed: true });
    }
  }
});
