import path from 'node:path';
import { Router } from 'express';
import { PATHS } from '../config.js';
import {
  listSkills,
  listMarkdownFiles,
  safeReadText,
  safeWriteText,
  resolveSafeFile,
  analyzeHumanScore,
  quickCleanText,
} from '../services/workspace.js';

const router = Router();

function extractLatestPostDraft() {
  const hookMd = safeReadText(path.join(PATHS.out, 'hook-post.md'));
  const matches = [...hookMd.matchAll(/```(?:text|linkedin)?\r?\n([\s\S]*?)\r?\n```/g)];
  const candidates = matches
    .map((m) => m[1].trim())
    .filter((block) => block.length > 80 && !/^(POST READY|PROFILE SCORE|WEEK OF)/i.test(block));
  if (candidates.length === 0) return '';
  return candidates.sort((a, b) => b.length - a.length)[0];
}

function extractProfileScore() {
  const auditMd = safeReadText(path.join(PATHS.out, 'profile-audit-full.md'));
  if (!auditMd) return null;

  const profileScores = [...auditMd.matchAll(/PROFILE SCORE\s+(\d+)\s*\/\s*100/gi)];
  if (profileScores.length > 0) {
    return Number(profileScores[profileScores.length - 1][1]);
  }

  const liveMatch = auditMd.match(/Current live profile[^|]*\|\s*\*\*~?(\d+)\s*\/\s*100\*\*/i);
  if (liveMatch) return Number(liveMatch[1]);

  const allScores = [...auditMd.matchAll(/(\d+)\s*\/\s*100/g)];
  return allScores.length > 0 ? Number(allScores[allScores.length - 1][1]) : null;
}

router.get('/overview', (_req, res) => {
  const skills = listSkills();
  const outputs = listMarkdownFiles(PATHS.out);
  const inputs = listMarkdownFiles(PATHS.inputs);
  const voice = safeReadText(path.join(PATHS.linkedin, 'voice.md'));
  const plan = safeReadText(path.join(PATHS.linkedin, 'plan.md'));
  const log = safeReadText(path.join(PATHS.linkedin, 'log.md'));
  const latestDraft = extractLatestPostDraft();
  const logRows = log
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith('|') && !l.includes('---') && !l.toLowerCase().includes('| date |'));

  res.json({
    skillsCount: skills.length,
    outputsCount: outputs.length,
    inputsCount: inputs.length,
    publishedCount: logRows.length,
    profileScore: extractProfileScore(),
    hasVoice: Boolean(voice.trim()),
    hasPlan: Boolean(plan.trim()),
    latestDraft,
    latestDraftScore: latestDraft ? analyzeHumanScore(latestDraft) : null,
    recentOutputs: outputs.slice(0, 8),
  });
});

router.get('/files', (_req, res) => {
  res.json({
    linkedin: listMarkdownFiles(PATHS.linkedin),
    inputs: listMarkdownFiles(PATHS.inputs),
    out: listMarkdownFiles(PATHS.out),
  });
});

router.get('/file/:area/:name', (req, res) => {
  const { area, name } = req.params;
  const dirMap = {
    linkedin: PATHS.linkedin,
    inputs: PATHS.inputs,
    out: PATHS.out,
  };
  const baseDir = dirMap[area];
  if (!baseDir) return res.status(400).json({ error: 'Invalid area' });

  try {
    const filePath = resolveSafeFile(baseDir, name);
    const content = safeReadText(filePath);
    res.json({ area, name: path.basename(filePath), content });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/file/:area/:name', (req, res) => {
  const { area, name } = req.params;
  const { content } = req.body || {};
  const dirMap = {
    linkedin: PATHS.linkedin,
    inputs: PATHS.inputs,
    out: PATHS.out,
  };
  const baseDir = dirMap[area];
  if (!baseDir) return res.status(400).json({ error: 'Invalid area' });
  if (typeof content !== 'string') {
    return res.status(400).json({ error: 'content must be a string' });
  }

  try {
    const filePath = resolveSafeFile(baseDir, name);
    safeWriteText(filePath, content);
    res.json({ ok: true, area, name: path.basename(filePath) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/humanize-check', (req, res) => {
  const { text = '', clean = false } = req.body || {};
  const processed = clean ? quickCleanText(text) : String(text || '');
  const score = analyzeHumanScore(processed);
  res.json({ text: processed, score });
});

export default router;
