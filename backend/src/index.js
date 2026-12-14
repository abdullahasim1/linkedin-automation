import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { CONFIG, PATHS } from './config.js';
import workspaceRoutes from './routes/workspace.js';
import skillsRoutes from './routes/skills.js';
import linkedinRoutes from './routes/linkedin.js';
import { getAiStatus } from './services/aiRunner.js';
import { getLinkedInStatus } from './services/linkedin.js';

const app = express();

app.use(
  cors({
    origin: [CONFIG.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'linkedin-command-center-backend',
    ai: getAiStatus(),
    linkedin: getLinkedInStatus(),
  });
});

app.use('/api/workspace', workspaceRoutes);
app.use('/api/skills', skillsRoutes);
app.use('/api/linkedin', linkedinRoutes);

// Serve built frontend in production mode if frontend/dist exists
if (fs.existsSync(PATHS.frontendDist)) {
  app.use(express.static(PATHS.frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(PATHS.frontendDist, 'index.html'));
  });
}

app.listen(CONFIG.port, () => {
  console.log(`LinkedIn Command Center API listening on http://localhost:${CONFIG.port}`);
});
