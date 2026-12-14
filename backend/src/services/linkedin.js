import crypto from 'node:crypto';
import fs from 'node:fs';
import { CONFIG, PATHS } from '../config.js';
import { appendToLog } from './workspace.js';

const pendingStates = new Map();

function readTokens() {
  try {
    if (!fs.existsSync(PATHS.tokenFile)) return null;
    const data = JSON.parse(fs.readFileSync(PATHS.tokenFile, 'utf8'));
    if (!data?.accessToken) return null;
    return data;
  } catch {
    return null;
  }
}

function saveTokens(tokenData) {
  fs.writeFileSync(PATHS.tokenFile, JSON.stringify(tokenData, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

export function clearTokens() {
  if (fs.existsSync(PATHS.tokenFile)) {
    fs.unlinkSync(PATHS.tokenFile);
  }
}

export function isLinkedInConfigured() {
  return Boolean(CONFIG.linkedin.clientId && CONFIG.linkedin.clientSecret);
}

export function getLinkedInStatus() {
  const configured = isLinkedInConfigured();
  const tokens = readTokens();
  const now = Date.now();
  const isExpired = tokens?.expiresAt ? now >= tokens.expiresAt : false;

  return {
    configured,
    connected: Boolean(tokens && !isExpired),
    expired: Boolean(tokens && isExpired),
    redirectUri: CONFIG.linkedin.redirectUri,
    profile: tokens?.profile || null,
    expiresAt: tokens?.expiresAt ? new Date(tokens.expiresAt).toISOString() : null,
    scopes: tokens?.scope ? tokens.scope.split(/[,\s]+/).filter(Boolean) : [],
  };
}

export function createAuthUrl() {
  if (!isLinkedInConfigured()) {
    throw new Error('LinkedIn OAuth is not configured. Set LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in .env');
  }
  const now = Date.now();
  for (const [key, exp] of pendingStates.entries()) {
    if (now > exp) pendingStates.delete(key);
  }
  const state = crypto.randomBytes(16).toString('hex');
  pendingStates.set(state, now + 10 * 60 * 1000);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CONFIG.linkedin.clientId,
    redirect_uri: CONFIG.linkedin.redirectUri,
    state,
    scope: 'openid profile email w_member_social',
  });

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

export async function handleOAuthCallback({ code, state }) {
  const expires = pendingStates.get(state);
  if (!expires || Date.now() > expires) {
    throw new Error('Invalid or expired OAuth state. Please try connecting again.');
  }
  pendingStates.delete(state);

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: CONFIG.linkedin.redirectUri,
    client_id: CONFIG.linkedin.clientId,
    client_secret: CONFIG.linkedin.clientSecret,
  });

  const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'Failed to exchange LinkedIn auth code');
  }

  // Fetch member identity via OpenID Connect userinfo
  const profileRes = await fetch('https://api.linkedin.com/v2/userinfo', {
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const profileJson = await profileRes.json();
  if (!profileRes.ok || !profileJson.sub) {
    throw new Error(profileJson.message || 'Connected token, but failed to fetch LinkedIn userinfo');
  }

  const saved = {
    accessToken: tokenJson.access_token,
    expiresAt: Date.now() + Number(tokenJson.expires_in || 5184000) * 1000,
    scope: tokenJson.scope || 'openid profile email w_member_social',
    connectedAt: new Date().toISOString(),
    profile: {
      sub: profileJson.sub,
      name: profileJson.name || `${profileJson.given_name || ''} ${profileJson.family_name || ''}`.trim(),
      email: profileJson.email || '',
      picture: profileJson.picture || '',
    },
  };

  saveTokens(saved);
  return saved.profile;
}

async function uploadLinkedInImage({ accessToken, authorUrn, imageDataUrl }) {
  const match = String(imageDataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid image format. Please upload a PNG, JPG, or WEBP image.');
  }
  const mimeType = match[1];
  const imageBuffer = Buffer.from(match[2], 'base64');

  // Step 1: Register upload
  const registerRes = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: authorUrn,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    }),
  });

  const registerJson = await registerRes.json().catch(() => ({}));
  if (!registerRes.ok) {
    throw new Error(registerJson?.message || `LinkedIn image register failed (${registerRes.status})`);
  }

  const uploadUrl =
    registerJson?.value?.uploadMechanism?.[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ]?.uploadUrl;
  const assetUrn = registerJson?.value?.asset;

  if (!uploadUrl || !assetUrn) {
    throw new Error('LinkedIn did not return an upload URL for the image.');
  }

  // Step 2: Upload image binary
  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': mimeType,
    },
    body: imageBuffer,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    throw new Error(`LinkedIn image upload failed (${uploadRes.status}): ${errText}`);
  }

  return assetUrn;
}

