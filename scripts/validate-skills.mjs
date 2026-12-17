#!/usr/bin/env node
// Validates every skills/<name>/SKILL.md: frontmatter shape, naming, and that
// every `references/<file>.md` mentioned in a skill exists inside that skill, and that no
// skill pipes a download into a shell or writes a key placeholder into commands or code.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "skills");
const errors = [];
const err = (skill, msg) => errors.push(`${skill}: ${msg}`);

const skills = readdirSync(root).filter((d) => statSync(join(root, d)).isDirectory());
if (skills.length === 0) errors.push("no skills found under skills/");

for (const dir of skills) {
  const file = join(root, dir, "SKILL.md");
  if (!existsSync(file)) { err(dir, "missing SKILL.md"); continue; }
  const text = readFileSync(file, "utf8");

  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { err(dir, "missing YAML frontmatter"); continue; }
  const field = (k) => fm[1].match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1].trim();

  const name = field("name");
  if (!name) err(dir, "frontmatter `name` is required");
  else {
    if (name !== dir) err(dir, `name "${name}" must match directory name`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64)
      err(dir, "name must be kebab-case, max 64 chars");
  }

  const description = field("description");
  if (!description) err(dir, "frontmatter `description` is required");
  else {
    if (description.length > 1024) err(dir, `description is ${description.length} chars (max 1024)`);
    if (/[<>]/.test(description)) err(dir, "description must not contain < or >");
  }

  if (!/^\s+version:\s*"?\d+\.\d+\.\d+"?$/m.test(fm[1])) err(dir, "metadata.version (semver) is required");

  const body = text.slice(fm[0].length);
  if (!body.trim()) err(dir, "SKILL.md body is empty");

  // Only same-skill references: `references/foo.md` not preceded by another skill dir.
  for (const m of body.matchAll(/(?<![\w/-])references\/([\w.-]+\.md)/g)) {
    if (!existsSync(join(root, dir, "references", m[1]))) err(dir, `referenced file references/${m[1]} does not exist`);
  }

  checkSecurity(dir);
}

// Patterns that skills.sh security audits flag (Snyk E004 / W007), so they don't creep back.
function checkSecurity(dir) {
  const refs = join(root, dir, "references");
  const files = ["SKILL.md", ...(existsSync(refs) ? readdirSync(refs).filter((f) => f.endsWith(".md")).map((f) => `references/${f}`) : [])];
  // A download from a URL piped or substituted straight into a shell/interpreter.
  const fetchToShell = [
    /\b(curl|wget)\b[^\n]*https?:\/\/[^\n]*\|\s*(sudo\s+(-\S+\s+)*)?(ba|z|da)?sh\b/,
    /\b(ba|z)?sh\s+-c\s+["']?\$\(\s*(curl|wget)\b[^\n]*https?:\/\//,
    /\b(iwr|Invoke-WebRequest|irm|Invoke-RestMethod)\b[^\n]*\|\s*(iex|Invoke-Expression)\b/i,
  ];
  // A literal key placeholder written into a command or code (env listings in untyped fences are allowed).
  const codeLangs = /^(bash|sh|shell|zsh|console|powershell|ps1|pwsh|python|py|js|javascript|ts|typescript|tsx|jsx|go|csharp|cs|java|ruby|rb|groovy|kotlin|kts|php)$/;
  const keyLiteral = /<(MW_API_KEY|MW_PUBLIC_API_KEY|rum_account_key|api[-_]?key)>/i;
  for (const rel of files) {
    const lines = readFileSync(join(root, dir, rel), "utf8").split("\n");
    let lang = null;
    lines.forEach((line, i) => {
      const fence = line.match(/^\s*```(\S*)/);
      if (fence) { lang = lang === null ? fence[1] || "" : null; return; }
      const at = `${rel}:${i + 1}`;
      if (fetchToShell.some((re) => re.test(line)))
        err(dir, `${at} pipes a download into a shell; download to a file, show it, and run it after the user approves`);
      if (lang !== null && codeLangs.test(lang) && keyLiteral.test(line))
        err(dir, `${at} writes a key placeholder into ${lang} code; read it from the environment ("$MW_API_KEY", process.env, os.environ)`);
    });
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  - ${errors.join("\n  - ")}`);
  process.exit(1);
}
console.log(`✓ ${skills.length} skills valid: ${skills.join(", ")}`);
