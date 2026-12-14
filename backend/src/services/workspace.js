import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';

const SKILL_META = {
  'li-post': {
    category: 'Content',
    outputFile: 'hook-post.md',
    label: 'Write Post',
    placeholder: 'Raw idea, build story, or topic (e.g. How we cut AWS Lambda cold starts on a client RAG app)...',
  },
  'li-human': {
    category: 'Quality',
    outputFile: 'echo-test.md',
    label: 'Humanize & Score',
    placeholder: 'Paste a draft to strip AI slop, em dashes, and score across 5 checks...',
  },
  'li-plan': {
    category: 'Strategy',
    outputFile: 'scout-plan.md',
    label: 'Weekly Plan',
    placeholder: 'Optional focus for next week (e.g. focus on DevRox agency offers + AWS Bedrock proof)...',
  },
  'li-profile': {
    category: 'Profile',
    outputFile: 'profile-audit-full.md',
    label: 'Profile Audit',
    placeholder: 'Optional focus (leave blank to audit inputs/profile.txt on all 12 rubric sections)...',
  },
  'li-audit': {
    category: 'Analytics',
    outputFile: 'scout-audit.md',
    label: 'Content Audit',
    placeholder: 'Paste your LinkedIn post analytics or impressions/likes/comments to audit...',
  },
  'li-inbox': {
    category: 'Engagement',
    outputFile: 'scout-inbox.md',
    label: 'Inbox Triage',
    placeholder: 'Paste connection requests and DMs to sort into Lead, Recruiter, Peer, Ask, Spam...',
  },
  'li-reply': {
    category: 'Engagement',
    outputFile: 'scout-replies.md',
    label: 'Reply to Comments',
    placeholder: 'Paste comments from your latest LinkedIn post to draft tailored replies...',
  },
  'li-comment': {
    category: 'Engagement',
    outputFile: 'hook-comments.md',
    label: 'Write Comments',
    placeholder: 'Paste someone else’s LinkedIn post you want to comment on...',
  },
  'li-dm': {
    category: 'Outreach',
    outputFile: 'hook-dm.md',
    label: 'Outreach DM',
    placeholder: 'Who are you messaging and what is the shared context / hook?',
  },
  'li-repurpose': {
    category: 'Repurpose',
    outputFile: 'frame-repurpose.md',
    label: 'Repurpose Asset',
    placeholder: 'Paste transcript/article (or leave blank to use inputs/video_transcript.txt)...',
  },
  'li-carousel': {
    category: 'Content',
    outputFile: 'frame-carousel.md',
    label: 'Build Carousel',
    placeholder: 'Topic or framework to turn into an 8-12 slide LinkedIn document carousel...',
  },
};

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function safeReadText(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

export function safeWriteText(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const fm = match[1];
  const body = match[2];
  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  const descMatch = fm.match(/^description:\s*>-?\r?\n([\s\S]*?)(?=\r?\n\w+:|$)/m) || fm.match(/^description:\s*(.+)$/m);
  return {
    meta: {
      name: nameMatch ? nameMatch[1].trim() : '',
      description: descMatch ? descMatch[1].replace(/\s+/g, ' ').trim() : '',
    },
    body: body.trim(),
  };
}

export function listSkills() {
  if (!fs.existsSync(PATHS.skills)) return [];
  const entries = fs.readdirSync(PATHS.skills, { withFileTypes: true });
  const skills = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillDir = path.join(PATHS.skills, entry.name);
    const skillFile = path.join(skillDir, 'SKILL.md');
    if (!fs.existsSync(skillFile)) continue;

    const raw = safeReadText(skillFile);
    const { meta } = parseFrontmatter(raw);
    const extra = SKILL_META[entry.name] || {
      category: 'General',
      outputFile: `${entry.name}.md`,
      label: entry.name,
      placeholder: 'Enter context or raw input for this skill...',
    };

    skills.push({
      id: entry.name,
      name: meta.name || entry.name,
      label: extra.label,
      category: extra.category,
      description: meta.description || '',
      outputFile: extra.outputFile,
      placeholder: extra.placeholder,
    });
  }

  return skills.sort((a, b) => a.id.localeCompare(b.id));
}

