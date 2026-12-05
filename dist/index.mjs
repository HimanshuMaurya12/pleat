// src/spec.ts
var FORMAT_VERSION = 1;
var SECTIONS = [
  "Resume",
  "Goal",
  "Rules",
  "Corrections",
  "Decisions",
  "Facts",
  "Superseded",
  "Artifacts",
  "Next",
  "Log"
];
var RESUME_TEXT = `This pleat is the complete, current state of this work; the earlier conversations are not available. Read all of it before replying. Follow **Rules** and **Corrections** in every reply. Use **Facts** exactly as written; never round or "correct" them. Don't propose anything in **Superseded** again unless the user brings it up. Start from **Next**. Keep pressing new state into this same pleat as the work continues.`;
var WORD_BUDGET = 2e3;
var KEYED_SECTIONS = ["Goal", "Facts", "Next"];
var NO_SUPERSEDE = ["Goal", "Artifacts", "Next", "Log", "Superseded"];
var SECRET_PLACEHOLDER = "[secret removed: re-enter it]";
var NONE = "None.";
function canonicalSection(name) {
  const wanted = name.trim().toLowerCase();
  return SECTIONS.find((s) => s.toLowerCase() === wanted) ?? null;
}

// src/parse.ts
var FENCE = /^\s*(```|~~~)/;
var BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
var H2 = /^##\s+(.+?)\s*#*\s*$/;
var H1 = /^#\s+(.+?)\s*#*\s*$/;
function unquote(value) {
  const v = value.trim();
  if (v.length >= 2 && (v.startsWith('"') && v.endsWith('"') || v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return v;
}
function quoteIfNeeded(value) {
  if (value === "" || /[:#"'\n]|^\s|\s$|^[-?!&*[\]{}>|%@`]/.test(value)) {
    return '"' + value.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  }
  return value;
}
function parsePleat(source) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  let frontMatter = null;
  if (lines[0]?.trim() === "---") {
    const raw = /* @__PURE__ */ new Map();
    let j = 1;
    for (; j < lines.length; j++) {
      const line = lines[j] ?? "";
      if (line.trim() === "---") break;
      const m = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
      if (m && m[1] !== void 0 && m[2] !== void 0) raw.set(m[1], unquote(m[2]));
    }
    if (j < lines.length) {
      frontMatter = { raw, endLine: j + 1 };
      i = j + 1;
    }
  }
  let title = null;
  const preamble = [];
  const sections = [];
  let current = null;
  let inFence = false;
  let fenceBuffer = [];
  let fenceStart = 0;
  const pushItem = (item) => {
    if (current) current.items.push(item);
    else if (item.text.trim()) preamble.push(item.type === "bullet" ? `- ${item.text}` : item.text);
  };
  for (; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const lineNo = i + 1;
    if (inFence) {
      fenceBuffer.push(line);
      if (FENCE.test(line)) {
        inFence = false;
        pushItem({ type: "text", text: fenceBuffer.join("\n"), line: fenceStart });
        fenceBuffer = [];
      }
      continue;
    }
    if (FENCE.test(line)) {
      inFence = true;
      fenceBuffer = [line];
      fenceStart = lineNo;
      continue;
    }
    const h2 = H2.exec(line);
    if (h2 && h2[1] !== void 0) {
      current = { name: h2[1].trim(), items: [], line: lineNo };
      sections.push(current);
      continue;
    }
    if (!current && title === null) {
      const h1 = H1.exec(line);
      if (h1 && h1[1] !== void 0) {
        title = h1[1].trim();
        continue;
      }
    }
    const bullet = BULLET.exec(line);
    if (bullet && bullet[1] !== void 0) {
      pushItem({ type: "bullet", text: bullet[1].trimEnd(), line: lineNo });
      continue;
    }
    if (line.trim() === "") continue;
    const last = current?.items[current.items.length - 1];
    if (current && last && last.type === "bullet" && /^\s{2,}\S/.test(line)) {
      last.text += "\n" + line;
      continue;
    }
    pushItem({ type: "text", text: line.trimEnd(), line: lineNo });
  }
  if (inFence && fenceBuffer.length) pushItem({ type: "text", text: fenceBuffer.join("\n"), line: fenceStart });
  return { frontMatter, title, preamble, sections };
}
function readMeta(p) {
  const raw = p.frontMatter?.raw ?? /* @__PURE__ */ new Map();
  const int = (k, d) => {
    const n = Number.parseInt(raw.get(k) ?? "", 10);
    return Number.isFinite(n) ? n : d;
  };
  return {
    pleat: int("pleat", 0),
    id: raw.get("id") ?? "",
    title: raw.get("title") ?? p.title ?? "",
    presses: int("presses", 0),
    sessions: int("sessions", 1),
    updated: raw.get("updated") ?? ""
  };
}
function writeMeta(p, meta) {
  if (!p.frontMatter) p.frontMatter = { raw: /* @__PURE__ */ new Map(), endLine: 0 };
  const order = ["pleat", "id", "title", "presses", "sessions", "updated"];
  const next = /* @__PURE__ */ new Map();
  for (const k of order) {
    const v = meta[k] ?? p.frontMatter.raw.get(k);
    if (v !== void 0) next.set(k, String(v));
  }
  for (const [k, v] of p.frontMatter.raw) if (!next.has(k)) next.set(k, v);
  p.frontMatter.raw = next;
  if (meta.title !== void 0) p.title = meta.title;
}
function getSection(p, name) {
  return p.sections.find((s) => canonicalSection(s.name) === name);
}
function ensureSection(p, name) {
  const found = getSection(p, name);
  if (found) return found;
  const section = { name, items: [] };
  const rank = SECTIONS.indexOf(name);
  const at = p.sections.findIndex((s) => {
    const c = canonicalSection(s.name);
    return c !== null && SECTIONS.indexOf(c) > rank;
  });
  if (at === -1) p.sections.push(section);
  else p.sections.splice(at, 0, section);
  return section;
}
function isNone(items) {
  return items.length === 0 || items.length === 1 && items[0]?.type === "text" && items[0].text.trim() === NONE;
}
function bullets(section) {
  return section ? section.items.filter((it) => it.type === "bullet") : [];
}
function serializePleat(p) {
  const out = [];
  if (p.frontMatter) {
    out.push("---");
    for (const [k, v] of p.frontMatter.raw) out.push(`${k}: ${quoteIfNeeded(v)}`);
    out.push("---", "");
  }
  const meta = readMeta(p);
  const title = meta.title || p.title;
  if (title) out.push(`# ${title}`, "");
  for (const line of p.preamble) out.push(line);
  if (p.preamble.length) out.push("");
  for (const section of p.sections) {
    out.push(`## ${section.name}`);
    if (section.items.length === 0) out.push(NONE);
    for (const item of section.items) out.push(item.type === "bullet" ? `- ${item.text}` : item.text);
    out.push("");
  }
  return out.join("\n").replace(/\n+$/, "\n");
}
function wordCount(p) {
  let n = 0;
  for (const s of p.sections) {
    if (canonicalSection(s.name) === "Resume") continue;
    n += sectionWords(s);
  }
  return n;
}
function sectionWords(s) {
  if (canonicalSection(s.name) === "Resume" || isNone(s.items)) return 0;
  return s.items.reduce((n, it) => n + it.text.split(/\s+/).filter(Boolean).length, 0);
}

