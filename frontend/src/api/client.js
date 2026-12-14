async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  overview: () => request('/api/workspace/overview'),
  listFiles: () => request('/api/workspace/files'),
  readFile: (area, name) => request(`/api/workspace/file/${area}/${encodeURIComponent(name)}`),
  saveFile: (area, name, content) =>
    request(`/api/workspace/file/${area}/${encodeURIComponent(name)}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    }),
  humanizeCheck: (text, clean = false) =>
    request('/api/workspace/humanize-check', {
      method: 'POST',
      body: JSON.stringify({ text, clean }),
    }),
  listSkills: () => request('/api/skills'),
  runSkill: ({ skillId, input, provider, saveOutput = true }) =>
    request('/api/skills/run', {
      method: 'POST',
      body: JSON.stringify({ skillId, input, provider, saveOutput }),
    }),
  generateImage: ({ prompt = '', postText = '' }) =>
    request('/api/skills/generate-image', {
      method: 'POST',
      body: JSON.stringify({ prompt, postText }),
    }),
  linkedinStatus: () => request('/api/linkedin/status'),
  linkedinDisconnect: () => request('/api/linkedin/disconnect', { method: 'POST' }),
  linkedinPublish: ({ text, visibility, hook, dryRun, imageDataUrl = '' }) =>
    request('/api/linkedin/publish', {
      method: 'POST',
      body: JSON.stringify({ text, visibility, hook, dryRun, imageDataUrl }),
    }),
};