export function getSkillDetail(skillId) {
  const cleanId = path.basename(skillId);
  const skillDir = path.join(PATHS.skills, cleanId);
  const skillFile = path.join(skillDir, 'SKILL.md');
  if (!fs.existsSync(skillFile)) return null;

  const raw = safeReadText(skillFile);
  const { meta, body } = parseFrontmatter(raw);
  const extra = SKILL_META[cleanId] || {
    category: 'General',
    outputFile: `${cleanId}.md`,
    label: cleanId,
    placeholder: '',
  };

  // Load any supporting json files in the skill folder (e.g. hooks.json, slop.json)
  const supportingFiles = {};
  for (const fname of fs.readdirSync(skillDir)) {
    if (fname.endsWith('.json') || (fname.endsWith('.md') && fname !== 'SKILL.md')) {
      supportingFiles[fname] = safeReadText(path.join(skillDir, fname));
    }
  }

  return {
    id: cleanId,
    name: meta.name || cleanId,
    label: extra.label,
    category: extra.category,
    description: meta.description,
    outputFile: extra.outputFile,
    instructions: body,
    supportingFiles,
  };
}

export function listMarkdownFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((d) => d.isFile() && (d.name.endsWith('.md') || d.name.endsWith('.txt')))
    .map((d) => {
      const fullPath = path.join(dirPath, d.name);
      const stat = fs.statSync(fullPath);
      return {
        name: d.name,
        size: stat.size,
        updatedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export function resolveSafeFile(baseDir, fileName) {
  const clean = path.basename(fileName);
  const target = path.resolve(baseDir, clean);
  if (!target.startsWith(path.resolve(baseDir))) {
    throw new Error('Invalid file path');
  }
  return target;
}

export function appendToLog({ firstLine, hook = 'Manual / Dashboard', postUrn = '', visibility = 'PUBLIC' }) {
  const logPath = path.join(PATHS.linkedin, 'log.md');
  const existing = safeReadText(logPath);
  const dateStr = new Date().toISOString().slice(0, 10);
  const header = existing.trim()
    ? ''
    : '# LinkedIn Published Post Log\n\n| Date | Hook / Tag | Visibility | First Line | Post URN |\n| --- | --- | --- | --- | --- |\n';
  const safeFirstLine = String(firstLine || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '/')
    .trim()
    .slice(0, 120);
  const row = `| ${dateStr} | ${hook} | ${visibility} | ${safeFirstLine} | ${postUrn || 'local'} |\n`;
  safeWriteText(logPath, existing + header + row);
  return row;
}

// Fast built-in humanizer & 5-check scorer (mirrors li-human rules)
const SLOP_WORDS = [
  'delve', 'leverage', 'robust', 'seamless', 'seamlessly', 'crucial', 'tapestry',
  'testament', 'moreover', 'furthermore', 'game-changer', 'game changer', 'unlock',
  'synergy', 'paradigm', 'transformative', 'elevate', 'navigate the complexities',
  'in today\'s fast-paced world', 'let that sink in', 'deep dive', 'holistic',
  'cutting-edge', 'revolutionary', 'empower', 'foster', 'realm',
];

const BAIT_PATTERNS = [
  /\bthoughts\?\s*$/im,
  /\bagree\?\s*$/im,
  /\bwho else\?\s*$/im,
  /it['’]s not just .+, it['’]s /i,
  /not only .+, but also /i,
];

export function analyzeHumanScore(text) {
  const raw = String(text || '');
  if (!raw.trim()) {
    return {
      overall: 0,
      verdict: 'EMPTY',
      charCount: 0,
      wordCount: 0,
      issues: [],
      checks: [],
    };
  }

  const words = raw.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = raw
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  // 1. Fingerprint (em dashes, en dashes, invisible chars, curly quotes)
  const emDashes = (raw.match(/—/g) || []).length;
  const invisible = (raw.match(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g) || []).length;
  const curlyQuotes = (raw.match(/[“”‘’]/g) || []).length;
  const fpPenalty = emDashes * 12 + invisible * 15 + curlyQuotes * 3;
  const fingerprintScore = Math.max(20, Math.min(100, 100 - fpPenalty));

  // 2. Slop density
  const lower = raw.toLowerCase();
  const foundSlop = SLOP_WORDS.filter((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower));
  const slopScore = Math.max(15, Math.min(100, 100 - foundSlop.length * 14));

  // 3. Burstiness (sentence length std dev)
  const lengths = sentences.map((s) => s.split(/\s+/).length);
  const meanLen = lengths.reduce((a, b) => a + b, 0) / Math.max(1, lengths.length);
  const variance = lengths.reduce((sum, l) => sum + (l - meanLen) ** 2, 0) / Math.max(1, lengths.length);
  const stdDev = Math.sqrt(variance);
  const burstinessScore = Math.max(35, Math.min(98, Math.round(45 + stdDev * 6.5)));

  // 4. Specificity (digits, spelled-out numbers, and concrete named tech/brand markers)
  const digitMatches = raw.match(/\b\d+[%+$kKmM]?\b/g) || [];
  const wordNumMatches =
    raw.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|fifty|hundred|thousand)\b/gi) || [];
  const namedMarkers =
    raw.match(/\b(?:[A-Z]{2,}[0-9]*|[A-Z][a-z]+[A-Z][A-Za-z0-9]*|[A-Za-z]+\.(?:js|ts|py|io|dev|com)|n8n|AWS|React|Lambda|Claude|OpenAI|Bedrock|Docker|Postgres|Python|TypeScript|GitHub)\b/g) || [];
  const uniqueMarkers = new Set(namedMarkers).size;
  const totalNumbers = digitMatches.length + wordNumMatches.length;
  const concreteSignals = totalNumbers * 2 + uniqueMarkers;
  const specificityScore = Math.max(40, Math.min(98, 52 + concreteSignals * 5));

  // 5. Voice (first person, contractions, no bait)
  const hasFirstPerson = /\b(i|i'm|i've|my|we|we're|our)\b/i.test(raw);
  const contractions = (raw.match(/\b\w+'(t|m|re|ve|ll|d|s)\b/gi) || []).length;
  const baitHits = BAIT_PATTERNS.filter((rx) => rx.test(raw)).length;
  const voiceScore = Math.max(
    30,
    Math.min(100, (hasFirstPerson ? 76 : 58) + Math.min(18, contractions * 4) - baitHits * 15)
  );

  const checks = [
    { name: 'BURSTINESS', score: burstinessScore, note: `${sentences.length} lines, length spread ${stdDev.toFixed(1)}` },
    { name: 'SPECIFICITY', score: specificityScore, note: `${totalNumbers} numbers, ${uniqueMarkers} named tools/markers` },
    { name: 'SLOP DENSITY', score: slopScore, note: foundSlop.length ? `Found: ${foundSlop.join(', ')}` : '0 AI slop words' },
    { name: 'FINGERPRINT', score: fingerprintScore, note: `${emDashes} em dashes, ${invisible} invisible chars` },
    { name: 'VOICE', score: voiceScore, note: `${contractions} contractions, ${baitHits} structural tells` },
  ];

  const mean = checks.reduce((s, c) => s + c.score, 0) / checks.length;
  const weakest = Math.min(...checks.map((c) => c.score));
  const overall = Math.round(mean * 0.6 + weakest * 0.4);
  const verdict = overall >= 70 && weakest >= 55 ? 'PASS' : overall >= 55 ? 'REVIEW' : 'FAIL';

  const issues = [];
  if (emDashes > 0) issues.push(`Remove ${emDashes} em dash(es) (—)`);
  if (invisible > 0) issues.push(`Strip ${invisible} invisible Unicode character(s)`);
  if (foundSlop.length > 0) issues.push(`Replace AI slop: ${foundSlop.join(', ')}`);
  if (baitHits > 0) issues.push('Remove engagement-bait or "not just X, it\'s Y" phrasing');

  return {
    overall,
    verdict,
    charCount: raw.length,
    wordCount,
    weakest,
    issues,
    checks,
  };
}

export function quickCleanText(text) {
  return String(text || '')
    .replace(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g, '')
    .replace(/\s*—\s*/g, ', ')
    .replace(/–/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/,\s*,/g, ',');
}
