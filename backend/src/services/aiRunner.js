import fs from 'node:fs';
import path from 'node:path';
import { CONFIG, PATHS } from '../config.js';
import {
  getSkillDetail,
  safeReadText,
  safeWriteText,
  analyzeHumanScore,
} from './workspace.js';

export function getAiStatus() {
  const provider = CONFIG.aiProvider;
  const providers = {
    gemini: {
      configured: Boolean(CONFIG.gemini.apiKey),
      model: CONFIG.gemini.model,
    },
    openai: {
      configured: Boolean(CONFIG.openai.apiKey),
      model: CONFIG.openai.model,
    },
    anthropic: {
      configured: Boolean(CONFIG.anthropic.apiKey),
      model: CONFIG.anthropic.model,
    },
    openrouter: {
      configured: Boolean(CONFIG.openrouter.apiKey),
      model: CONFIG.openrouter.model,
    },
  };

  return {
    activeProvider: provider,
    configured: Boolean(providers[provider]?.configured),
    model: providers[provider]?.model || '',
    providers,
  };
}

function buildSkillContext(skillId) {
  const voice = safeReadText(path.join(PATHS.linkedin, 'voice.md'));
  const plan = safeReadText(path.join(PATHS.linkedin, 'plan.md'));
  const log = safeReadText(path.join(PATHS.linkedin, 'log.md'));

  const chunks = [];
  if (voice) chunks.push(`## ./linkedin/voice.md\n${voice}`);

  if (['li-plan', 'li-post', 'li-audit'].includes(skillId) && plan) {
    chunks.push(`## ./linkedin/plan.md\n${plan}`);
  }
  if (['li-plan', 'li-audit'].includes(skillId) && log) {
    chunks.push(`## ./linkedin/log.md\n${log}`);
  }
  if (skillId === 'li-profile') {
    const profile = safeReadText(path.join(PATHS.inputs, 'profile.txt'));
    if (profile) chunks.push(`## ./inputs/profile.txt\n${profile}`);
  }
  if (['li-repurpose', 'li-carousel'].includes(skillId)) {
    const transcript = safeReadText(path.join(PATHS.inputs, 'video_transcript.txt'));
    if (transcript) {
      chunks.push(`## ./inputs/video_transcript.txt\n${transcript.slice(0, 14000)}`);
    }
  }
  if (skillId === 'li-human') {
    const latestDraft = safeReadText(path.join(PATHS.out, 'hook-post.md'));
    if (latestDraft) {
      chunks.push(`## ./out/hook-post.md (reference draft)\n${latestDraft.slice(0, 6000)}`);
    }
  }

  return chunks.join('\n\n---\n\n');
}

async function callGeminiOnce(apiKey, model, systemPrompt, userPrompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.7 },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Gemini API error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('Gemini returned an empty response');
  return text;
}

async function callGemini(systemPrompt, userPrompt) {
  const { apiKey, model } = CONFIG.gemini;
  const fallbackModels = [
    model,
    'gemini-3.8-flash',
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastErr = null;
  for (const candidateModel of fallbackModels) {
    try {
      console.log(`[aiRunner] Calling Gemini model: ${candidateModel}`);
      const text = await callGeminiOnce(apiKey, candidateModel, systemPrompt, userPrompt);
      return { text, usedModel: candidateModel };
    } catch (err) {
      lastErr = err;
      const msg = err.message || '';
      console.warn(`[aiRunner] ${candidateModel} failed: ${msg}`);
      const isRetryableOrFallback =
        err.name === 'TimeoutError' ||
        err.status === 404 ||
        err.status === 503 ||
        err.status === 429 ||
        /no longer available|not found|not supported|high demand|overloaded|unavailable/i.test(msg);
      if (!isRetryableOrFallback) throw err;
    }
  }
  throw lastErr || new Error('Gemini API is temporarily overloaded. Please try again in a moment.');
}

async function callOpenAICompatible(baseUrl, apiKey, model, systemPrompt, userPrompt, extraHeaders = {}) {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `AI API error (${res.status})`);
  }
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('AI provider returned an empty response');
  return text;
}