export async function publishTextPost({
  text,
  visibility = 'PUBLIC',
  hook = 'Dashboard Publish',
  dryRun = false,
  imageDataUrl = '',
}) {
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    throw new Error('Post text cannot be empty');
  }
  if (cleanText.length > 3000) {
    throw new Error(`Post exceeds LinkedIn's 3,000 character limit (${cleanText.length} chars)`);
  }

  const firstLine = cleanText.split(/\r?\n/).find((l) => l.trim()) || cleanText.slice(0, 100);

  if (dryRun) {
    appendToLog({
      firstLine,
      hook,
      postUrn: 'dry-run-local',
      visibility,
    });
    return {
      published: false,
      dryRun: true,
      logged: true,
      message: 'Saved to linkedin/log.md in dry-run mode (not posted to LinkedIn).',
    };
  }

  const tokens = readTokens();
  if (!tokens?.accessToken || !tokens?.profile?.sub) {
    const err = new Error('LinkedIn is not connected. Connect your LinkedIn account in Settings first.');
    err.code = 'LINKEDIN_NOT_CONNECTED';
    throw err;
  }
  if (tokens.expiresAt && Date.now() >= tokens.expiresAt) {
    const err = new Error('LinkedIn access token has expired. Please reconnect in Settings.');
    err.code = 'LINKEDIN_TOKEN_EXPIRED';
    throw err;
  }

  const authorUrn = `urn:li:person:${tokens.profile.sub}`;
  const safeVisibility = visibility === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC';

  let assetUrn = '';
  if (imageDataUrl) {
    assetUrn = await uploadLinkedInImage({
      accessToken: tokens.accessToken,
      authorUrn,
      imageDataUrl,
    });
  }

  // Primary: Official Share on LinkedIn /v2/ugcPosts (no expiring LinkedIn-Version header)
  const shareContent = {
    shareCommentary: { text: cleanText },
    shareMediaCategory: assetUrn ? 'IMAGE' : 'NONE',
  };
  if (assetUrn) {
    shareContent.media = [
      {
        status: 'READY',
        media: assetUrn,
      },
    ];
  }

  const ugcPayload = {
    author: authorUrn,
    lifecycleState: 'PUBLISHED',
    specificContent: {
      'com.linkedin.ugc.ShareContent': shareContent,
    },
    visibility: {
      'com.linkedin.ugc.MemberNetworkVisibility': safeVisibility,
    },
  };

  let res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: `Bearer ${tokens.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify(ugcPayload),
  });

  // Fallback to versioned /rest/posts if /v2/ugcPosts is unavailable
  if (!res.ok) {
    const ugcErr = await res.text();
    const restPayload = {
      author: authorUrn,
      commentary: cleanText,
      visibility: safeVisibility,
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    };

    const restRes = await fetch('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${tokens.accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
        'LinkedIn-Version': CONFIG.linkedin.apiVersion,
      },
      body: JSON.stringify(restPayload),
    });

    if (!restRes.ok) {
      const restErr = await restRes.text();
      throw new Error(`LinkedIn publish failed (${res.status}): ${ugcErr} | /rest/posts (${restRes.status}): ${restErr}`);
    }
    res = restRes;
  }

  let postUrn = res.headers.get('x-restli-id') || '';
  if (!postUrn) {
    try {
      const bodyJson = await res.json();
      postUrn = bodyJson?.id || 'published';
    } catch {
      postUrn = 'published';
    }
  }

  appendToLog({
    firstLine,
    hook,
    postUrn,
    visibility: safeVisibility,
  });

  return {
    published: true,
    postUrn,
    logged: true,
    visibility: safeVisibility,
    publishedAt: new Date().toISOString(),
  };
}
