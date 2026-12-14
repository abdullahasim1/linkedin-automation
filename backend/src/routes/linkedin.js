import { Router } from 'express';
import { CONFIG } from '../config.js';
import {
  getLinkedInStatus,
  createAuthUrl,
  handleOAuthCallback,
  clearTokens,
  publishTextPost,
} from '../services/linkedin.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json(getLinkedInStatus());
});

router.get('/auth', (_req, res) => {
  try {
    const url = createAuthUrl();
    res.redirect(url);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/callback', async (req, res) => {
  const { code, state, error, error_description } = req.query;
  if (error) {
    const msg = encodeURIComponent(String(error_description || error));
    return res.redirect(`${CONFIG.frontendUrl}/?tab=settings&linkedin=error&message=${msg}`);
  }
  if (!code || !state) {
    return res.redirect(`${CONFIG.frontendUrl}/?tab=settings&linkedin=error&message=Missing+code+or+state`);
  }

  try {
    await handleOAuthCallback({ code: String(code), state: String(state) });
    res.redirect(`${CONFIG.frontendUrl}/?tab=settings&linkedin=connected`);
  } catch (err) {
    const msg = encodeURIComponent(err.message || 'LinkedIn OAuth failed');
    res.redirect(`${CONFIG.frontendUrl}/?tab=settings&linkedin=error&message=${msg}`);
  }
});

router.post('/disconnect', (_req, res) => {
  clearTokens();
  res.json({ ok: true, status: getLinkedInStatus() });
});

router.post('/publish', async (req, res) => {
  const {
    text,
    visibility = 'PUBLIC',
    hook = 'Dashboard Publish',
    dryRun = false,
    imageDataUrl = '',
  } = req.body || {};
  try {
    const result = await publishTextPost({ text, visibility, hook, dryRun, imageDataUrl });
    res.json(result);
  } catch (err) {
    const status =
      err.code === 'LINKEDIN_NOT_CONNECTED' || err.code === 'LINKEDIN_TOKEN_EXPIRED' ? 401 : 400;
    res.status(status).json({ error: err.message, code: err.code || 'PUBLISH_ERROR' });
  }
});

export default router;