async function callAnthropic(systemPrompt, userPrompt) {
  const { apiKey, model } = CONFIG.anthropic;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Anthropic API error (${res.status})`);
  }
  const text = data?.content?.map((c) => c.text).join('') || '';
  if (!text) throw new Error('Anthropic returned an empty response');
  return text;
}

function extractCopyReadyBlock(markdown) {
  const matches = [...String(markdown || '').matchAll(/```(?:text|linkedin)?\r?\n([\s\S]*?)\r?\n```/g)];
  const candidates = matches
    .map((m) => m[1].trim())
    .filter((block) => block.length > 80 && !/^(POST READY|PROFILE SCORE|WEEK OF)/i.test(block));
  if (candidates.length === 0) return '';
  return candidates.sort((a, b) => b.length - a.length)[0];
}

export async function runSkillLive({ skillId, userInput = '', providerOverride = '', saveOutput = true }) {
  const skill = getSkillDetail(skillId);
  if (!skill) {
    throw new Error(`Skill "${skillId}" not found in .agents/skills/`);
  }

  const provider = (providerOverride || CONFIG.aiProvider || 'gemini').toLowerCase();
  const status = getAiStatus();
  const providerCfg = status.providers[provider];

  if (!providerCfg || !providerCfg.configured) {
    const envVarName = `${provider.toUpperCase()}_API_KEY`;
    const err = new Error(
      `AI provider "${provider}" is not configured. Add ${envVarName} to your root .env file and restart the backend.`
    );
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const context = buildSkillContext(skill.id);
  const supporting = Object.entries(skill.supportingFiles || {})
    .map(([name, body]) => `### Reference file: ${name}\n${body.slice(0, 8000)}`)
    .join('\n\n');

  const systemPrompt = [
    `You are executing the LinkedIn Agent Skill "${skill.id}" for the user.`,
    'Follow the skill instructions strictly. Never invent metrics, never use em dashes (—), and never use AI slop words (delve, leverage, robust, seamless, crucial, tapestry, game-changer, unlock, synergy).',
    'Always put any final copy-ready LinkedIn post inside a ```text ... ``` code fence so the dashboard can load it directly into the Post Composer.',
    '',
    '=== SKILL INSTRUCTIONS ===',
    skill.instructions,
    supporting ? `\n=== SUPPORTING SKILL DATA ===\n${supporting}` : '',
  ].join('\n');

  const userPrompt = [
    '=== WORKSPACE CONTEXT ===',
    context || '(No workspace context files found yet)',
    '',
    '=== USER REQUEST / INPUT ===',
    userInput.trim() || `Run ${skill.id} using the workspace files above and produce the complete deliverable.`,
  ].join('\n');

  let output = '';
  let usedModel = providerCfg.model;
  if (provider === 'gemini') {
    const res = await callGemini(systemPrompt, userPrompt);
    output = res.text;
    usedModel = res.usedModel;
  } else if (provider === 'openai') {
    output = await callOpenAICompatible(
      'https://api.openai.com/v1',
      CONFIG.openai.apiKey,
      CONFIG.openai.model,
      systemPrompt,
      userPrompt
    );
  } else if (provider === 'openrouter') {
    output = await callOpenAICompatible(
      'https://openrouter.ai/api/v1',
      CONFIG.openrouter.apiKey,
      CONFIG.openrouter.model,
      systemPrompt,
      userPrompt,
      { 'HTTP-Referer': CONFIG.frontendUrl, 'X-Title': 'LinkedIn Command Center' }
    );
  } else if (provider === 'anthropic') {
    output = await callAnthropic(systemPrompt, userPrompt);
  } else {
    throw new Error(`Unsupported AI provider: ${provider}`);
  }

  const savedPath = saveOutput ? path.join(PATHS.out, skill.outputFile) : null;
  if (savedPath) {
    safeWriteText(savedPath, output);
  }
  if (saveOutput && skill.id === 'li-plan') {
    safeWriteText(path.join(PATHS.linkedin, 'plan.md'), output);
  }

  const extractedPost = extractCopyReadyBlock(output);
  const humanScore = analyzeHumanScore(extractedPost || output);

  return {
    skillId: skill.id,
    provider,
    model: usedModel,
    outputFile: skill.outputFile,
    saved: Boolean(savedPath),
    output,
    extractedPost,
    humanScore,
    ranAt: new Date().toISOString(),
  };
}

export async function generatePostImage({ prompt = '', postText = '' }) {
  const apiKey = CONFIG.gemini.apiKey;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is required in root .env to generate images.');
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const baseIdea =
    prompt.trim() ||
    postText
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .slice(0, 3)
      .join(' ')
      .slice(0, 320);

  if (!baseIdea) {
    throw new Error('Write a post draft or enter an image idea first.');
  }

  const imagePrompt = [
    'Create a clean, modern, high-contrast editorial LinkedIn visual illustration.',
    'Minimalist tech/architecture style, crisp studio lighting, airy white/soft-blue professional palette, zero garbled text, no watermarks.',
    `Subject: ${baseIdea}`,
  ].join(' ');

  // 1) Try Gemini native image generation models (:generateContent)
  const geminiImageModels = ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'];
  let lastErr = null;

  for (const model of geminiImageModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: imagePrompt }] }],
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error?.message || `Gemini image error (${res.status})`);
      }
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData?.data);
      if (imgPart?.inlineData?.data) {
        const mimeType = imgPart.inlineData.mimeType || 'image/png';
        const base64 = imgPart.inlineData.data;
        fs.mkdirSync(PATHS.out, { recursive: true });
        fs.writeFileSync(path.join(PATHS.out, 'post-image.png'), Buffer.from(base64, 'base64'));
        return {
          dataUrl: `data:${mimeType};base64,${base64}`,
          mimeType,
          model,
          savedFile: 'out/post-image.png',
        };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[aiRunner] Image model ${model} failed: ${err.message}`);
    }
  }

  // 2) Fallback: Imagen :predict models
  const imagenModels = ['imagen-4.0-generate-001', 'imagen-3.0-generate-002'];
  for (const model of imagenModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:predict?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt: imagePrompt }],
          parameters: { sampleCount: 1, aspectRatio: '16:9' },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error?.message || `Imagen error (${res.status})`);
      }
      const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
      if (b64) {
        const mimeType = data?.predictions?.[0]?.mimeType || 'image/png';
        fs.mkdirSync(PATHS.out, { recursive: true });
        fs.writeFileSync(path.join(PATHS.out, 'post-image.png'), Buffer.from(b64, 'base64'));
        return {
          dataUrl: `data:${mimeType};base64,${b64}`,
          mimeType,
          model,
          savedFile: 'out/post-image.png',
        };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[aiRunner] Imagen model ${model} failed: ${err.message}`);
    }
  }

  throw lastErr || new Error('Could not generate image with Gemini API.');
}
