#!/usr/bin/env node
/**
 * Local patch to eve's stream emitter: tell the browser that a tool call has STARTED,
 * and what its script is about, while the model is still writing the call's input.
 *
 * Why: eve forwards a tool call only as `actions.requested`, which fires after the model has
 * finished writing the WHOLE input. For `kite__run_python` that input is the complete Python
 * script, so on a complex question the chat sat on "Making a plan…" for 10–25 s. The input
 * already streams to us (@ai-sdk/anthropic sends `eager_input_streaming: true` on streaming
 * requests) and eve's emitter simply drops the `tool-input-start` / `tool-input-delta` parts.
 *
 * What the patch adds to `emitStreamContent` (node_modules/eve/dist/src/harness/emission.js):
 *   tool-input-start  → one `action.drafting` event { callId, toolName, sequence, stepIndex, turnId }
 *   tool-input-delta  → at most one more `action.drafting` event, adding `preview` = the first
 *                       line of the input's FIRST field once it has streamed (for run_python that
 *                       is the script's `# …` comment the app uses as the step label)
 * So at most two extra events per tool call. Provider-executed and excluded tools
 * (ask_question, final output, runtime actions) are skipped. Nothing else changes: the event
 * goes through eve's normal emit path (stream + hooks), and eve's own client reducer ignores
 * unknown event types, so only our UI reads it (lib/v2/answer-parts.ts).
 *
 * Idempotent (marker comment). Runs on postinstall (warns on mismatch) and before dev/build
 * with --strict (fails on mismatch, so an eve upgrade can't silently drop the feature).
 * Remove once eve streams tool input natively.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EVE_VERSION = '0.22.1';
export const MARKER = '/*zap:action-drafting*/';

/**
 * The first line of the first field of a streaming JSON tool input, once it is known.
 * Returns `undefined` while more input is needed, '' when there is nothing to show
 * (first value not a string, or no line break within 8,000 chars), else the trimmed line
 * (≤ 200 chars). Self-contained: it is injected into eve's emitter via toString().
 */
export function draftPreview(s) {
  const m = /^\s*\{\s*"(?:[^"\\]|\\.)*"\s*:\s*"((?:[^"\\]|\\[^n])*)(\\n|")/.exec(s);
  if (m === null) {
    if (/^\s*\{\s*"(?:[^"\\]|\\.)*"\s*:\s*[^"\s]/.test(s)) return '';
    return s.length > 8000 ? '' : undefined;
  }
  let line;
  try {
    line = JSON.parse(`"${m[1]}"`);
  } catch {
    return '';
  }
  return line.trim().slice(0, 200);
}

const FN_ANCHOR = 'async function emitStreamContent(a,o,s,c){';
const CASE_ANCHOR = 'case`reasoning-delta`:await _.flush(),';

const CASES =
  'case`tool-input-start`:if(t.providerExecuted!==!0&&!(c!==void 0&&c.excludedActionToolNames.has(t.toolName))){' +
  '__zapDrafts.set(t.id,{toolName:t.toolName,buf:``,done:!1});' +
  'await a({data:{callId:t.id,toolName:t.toolName,sequence:o.sequence,stepIndex:o.stepIndex,turnId:o.turnId},type:`action.drafting`})}break;' +
  'case`tool-input-delta`:{let __zd=__zapDrafts.get(t.id);if(__zd!==void 0&&!__zd.done){__zd.buf+=t.delta;' +
  'let __zp=__zapDraftPreview(__zd.buf);if(__zp!==void 0){__zd.done=!0,__zd.buf=``;' +
  '__zp.length>0&&await a({data:{callId:t.id,toolName:__zd.toolName,preview:__zp,sequence:o.sequence,stepIndex:o.stepIndex,turnId:o.turnId},type:`action.drafting`})}}break}';

/** Applies the patch to emission.js source text. Throws when the anchors are not there. */
export function patchSource(src) {
  if (src.includes(MARKER)) return { src, changed: false };
  if (src.split(FN_ANCHOR).length !== 2) throw new Error('emitStreamContent signature not found exactly once');
  if (src.split(CASE_ANCHOR).length !== 2) throw new Error('reasoning-delta case not found exactly once');
  const helper = `${MARKER}const __zapDraftPreview=${draftPreview.toString()};`;
  const out = src
    .replace(FN_ANCHOR, `${helper}${FN_ANCHOR}let __zapDrafts=new Map;`)
    .replace(CASE_ANCHOR, `${CASES}${CASE_ANCHOR}`);
  return { src: out, changed: true };
}

function main() {
  const strict = process.argv.includes('--strict');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const fail = (msg) => {
    const text = `[patch-eve] ${msg}\n[patch-eve] Steps will again appear only after the whole script is written ("Making a plan…" stalls). Update scripts/patch-eve.mjs for this eve version.`;
    if (strict) {
      console.error(text);
      process.exit(1);
    }
    console.warn(text);
    process.exit(0);
  };
  let version;
  try {
    version = JSON.parse(readFileSync(join(root, 'node_modules/eve/package.json'), 'utf8')).version;
  } catch {
    return fail('eve is not installed.');
  }
  const file = join(root, 'node_modules/eve/dist/src/harness/emission.js');
  const src = readFileSync(file, 'utf8');
  if (src.includes(MARKER)) return; // already patched
  if (version !== EVE_VERSION) return fail(`eve ${version} installed, patch written for ${EVE_VERSION}.`);
  try {
    writeFileSync(file, patchSource(src).src);
    console.log(`[patch-eve] eve ${version}: tool-input drafting events enabled.`);
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
