import { Router } from 'express';
import { listSkills, getSkillDetail } from '../services/workspace.js';
import { getAiStatus, runSkillLive, generatePostImage } from '../services/aiRunner.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    skills: listSkills(),
    ai: getAiStatus(),
  });
});

router.get('/:id', (req, res) => {
  const detail = getSkillDetail(req.params.id);
  if (!detail) {
    return res.status(404).json({ error: `Skill "${req.params.id}" not found` });
  }
  res.json(detail);
});

router.post('/run', async (req, res) => {
  const { skillId, input = '', provider = '', saveOutput = true } = req.body || {};
  if (!skillId) {
    return res.status(400).json({ error: 'skillId is required' });
  }

  try {
    const result = await runSkillLive({
      skillId,
      userInput: input,
      providerOverride: provider,
      saveOutput,
    });
    res.json(result);
  } catch (err) {
    const status = err.code === 'AI_NOT_CONFIGURED' ? 400 : 500;
    res.status(status).json({
      error: err.message || 'Skill execution failed',
      code: err.code || 'SKILL_RUN_ERROR',
    });
  }
});

router.post('/generate-image', async (req, res) => {
  const { prompt = '', postText = '' } = req.body || {};
  try {
    const result = await generatePostImage({ prompt, postText });
    res.json(result);
  } catch (err) {
    const status = err.code === 'AI_NOT_CONFIGURED' ? 400 : 500;
    res.status(status).json({
      error: err.message || 'Image generation failed',
      code: err.code || 'IMAGE_GEN_ERROR',
    });
  }
});

export default router;