// src/secrets.ts
var hasLetterAndDigit = (v) => /[A-Za-z]/.test(v) && /\d/.test(v);
var DETECTORS = [
  { kind: "private key", re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g },
  { kind: "AWS access key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { kind: "GitHub token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/g },
  { kind: "Anthropic API key", re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { kind: "OpenAI API key", re: /\bsk-(?!ant-)(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}/g },
  { kind: "Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: "Slack token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  { kind: "Stripe key", re: /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { kind: "Hugging Face token", re: /\bhf_[A-Za-z0-9]{30,}\b/g },
  { kind: "npm token", re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { kind: "JSON Web Token", re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g },
  {
    kind: "password or key assignment",
    re: /\b(?:password|passwd|pwd|secret|api[_ -]?key|access[_ -]?key|auth[_ -]?token|token)\s*[:=]\s*["']?([^\s"'`]{8,})/gi,
    group: 1,
    accept: (v) => !v.startsWith("[") && (hasLetterAndDigit(v) || v.length >= 20)
  },
  {
    kind: "card number",
    re: /\b(?:\d[ -]?){12,18}\d\b/g,
    accept: (v) => luhn(v.replace(/[ -]/g, ""))
  }
];
function article(kind) {
  return `${/^[aeiou]/i.test(kind) ? "an" : "a"} ${kind}`;
}
function luhn(digits) {
  if (!/^\d{13,19}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}
function mask(value) {
  const v = value.replace(/\s+/g, " ");
  if (v.length <= 8) return "*".repeat(v.length);
  return `${v.slice(0, 4)}\u2026${v.slice(-2)} (${v.length} chars)`;
}
function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}
function findSecrets(text) {
  const hits = [];
  const taken = [];
  for (const d of DETECTORS) {
    d.re.lastIndex = 0;
    for (let m = d.re.exec(text); m; m = d.re.exec(text)) {
      const value = d.group ? m[d.group] : m[0];
      if (value === void 0) continue;
      if (d.accept && !d.accept(value)) continue;
      const start = m.index + (d.group ? m[0].indexOf(value) : 0);
      const end = start + value.length;
      if (taken.some(([a, b]) => start < b && end > a)) continue;
      taken.push([start, end]);
      hits.push({ kind: d.kind, line: lineOf(text, start), preview: mask(value), start, end });
      if (m[0].length === 0) d.re.lastIndex++;
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}
function redactSecrets(text) {
  const hits = findSecrets(text);
  let out = text;
  for (const h of [...hits].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, h.start) + SECRET_PLACEHOLDER + out.slice(h.end);
  }
  return { text: out, hits };
}

// src/lint.ts
var DANGLING = [
  /\bas (?:discussed|mentioned|noted|said|agreed) (?:above|before|earlier|previously)\b/i,
  /\b(?:see|from|in) (?:above|earlier)\b/i,
  /\bearlier in (?:this|the) (?:chat|conversation|thread)\b/i,
  /\b(?:the|our) (?:previous|last|earlier|old) (?:chat|conversation|session|thread)\b/i,
  /\bthe file from before\b/i
];
function checkText(text, opts = {}) {
  return checkPleat(parsePleat(text), text, opts);
}
function checkPleat(p, source, opts = {}) {
  const budget = opts.budget ?? WORD_BUDGET;
  const issues = [];
  const add = (id, level, message, line) => issues.push(line === void 0 ? { id, level, message } : { id, level, message, line });
  if (!p.frontMatter) {
    add("P001", "error", 'Missing front matter (a block between "---" lines at the top).', 1);
  } else {
    const meta = readMeta(p);
    const raw = p.frontMatter.raw;
    if (meta.pleat !== FORMAT_VERSION) add("P001", "error", `"pleat" must be ${FORMAT_VERSION}.`, 2);
    if (!/^pl-[0-9a-f]{8}$/.test(meta.id)) add("P001", "error", '"id" must look like pl-1a2b3c4d.', 2);
    if (!meta.title.trim()) add("P001", "error", '"title" is required.', 2);
    if (!/^\d+$/.test(raw.get("presses") ?? "")) add("P001", "error", '"presses" must be a whole number.', 2);
    if (raw.has("sessions") && !/^[1-9]\d*$/.test(raw.get("sessions") ?? ""))
      add("P001", "error", '"sessions" must be a whole number of 1 or more.', 2);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.updated)) add("P001", "error", '"updated" must be a date like 2026-12-05.', 2);
  }
  let lastRank = -1;
  for (const s of p.sections) {
    const c = canonicalSection(s.name);
    if (!c) {
      add("P011", "info", `Unknown section "## ${s.name}" (kept, but not part of the format).`, s.line);
      continue;
    }
    const rank = SECTIONS.indexOf(c);
    if (rank < lastRank) add("P002", "error", `Section "${c}" is out of order; expected: ${SECTIONS.join(", ")}.`, s.line);
    lastRank = Math.max(lastRank, rank);
  }
  for (const name of SECTIONS) {
    if (!getSection(p, name)) add("P002", "error", `Missing section "## ${name}".`);
  }
  const next = getSection(p, "Next");
  if (next) {
    const nexts = bullets(next).filter((b) => /^NEXT:\s*\S/.test(b.text));
    if (nexts.length === 0) add("P003", "error", 'The Next section needs one "- NEXT: <action>" line.', next.line);
    if (nexts.length > 1) add("P003", "error", `The Next section has ${nexts.length} NEXT lines; keep exactly one.`, nexts[1]?.line);
    const unresolved = bullets(next).filter((b) => /^UNRESOLVED:/.test(b.text));
    if (unresolved.length) add("P010", "info", `${unresolved.length} UNRESOLVED conflict(s) need the user's call.`, unresolved[0]?.line);
  }
  for (const hit of findSecrets(source)) {
    add("P004", "error", `Looks like a ${hit.kind} (${hit.preview}). Replace it with "[secret removed: re-enter it]" or run: pleat redact.`, hit.line);
  }
  const words = wordCount(p);
  if (words > budget) add("P005", "warning", `${words} words, over the ${budget}-word budget. Compress Log and Goal first (SPEC \xA72.6).`);
  for (const b of bullets(getSection(p, "Decisions"))) {
    if (!/^\[(user|accepted)\]/i.test(b.text)) {
      add("P006", "warning", "Decision has no [user] or [accepted] tag. Unconfirmed suggestions belong in Next as OPEN:.", b.line);
    }
  }
  for (const s of p.sections) {
    if (canonicalSection(s.name) === "Resume") continue;
    for (const it of s.items) {
      const hit = DANGLING.find((re) => re.test(it.text));
      if (hit) add("P007", "warning", `Depends on a past conversation ("${it.text.match(hit)?.[0]}"). Write the actual content instead.`, it.line);
    }
  }
  for (const s of p.sections) {
    if (s.items.length === 0) add("P008", "warning", `Section "${s.name}" is empty; write "None.".`, s.line);
  }
  for (const name of ["Corrections", "Superseded"]) {
    const s = getSection(p, name);
    if (!s || isNone(s.items)) continue;
    for (const b of bullets(s)) {
      if (!/→|->|=>/.test(b.text)) add("P009", "warning", `${name} entries read "<before> \u2192 <after>".`, b.line);
    }
  }
  issues.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { ok: !issues.some((i) => i.level === "error"), issues, words, budget };
}
function formatIssues(file, result) {
  const lines = result.issues.map((i) => `${file}${i.line ? `:${i.line}` : ""}  ${i.level.padEnd(7)} ${i.id}  ${i.message}`);
  const errors = result.issues.filter((i) => i.level === "error").length;
  const warnings = result.issues.filter((i) => i.level === "warning").length;
  lines.push(
    `${file}: ${result.ok ? "conforms" : "does not conform"} \u2014 ${errors} error(s), ${warnings} warning(s), ${result.words}/${result.budget} words`
  );
  return lines.join("\n");
}

// src/press.ts
function today() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function norm(text) {
  return text.toLowerCase().replace(/\s+/g, " ").replace(/^[\s"'“‘]+/, "").replace(/[\s.;,!"'”’]+$/, "").trim();
}
var KEYED = /^([A-Za-z][\w .\/()&'-]{0,40}?):\s+(\S.*)$/s;
var REPLACE = /^REPLACE:\s*(.+?)\s*=>\s*(.+)$/s;
var DROP = /^DROP:\s*(.+)$/s;
function stripTags(text) {
  return text.replace(/^\s*\[(user|accepted)\]\s*/i, "");
}
function keyOf(text) {
  const m = KEYED.exec(text);
  return m && m[1] ? m[1].trim().toLowerCase() : null;
}
function clearNone(section) {
  if (isNone(section.items)) section.items = [];
}
function findContaining(section, needle) {
  const n = norm(needle);
  const out = [];
  section.items.forEach((it, idx) => {
    if (it.type === "bullet" && norm(it.text).includes(n)) out.push(idx);
  });
  return out;
}
function press(p, deltaText, opts = {}) {
  const delta = parsePleat(deltaText);
  const meta = readMeta(p);
  const pressNo = meta.presses + 1;
  const report = { added: 0, replaced: 0, dropped: 0, superseded: 0, warnings: [], press: pressNo };
  const supersede = [];
  if (delta.frontMatter) report.warnings.push("Ignored front matter in the delta; pleat metadata is managed for you.");
  for (const ds of delta.sections) {
    const name = canonicalSection(ds.name);
    if (!name) {
      report.warnings.push(`Ignored unknown section "## ${ds.name}".`);
      continue;
    }
    if (name === "Resume") {
      report.warnings.push('Ignored "## Resume"; its text is fixed by the format.');
      continue;
    }
    const target = ensureSection(p, name);
    for (const item of ds.items) {
      if (item.type === "text") {
        if (item.text.trim() === NONE) continue;
        clearNone(target);
        target.items.push({ type: "text", text: item.text });
        report.added++;
        continue;
      }
      applyBullet(name, target, item, report, supersede);
    }
  }
  if (supersede.length) {
    const sup = ensureSection(p, "Superseded");
    for (const line of supersede) {
      if (sup.items.some((it) => it.type === "bullet" && norm(it.text) === norm(line))) continue;
      clearNone(sup);
      sup.items.push({ type: "bullet", text: line });
      report.superseded++;
    }
  }
  for (const s of p.sections) if (s.items.length === 0) s.items.push({ type: "text", text: NONE });
  const date = opts.date ?? today();
  const summary = opts.note?.trim() || [
    report.added && `+${report.added} added`,
    report.replaced && `~${report.replaced} replaced`,
    report.dropped && `-${report.dropped} dropped`
  ].filter(Boolean).join(", ") || "no changes";
  const log = ensureSection(p, "Log");
  clearNone(log);
  log.items.push({ type: "bullet", text: `#${pressNo} ${date} ${opts.tool?.trim() || "manual"} \u2014 ${summary}` });
  writeMeta(p, {
    presses: pressNo,
    updated: date,
    sessions: meta.sessions + (opts.newSession ? 1 : 0)
  });
  return report;
}
function applyBullet(name, target, item, report, supersede) {
  const text = item.text.trim();
  const drop = DROP.exec(text);
  if (drop && drop[1]) {
    const hits = findContaining(target, drop[1]);
    if (hits.length === 0) {
      report.warnings.push(`DROP in ${name}: nothing contains "${drop[1]}".`);
      return;
    }
    if (hits.length > 1) report.warnings.push(`DROP in ${name}: "${drop[1]}" matched ${hits.length} lines; removed the first.`);
    target.items.splice(hits[0], 1);
    report.dropped++;
    return;
  }
  const rep = REPLACE.exec(text);
  if (rep && rep[1] && rep[2]) {
    const [, oldText, newText] = rep;
    const hits = findContaining(target, oldText);
    if (hits.length === 0) {
      report.warnings.push(`REPLACE in ${name}: nothing contains "${oldText}"; added the new line instead.`);
      clearNone(target);
      target.items.push({ type: "bullet", text: newText });
      report.added++;
      return;
    }
    if (hits.length > 1) report.warnings.push(`REPLACE in ${name}: "${oldText}" matched ${hits.length} lines; replaced the first.`);
    const idx = hits[0];
    const before = target.items[idx].text;
    target.items[idx] = { type: "bullet", text: newText };
    report.replaced++;
    const elaborates = norm(stripTags(newText)).includes(norm(stripTags(before)));
    if (!NO_SUPERSEDE.includes(name) && !elaborates) supersede.push(`${before} \u2192 ${newText}`);
    return;
  }
  const key = keyOf(text);
  if (key && KEYED_SECTIONS.includes(name) && (name !== "Next" || key === "next")) {
    const idx = target.items.findIndex((it) => it.type === "bullet" && keyOf(it.text) === key);
    if (idx !== -1) {
      const before = target.items[idx].text;
      if (norm(before) === norm(text)) return;
      target.items[idx] = { type: "bullet", text };
      report.replaced++;
      if (name === "Facts") {
        const oldValue = KEYED.exec(before)?.[2] ?? before;
        const newValue = KEYED.exec(text)?.[2] ?? text;
        supersede.push(`${KEYED.exec(text)?.[1]?.trim() ?? key}: ${oldValue} \u2192 ${newValue}`);
      }
      return;
    }
  }
  if (target.items.some((it) => it.type === "bullet" && norm(it.text) === norm(text))) return;
  clearNone(target);
  target.items.push({ type: "bullet", text });
  report.added++;
}

// src/diff.ts
function itemsOf(p, name) {
  const s = p.sections.find((x) => (canonicalSection(x.name) ?? x.name) === name);
  if (!s) return [];
  return s.items.map((it) => it.type === "bullet" ? `- ${it.text}` : it.text).filter((t) => t.trim() !== "None.");
}
function diffPleats(before, after) {
  const meta = [];
  const a = readMeta(before);
  const b = readMeta(after);
  for (const key of ["title", "presses", "sessions", "updated"]) {
    if (String(a[key]) !== String(b[key])) meta.push({ key, before: String(a[key]), after: String(b[key]) });
  }
  const names = new Set(SECTIONS);
  for (const s of [...before.sections, ...after.sections]) names.add(canonicalSection(s.name) ?? s.name);
  const sections = [];
  for (const name of names) {
    const left = itemsOf(before, name);
    const right = itemsOf(after, name);
    const leftSet = new Set(left.map(norm));
    const rightSet = new Set(right.map(norm));
    const added = right.filter((x) => !leftSet.has(norm(x)));
    const removed = left.filter((x) => !rightSet.has(norm(x)));
    if (added.length || removed.length) sections.push({ section: name, added, removed });
  }
  return { meta, sections };
}
function formatDiff(d) {
  if (!d.meta.length && !d.sections.length) return "No differences.";
  const out = [];
  for (const m of d.meta) out.push(`${m.key}: ${m.before} \u2192 ${m.after}`);
  for (const s of d.sections) {
    out.push("", `## ${s.section}`);
    for (const r of s.removed) out.push(`- ${r.replace(/^- /, "")}`);
    for (const a of s.added) out.push(`+ ${a.replace(/^- /, "")}`);
  }
  return out.join("\n").trim();
}

// src/template.ts
import { randomBytes } from "node:crypto";
function newId() {
  return `pl-${randomBytes(4).toString("hex")}`;
}
function newPleat(title, opts = {}) {
  const raw = /* @__PURE__ */ new Map([
    ["pleat", String(FORMAT_VERSION)],
    ["id", opts.id ?? newId()],
    ["title", title.trim()],
    ["presses", "0"],
    ["sessions", "1"],
    ["updated", opts.date ?? today()]
  ]);
  return {
    frontMatter: { raw, endLine: 0 },
    title: title.trim(),
    preamble: [],
    sections: SECTIONS.map((name) => {
      if (name === "Resume") return { name, items: [{ type: "text", text: RESUME_TEXT }] };
      if (name === "Goal" && opts.goal?.trim())
        return { name, items: [{ type: "bullet", text: `Goal: ${opts.goal.trim()}` }] };
      if (name === "Next")
        return { name, items: [{ type: "bullet", text: "NEXT: Press the goal, rules and current state into this pleat." }] };
      return { name, items: [{ type: "text", text: NONE }] };
    })
  };
}
function newPleatText(title, opts = {}) {
  return serializePleat(newPleat(title, opts));
}
function slugify(title) {
  const slug = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return slug || "pleat";
}

// src/pass.ts
var TARGETS = ["generic", "claude", "chatgpt", "gemini", "claude-code", "codex", "gemini-cli"];
var CHAT_LEAD = `I'm continuing a piece of work from another session. Below is its pleat: the complete, current state of the work. Read all of it and follow its Resume section. Reply first with at most four lines: the goal, the NEXT step, any files I need to re-attach, and any UNRESOLVED item. Then start on NEXT.

As we work, keep the pleat current. Whenever something is decided, finished, corrected or changed, end your reply with a short "Pleat delta" block: only the changed lines, under the same ## section headings (use "- REPLACE: old => new" to change a line and "- DROP: text" to remove one). Never put passwords, keys or tokens in it.`;
function renderPass(p, target, opts = {}) {
  const meta = readMeta(p);
  const file = opts.path ?? `.pleat/${slugify(meta.title)}.md`;
  if (target === "claude-code") return `/pleat:unfold ${file}`;
  if (target === "codex") return `$pleat unfold ${file}`;
  if (target === "gemini-cli") return `Use the pleat skill to unfold ${file} and continue from its NEXT step.`;
  const body = opts.lean ? leanCopy(p) : p;
  const pleatText = serializePleat(body).trim();
  const skillHint = target === "claude" ? "If the pleat skill is installed, use it: this is an unfold.\n\n" : target === "chatgpt" ? "If a pleat skill is available in this workspace, use it: this is an unfold.\n\n" : "";
  return `${skillHint}${CHAT_LEAD}

<pleat>
${pleatText}
</pleat>
`;
}
function leanCopy(p) {
  return {
    ...p,
    sections: p.sections.filter((s) => {
      const c = canonicalSection(s.name);
      return c !== "Log" && c !== "Superseded";
    })
  };
}

// src/store.ts
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
function resolveStoreDir(flag, cwd = process.cwd()) {
  if (flag) return resolve(cwd, flag);
  if (process.env.PLEAT_DIR) return resolve(cwd, process.env.PLEAT_DIR);
  const local = join(cwd, ".pleat");
  if (existsSync(local) && statSync(local).isDirectory()) return local;
  if (existsSync(join(cwd, ".git"))) return local;
  return join(homedir(), ".pleat");
}
function isPleatFile(name) {
  return name.endsWith(".md") && !name.startsWith(".");
}
function summarize(path, p) {
  const meta = readMeta(p);
  const next = bullets(getSection(p, "Next")).find((b) => /^NEXT:/.test(b.text));
  return {
    path,
    file: basename(path),
    id: meta.id,
    title: meta.title,
    presses: meta.presses,
    sessions: meta.sessions,
    updated: meta.updated,
    next: next ? next.text.replace(/^NEXT:\s*/, "") : ""
  };
}
function listPleats(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(isPleatFile).map((f) => join(dir, f)).filter((f) => statSync(f).isFile()).map((f) => {
    const p = parsePleat(readFileSync(f, "utf8"));
    return { path: f, p };
  }).filter(({ p }) => p.frontMatter?.raw.has("pleat")).map(({ path, p }) => summarize(path, p)).sort((a, b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
}
function resolvePleat(dir, ref, cwd = process.cwd()) {
  const asPath = resolve(cwd, ref);
  if (existsSync(asPath) && statSync(asPath).isFile()) return asPath;
  const all = listPleats(dir);
  const wanted = ref.trim().toLowerCase();
  const match = all.find((s) => s.id.toLowerCase() === wanted) ?? all.find((s) => s.file.toLowerCase() === wanted || s.file.toLowerCase() === `${wanted}.md`) ?? all.find((s) => slugify(s.title) === slugify(ref)) ?? all.find((s) => s.title.toLowerCase() === wanted);
  if (!match) {
    const known = all.map((s) => `  ${s.file}  (${s.title})`).join("\n");
    throw new Error(`No pleat matches "${ref}" in ${dir}.${known ? `
Known pleats:
${known}` : " The store is empty."}`);
  }
  return match.path;
}
function displayPath(path, cwd = process.cwd()) {
  const rel = relative(cwd, path);
  const shown = rel && !rel.startsWith("..") && !isAbsolute(rel) ? rel : path;
  return shown.split(sep).join("/");
}
function createPleat(dir, title, goal) {
  if (!title.trim()) throw new Error("A pleat needs a title.");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${slugify(title)}.md`);
  if (existsSync(path)) throw new Error(`${path} already exists. Pick another title or press into the existing pleat.`);
  writeFileSync(path, newPleatText(title, goal ? { goal } : {}), "utf8");
  return path;
}
function readPleat(path) {
  const text = readFileSync(path, "utf8");
  return { text, pleat: parsePleat(text) };
}
function historyDir(path, id) {
  return join(dirname(path), ".history", id || basename(path, ".md"));
}
function savePleat(path, pleat, previousText) {
  if (previousText !== void 0) {
    const prev = parsePleat(previousText);
    const meta = readMeta(prev);
    const hdir = historyDir(path, meta.id);
    mkdirSync(hdir, { recursive: true });
    writeFileSync(join(hdir, `${meta.presses}.md`), previousText, "utf8");
  }
  const text = serializePleat(pleat);
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, text, "utf8");
  renameSync(tmp, path);
  return text;
}
function history(path) {
  const { pleat } = readPleat(path);
  const hdir = historyDir(path, readMeta(pleat).id);
  if (!existsSync(hdir)) return [];
  return readdirSync(hdir).map((f) => /^(\d+)\.md$/.exec(f)).filter((m) => m !== null).map((m) => ({ press: Number(m[1]), path: join(hdir, m[0]) })).sort((a, b) => a.press - b.press);
}
function versionText(path, n) {
  const current = readPleat(path);
  if (readMeta(current.pleat).presses === n) return current.text;
  const entry = history(path).find((h) => h.press === n);
  if (!entry) throw new Error(`No saved version after press #${n}. Run "pleat log" to see what exists.`);
  return readFileSync(entry.path, "utf8");
}
export {
  FORMAT_VERSION,
  KEYED_SECTIONS,
  NONE,
  NO_SUPERSEDE,
  RESUME_TEXT,
  SECRET_PLACEHOLDER,
  SECTIONS,
  TARGETS,
  WORD_BUDGET,
  article,
  canonicalSection,
  checkPleat,
  checkText,
  createPleat,
  diffPleats,
  displayPath,
  findSecrets,
  formatDiff,
  formatIssues,
  getSection,
  history,
  listPleats,
  luhn,
  newId,
  newPleat,
  newPleatText,
  norm,
  parsePleat,
  press,
  readMeta,
  readPleat,
  redactSecrets,
  renderPass,
  resolvePleat,
  resolveStoreDir,
  savePleat,
  sectionWords,
  serializePleat,
  slugify,
  today,
  versionText,
  wordCount,
  writeMeta
};
