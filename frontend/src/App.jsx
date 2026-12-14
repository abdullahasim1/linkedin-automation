import React, { useState, useEffect, useCallback } from 'react';
import {
  Check,
  Copy,
  Send,
  Sparkles,
  Settings,
  X,
  Save,
  Wand2,
  Linkedin,
  ExternalLink,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { api } from './api/client';
import AgentAvatar, { PaperPlaneIcon } from './components/AgentAvatar';

const AGENTS = [
  {
    id: 'scout',
    name: 'Scout',
    role: 'Plan, Profile & Inbox Triage',
    color: '#0d9488',
    softBg: 'rgba(13, 148, 136, 0.08)',
  },
  {
    id: 'hook',
    name: 'Hook',
    role: 'Draft & Publish Live Posts',
    color: '#2563eb',
    softBg: 'rgba(37, 99, 235, 0.08)',
  },
  {
    id: 'echo',
    name: 'Echo',
    role: '5-Check Humanizer',
    color: '#7c3aed',
    softBg: 'rgba(124, 58, 237, 0.08)',
  },
  {
    id: 'frame',
    name: 'Frame',
    role: 'Repurpose & Carousels',
    color: '#ea580c',
    softBg: 'rgba(234, 88, 12, 0.08)',
  },
];

export default function App() {
  const [activeAgent, setActiveAgent] = useState('hook');
  const [overview, setOverview] = useState(null);
  const [linkedin, setLinkedin] = useState(null);
  const [notice, setNotice] = useState(null);

  // Hook station state
  const [ideaInput, setIdeaInput] = useState('');
  const [hookDraft, setHookDraft] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [approved, setApproved] = useState(false);
  const [humanScore, setHumanScore] = useState(null);
  const [generatingHook, setGeneratingHook] = useState(false);
  const [postImage, setPostImage] = useState('');
  const [generatingImage, setGeneratingImage] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copiedHook, setCopiedHook] = useState(false);

  // Scout station state
  const [scoutView, setScoutView] = useState('inbox'); // 'inbox' | 'plan' | 'profile'
  const [inboxSkill, setInboxSkill] = useState('li-inbox'); // 'li-inbox' | 'li-reply'
  const [inboxInput, setInboxInput] = useState('');
  const [inboxOutput, setInboxOutput] = useState('');
  const [runningInbox, setRunningInbox] = useState(false);
  const [copiedInbox, setCopiedInbox] = useState(false);
  const [planText, setPlanText] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [runningPlan, setRunningPlan] = useState(false);
  const [profileAuditText, setProfileAuditText] = useState('');
  const [runningProfile, setRunningProfile] = useState(false);

  // Echo station state
  const [runningEcho, setRunningEcho] = useState(false);

  // Frame station state
  const [frameSkill, setFrameSkill] = useState('li-repurpose'); // 'li-repurpose' | 'li-carousel'
  const [frameInput, setFrameInput] = useState('');
  const [frameResult, setFrameResult] = useState(null);
  const [runningFrame, setRunningFrame] = useState(false);

  // Settings modal state
  const [showSettings, setShowSettings] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [logText, setLogText] = useState('');
  const [savingVoice, setSavingVoice] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const loadInitial = useCallback(async () => {
    try {
      const [ov, li] = await Promise.all([api.overview(), api.linkedinStatus()]);
      setOverview(ov);
      setLinkedin(li);
      setHookDraft((prev) => (prev ? prev : ov.latestDraft || ''));
    } catch (err) {
      setNotice({
        type: 'error',
        text: `Backend unreachable (${err.message}). Make sure "npm run dev" is running.`,
      });
    }
  }, []);

  const loadWorkspaceDocs = useCallback(async () => {
    try {
      const [planRes, auditRes, voiceRes, logRes] = await Promise.all([
        api.readFile('linkedin', 'plan.md'),
        api.readFile('out', 'profile-audit-full.md'),
        api.readFile('linkedin', 'voice.md'),
        api.readFile('linkedin', 'log.md'),
      ]);
      setPlanText(planRes.content || '');
      setProfileAuditText(auditRes.content || '');
      setVoiceText(voiceRes.content || '');
      setLogText(logRes.content || '');
    } catch {
      // ignore initial doc load failures if backend is starting
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const liState = params.get('linkedin');
    const msg = params.get('message');
    if (liState === 'connected') {
      setNotice({ type: 'ok', text: 'LinkedIn connected! You can now publish live posts.' });
      window.history.replaceState({}, '', '/');
    } else if (liState === 'error') {
      setNotice({ type: 'error', text: `LinkedIn connection error: ${msg || 'Unknown error'}` });
      setShowSettings(true);
      window.history.replaceState({}, '', '/');
    }
    loadInitial();
    loadWorkspaceDocs();
  }, [loadInitial, loadWorkspaceDocs]);

  // Close Settings modal on Escape key
  useEffect(() => {
    if (!showSettings) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowSettings(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSettings]);

  const safeCopy = async (text, onSuccess) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      setNotice({ type: 'error', text: 'Clipboard copy failed. Please copy manually.' });
    }
  };

  // Live 5-check human score on current Hook/Echo draft
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!hookDraft.trim()) {
        setHumanScore(null);
        return;
      }
      try {
        const res = await api.humanizeCheck(hookDraft, false);
        setHumanScore(res.score);
      } catch {
        // ignore transient errors while typing
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [hookDraft]);

  const currentAgent = AGENTS.find((a) => a.id === activeAgent) || AGENTS[1];
  const firstLine = hookDraft.split(/\r?\n/).find((l) => l.trim()) || '';
  const hookOverFold = firstLine.length > 140;
  const redirectUri = linkedin?.redirectUri || 'http://localhost:4000/api/linkedin/callback';

  // --- Hook handlers ---
  const handleGeneratePost = async (e) => {
    e.preventDefault();
    setGeneratingHook(true);
    setNotice(null);
    try {
      const res = await api.runSkill({
        skillId: 'li-post',
        input: ideaInput.trim(),
        saveOutput: true,
      });
      if (res.extractedPost) {
        setHookDraft(res.extractedPost);
      } else if (res.output) {
        setHookDraft(res.output);
      }
      setApproved(false);
      setNotice({ type: 'ok', text: `Post drafted with ${res.model} and saved to out/${res.outputFile}.` });
      loadInitial();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setGeneratingHook(false);
    }
  };

  const handleCopyHook = () => {
    if (!hookDraft) return;
    safeCopy(hookDraft, () => {
      setCopiedHook(true);
      setTimeout(() => setCopiedHook(false), 1600);
    });
  };

  const handleUploadImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setNotice({ type: 'error', text: 'Image must be under 8 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPostImage(reader.result);
        setNotice({ type: 'ok', text: `Attached image: ${file.name}` });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateImage = async () => {
    if (!ideaInput.trim() && !hookDraft.trim()) {
      setNotice({ type: 'error', text: 'Write a post draft or topic idea first to generate an image.' });
      return;
    }
    setGeneratingImage(true);
    setNotice(null);
    try {
      const res = await api.generateImage({
        prompt: ideaInput.trim(),
        postText: hookDraft,
      });
      setPostImage(res.dataUrl);
      setNotice({ type: 'ok', text: `AI image generated with ${res.model} (saved to ${res.savedFile}).` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setGeneratingImage(false);
    }
  };

  const handlePublishLive = async () => {
    if (!linkedin?.connected) {
      setShowSettings(true);
      return;
    }
    if (!hookDraft.trim() || !approved) return;

    setPublishing(true);
    setNotice(null);
    try {
      const res = await api.linkedinPublish({
        text: hookDraft,
        visibility,
        hook: ideaInput.trim() || 'Gravity Desk Draft',
        dryRun: false,
        imageDataUrl: postImage,
      });
      setApproved(false);
      setPostImage('');
      setNotice({
        type: 'ok',
        text: `Published live to LinkedIn (${res.visibility}${postImage ? ' + Image' : ''}) and logged to linkedin/log.md.`,
      });
      loadInitial();
      loadWorkspaceDocs();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setPublishing(false);
    }
  };

  // --- Scout handlers ---
  const handleRunInbox = async () => {
    if (!inboxInput.trim()) return;
    setRunningInbox(true);
    setNotice(null);
    try {
      const res = await api.runSkill({
        skillId: inboxSkill,
        input: inboxInput,
        saveOutput: true,
      });
      setInboxOutput(res.output || '');
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRunningInbox(false);
    }
  };

  const handleCopyInbox = () => {
    if (!inboxOutput) return;
    safeCopy(inboxOutput, () => {
      setCopiedInbox(true);
      setTimeout(() => setCopiedInbox(false), 1600);
    });
  };

  const handleSavePlan = async () => {
    setSavingPlan(true);
    setNotice(null);
    try {
      await api.saveFile('linkedin', 'plan.md', planText);
      setNotice({ type: 'ok', text: 'Saved linkedin/plan.md.' });
      loadInitial();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleRegeneratePlan = async () => {
    setRunningPlan(true);
    setNotice(null);
    try {
      const res = await api.runSkill({
        skillId: 'li-plan',
        input: 'Generate a fresh weekly 4-post schedule and 10-account engagement list from linkedin/voice.md and linkedin/log.md.',
        saveOutput: true,
      });
      setPlanText(res.output || '');
      setNotice({ type: 'ok', text: 'Weekly plan regenerated and saved to linkedin/plan.md.' });
      loadInitial();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRunningPlan(false);
    }
  };

  const handleReauditProfile = async () => {
    setRunningProfile(true);
    setNotice(null);
    try {
      const res = await api.runSkill({
        skillId: 'li-profile',
        input: 'Score inputs/profile.txt on all 12 rubric sections out of 100 and provide humanized rewrites.',
        saveOutput: true,
      });
      setProfileAuditText(res.output || '');
      setNotice({ type: 'ok', text: 'Profile audit updated and saved to out/profile-audit-full.md.' });
      loadInitial();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRunningProfile(false);
    }
  };

  // --- Echo handlers ---
  const handleQuickClean = async () => {
    if (!hookDraft.trim()) return;
    try {
      const res = await api.humanizeCheck(hookDraft, true);
      setHookDraft(res.text);
      setHumanScore(res.score);
      setNotice({ type: 'ok', text: 'Cleaned em dashes, invisible characters, and smart quotes.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleAiHumanize = async () => {
    if (!hookDraft.trim()) return;
    setRunningEcho(true);
    setNotice(null);
    try {
      const res = await api.runSkill({
        skillId: 'li-human',
        input: `Humanize this LinkedIn draft and return the cleaned copy-ready post inside a \`\`\`text block:\n\n${hookDraft}`,
        saveOutput: true,
      });
      if (res.extractedPost) {
        setHookDraft(res.extractedPost);
      }
      setNotice({ type: 'ok', text: 'Draft humanized with li-human and saved to out/echo-test.md.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRunningEcho(false);
    }
  };

  // --- Frame handlers ---
  const handleRunFrame = async () => {
    setRunningFrame(true);
    setNotice(null);
    try {
      const res = await api.runSkill({
        skillId: frameSkill,
        input: frameInput.trim(),
        saveOutput: true,
      });
      setFrameResult(res);
      setNotice({ type: 'ok', text: `Generated with ${frameSkill} and saved to out/${res.outputFile}.` });
      loadInitial();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRunningFrame(false);
    }
  };

  // --- Settings handlers ---
  const handleSaveVoice = async () => {
    setSavingVoice(true);
    try {
      await api.saveFile('linkedin', 'voice.md', voiceText);
      setNotice({ type: 'ok', text: 'Saved linkedin/voice.md.' });
      loadInitial();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSavingVoice(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await api.linkedinDisconnect();
      await loadInitial();
    } finally {
      setDisconnecting(false);
    }
  };

  const handleCopyUri = () => {
    safeCopy(redirectUri, () => {
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1500);
    });
  };

  const getAgentKpi = (id) => {
    if (id === 'scout') {
      return overview?.profileScore ? `${overview.profileScore} / 100` : 'Ready';
    }
    if (id === 'hook') {
      return `${overview?.publishedCount ?? 0} Posted`;
    }
    if (id === 'echo') {
      return humanScore ? `${humanScore.overall} / 100` : 'No Draft';
    }
    return '1 -> 5 + Deck';
  };

  return (
    <div className="sky-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-sun" />
        <div className="sky-cloud cloud-a" />
        <div className="sky-cloud cloud-b" />
      </div>

      <div className="newsroom-container">
        {/* Clean Header */}
        <header className="newsroom-header">
          <div className="brand-block">
            <div className="brand-pill">
              <PaperPlaneIcon size={13} />
              <span>ZERO-GRAVITY NEWSROOM</span>
            </div>
            <h1>Gravity Desk</h1>
            <p className="brand-sub">Abdullah Bin Asim &middot; 4 Live LinkedIn Agents</p>
          </div>

          <div className="header-pills">
            <button
              type="button"
              className={`status-pill ${linkedin?.connected ? 'is-connected' : 'is-disconnected'}`}
              onClick={() => setShowSettings(true)}
            >
              <span className="pill-dot" />
              <span>
                {linkedin?.connected
                  ? `Connected: ${linkedin.profile?.name || 'LinkedIn'}`
                  : 'Connect LinkedIn'}
              </span>
            </button>

            <button
              type="button"
              className="status-pill is-neutral"
              onClick={() => setShowSettings(true)}
            >
              <Settings size={14} />
              <span>Voice &amp; Settings</span>
            </button>
          </div>
        </header>

        {notice && (
          <div className={`toast toast-${notice.type}`} role="status">
            <span>{notice.text}</span>
            <button type="button" className="toast-close" onClick={() => setNotice(null)} aria-label="Dismiss">
              <X size={15} />
            </button>
          </div>
        )}

        {/* 4 Agent Station Cards */}
        <section className="station-grid" aria-label="LinkedIn Agent Stations">
          {AGENTS.map((agent) => {
            const isActive = activeAgent === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                className={`station-card ${isActive ? 'is-active' : ''}`}
                style={{
                  '--agent-color': agent.color,
                  '--agent-soft': agent.softBg,
                }}
                onClick={() => setActiveAgent(agent.id)}
              >
                <div className="station-top">
                  <AgentAvatar id={agent.id} size={46} />
                  <span className="station-kpi-pill">{getAgentKpi(agent.id)}</span>
                </div>
                <div className="station-body">
                  <h2>{agent.name}</h2>
                  <p>{agent.role}</p>
                </div>
              </button>
            );
          })}
        </section>

        {/* Single Focused Workspace */}
        <main
          className="workspace-card"
          style={{ '--agent-color': currentAgent.color, '--agent-soft': currentAgent.softBg }}
        >
          <div className="workspace-head">
            <div className="workspace-title">
              <AgentAvatar id={currentAgent.id} size={38} />
              <div>
                <h2>{currentAgent.name} Station</h2>
                <p>{currentAgent.role}</p>
              </div>
            </div>

            {activeAgent === 'scout' && (
              <div className="pill-switch" role="tablist">
                <button
                  type="button"
                  className={scoutView === 'inbox' ? 'is-on' : ''}
                  onClick={() => setScoutView('inbox')}
                >
                  Inbox &amp; Replies
                </button>
                <button
                  type="button"
                  className={scoutView === 'plan' ? 'is-on' : ''}
                  onClick={() => setScoutView('plan')}
                >
                  Weekly Plan
                </button>
                <button
                  type="button"
                  className={scoutView === 'profile' ? 'is-on' : ''}
                  onClick={() => setScoutView('profile')}
                >
                  Profile Audit
                </button>
              </div>
            )}

            {activeAgent === 'frame' && (
              <div className="pill-switch" role="tablist">
                <button
                  type="button"
                  className={frameSkill === 'li-repurpose' ? 'is-on' : ''}
                  onClick={() => setFrameSkill('li-repurpose')}
                >
                  Repurpose 5 Posts
                </button>
                <button
                  type="button"
                  className={frameSkill === 'li-carousel' ? 'is-on' : ''}
                  onClick={() => setFrameSkill('li-carousel')}
                >
                  Carousel Slides
                </button>
              </div>
            )}
          </div>

          {/* HOOK STATION (Default) */}
          {activeAgent === 'hook' && (
            <div className="station-stack">
              <form className="idea-bar" onSubmit={handleGeneratePost}>
                <input
                  id="hook-idea-input"
                  name="ideaInput"
                  type="text"
                  className="idea-input"
                  value={ideaInput}
                  onChange={(e) => setIdeaInput(e.target.value)}
                  placeholder="Enter a post idea or topic (leave blank to use next slot in plan.md)..."
                />
                <button type="submit" className="btn-primary" disabled={generatingHook}>
                  <Sparkles size={15} />
                  <span>{generatingHook ? 'Generating...' : 'Generate Post'}</span>
                </button>
              </form>

              <div className="hook-split">
                <div className="editor-col">
                  <div className="editor-meta">
                    <span>
                      <strong>{hookDraft.length.toLocaleString()}</strong> / 3,000 chars
                    </span>
                    <span className={hookOverFold ? 'txt-warn' : 'txt-ok'}>
                      Line 1: {firstLine.length}/140
                    </span>
                    {humanScore && (
                      <span className={`score-badge score-${humanScore.verdict.toLowerCase()}`}>
                        Human Score: {humanScore.overall}/100 ({humanScore.verdict})
                      </span>
                    )}
                  </div>

                  <textarea
                    id="hook-draft-textarea"
                    name="hookDraft"
                    className="draft-textarea"
                    rows={14}
                    value={hookDraft}
                    onChange={(e) => {
                      setHookDraft(e.target.value);
                      if (approved) setApproved(false);
                    }}
                    placeholder="Write your LinkedIn post here or generate one above..."
                  />

                  <div className="media-strip">
                    <label className="btn-ghost btn-sm" htmlFor="hook-image-upload">
                      <ImagePlus size={14} />
                      <span>{postImage ? 'Change Image' : 'Upload Image'}</span>
                    </label>
                    <input
                      id="hook-image-upload"
                      name="hookImage"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={handleUploadImage}
                    />

                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={handleGenerateImage}
                      disabled={generatingImage}
                    >
                      <Sparkles size={14} />
                      <span>{generatingImage ? 'Generating Image...' : 'AI Image'}</span>
                    </button>

                    {postImage && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm txt-bad"
                        onClick={() => setPostImage('')}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="publish-footer">
                    <div className="publish-left">
                      <select
                        id="hook-visibility-select"
                        name="visibility"
                        className="vis-select"
                        value={visibility}
                        onChange={(e) => setVisibility(e.target.value)}
                        aria-label="Post visibility"
                      >
                        <option value="PUBLIC">Public</option>
                        <option value="CONNECTIONS">Connections</option>
                      </select>

                      <label className="approve-check">
                        <input
                          id="hook-approve-checkbox"
                          name="approved"
                          type="checkbox"
                          checked={approved}
                          onChange={(e) => setApproved(e.target.checked)}
                        />
                        <span>I reviewed &amp; approve publishing</span>
                      </label>
                    </div>

                    <div className="publish-btns">
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={handleCopyHook}
                        disabled={!hookDraft.trim()}
                      >
                        {copiedHook ? <Check size={15} /> : <Copy size={15} />}
                        <span>{copiedHook ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        type="button"
                        className="btn-primary"
                        onClick={handlePublishLive}
                        disabled={publishing || (linkedin?.connected && (!approved || !hookDraft.trim()))}
                      >
                        <Send size={15} />
                        <span>
                          {publishing
                            ? 'Publishing...'
                            : linkedin?.connected
                            ? 'Publish Live'
                            : 'Connect to Publish'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="preview-col">
                  <div className="li-preview-card">
                    <div className="li-preview-top">
                      <div className="li-avatar">
                        {linkedin?.profile?.picture ? (
                          <img src={linkedin.profile.picture} alt="" />
                        ) : (
                          <span>{(linkedin?.profile?.name || 'AB').slice(0, 2).toUpperCase()}</span>
                        )}
                      </div>
                      <div>
                        <strong>{linkedin?.profile?.name || 'Abdullah Bin Asim'}</strong>
                        <span>LinkedIn Preview &middot; {visibility === 'PUBLIC' ? 'Public' : 'Connections'}</span>
                      </div>
                    </div>
                    <div className="li-preview-text">
                      {hookDraft.trim() || 'Your live LinkedIn preview appears here as you type.'}
                    </div>
                    {postImage && (
                      <div className="li-preview-img-wrap">
                        <img src={postImage} alt="Attached LinkedIn post visual" className="li-preview-img" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SCOUT STATION */}
          {activeAgent === 'scout' && (
            <div className="station-stack">
              {scoutView === 'inbox' && (
                <>
                  <div className="sub-toggle">
                    <button
                      type="button"
                      className={inboxSkill === 'li-inbox' ? 'is-on' : ''}
                      onClick={() => setInboxSkill('li-inbox')}
                    >
                      DMs &amp; Invites (li-inbox)
                    </button>
                    <button
                      type="button"
                      className={inboxSkill === 'li-reply' ? 'is-on' : ''}
                      onClick={() => setInboxSkill('li-reply')}
                    >
                      Post Comments (li-reply)
                    </button>
                  </div>

                  <textarea
                    id="scout-inbox-textarea"
                    name="inboxInput"
                    className="draft-textarea"
                    rows={6}
                    value={inboxInput}
                    onChange={(e) => setInboxInput(e.target.value)}
                    placeholder={
                      inboxSkill === 'li-inbox'
                        ? 'Paste LinkedIn DMs or connection requests here...'
                        : 'Paste comments left on your LinkedIn post here...'
                    }
                  />

                  <div className="action-row">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleRunInbox}
                      disabled={runningInbox || !inboxInput.trim()}
                    >
                      <Sparkles size={15} />
                      <span>{runningInbox ? 'Triaging...' : 'Triage & Draft'}</span>
                    </button>
                  </div>

                  {inboxOutput && (
                    <div className="output-panel">
                      <div className="output-panel-head">
                        <span>Result saved to out/{inboxSkill === 'li-inbox' ? 'scout-inbox.md' : 'scout-replies.md'}</span>
                        <button type="button" className="btn-ghost btn-sm" onClick={handleCopyInbox}>
                          {copiedInbox ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedInbox ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <pre className="markdown-pre">{inboxOutput}</pre>
                    </div>
                  )}
                </>
              )}

              {scoutView === 'plan' && (
                <>
                  <textarea
                    id="scout-plan-textarea"
                    name="planText"
                    className="draft-textarea mono"
                    rows={15}
                    value={planText}
                    onChange={(e) => setPlanText(e.target.value)}
                  />
                  <div className="action-row">
                    <button type="button" className="btn-ghost" onClick={handleSavePlan} disabled={savingPlan}>
                      <Save size={15} />
                      <span>{savingPlan ? 'Saving...' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleRegeneratePlan}
                      disabled={runningPlan}
                    >
                      <Sparkles size={15} />
                      <span>{runningPlan ? 'Regenerating...' : 'Regenerate (li-plan)'}</span>
                    </button>
                  </div>
                </>
              )}

              {scoutView === 'profile' && (
                <>
                  <div className="profile-bar">
                    <div>
                      <span className="muted-label">Live Profile Score</span>
                      <strong className="big-score">
                        {overview?.profileScore ? `${overview.profileScore} / 100` : 'Not scored'}
                      </strong>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleReauditProfile}
                      disabled={runningProfile}
                    >
                      <Sparkles size={15} />
                      <span>{runningProfile ? 'Auditing...' : 'Re-audit Profile'}</span>
                    </button>
                  </div>
                  <pre className="markdown-pre">{profileAuditText || 'No profile audit found yet.'}</pre>
                </>
              )}
            </div>
          )}

          {/* ECHO STATION */}
          {activeAgent === 'echo' && (
            <div className="station-stack">
              <div className="echo-grid">
                <div className="echo-editor-col">
                  <textarea
                    id="echo-draft-textarea"
                    name="echoDraft"
                    className="draft-textarea"
                    rows={13}
                    value={hookDraft}
                    onChange={(e) => {
                      setHookDraft(e.target.value);
                      if (approved) setApproved(false);
                    }}
                    placeholder="Paste or edit your Hook draft here to check and humanize it..."
                  />
                  <div className="action-row">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={handleQuickClean}
                      disabled={!hookDraft.trim()}
                    >
                      <Wand2 size={15} />
                      <span>Quick Clean</span>
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleAiHumanize}
                      disabled={runningEcho || !hookDraft.trim()}
                    >
                      <Sparkles size={15} />
                      <span>{runningEcho ? 'Humanizing...' : 'Humanize with AI (li-human)'}</span>
                    </button>
                  </div>
                </div>

                <div className="echo-checks-col">
                  <div className="checks-header">
                    <strong>5-Check Detection Panel</strong>
                    {humanScore && (
                      <span className={`score-badge score-${humanScore.verdict.toLowerCase()}`}>
                        {humanScore.overall}/100 &middot; {humanScore.verdict}
                      </span>
                    )}
                  </div>
                  {humanScore?.checks?.length ? (
                    <div className="checks-list">
                      {humanScore.checks.map((c) => (
                        <div key={c.name} className="check-row">
                          <div className="check-top">
                            <span>{c.name}</span>
                            <strong>{c.score}/100</strong>
                          </div>
                          <div className="bar-track">
                            <div
                              className={`bar-fill ${c.score >= 70 ? 'is-ok' : c.score >= 55 ? 'is-warn' : 'is-bad'}`}
                              style={{ width: `${c.score}%` }}
                            />
                          </div>
                          <small>{c.note}</small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-box">Type or paste a draft to score it live.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* FRAME STATION */}
          {activeAgent === 'frame' && (
            <div className="station-stack">
              <textarea
                id="frame-input-textarea"
                name="frameInput"
                className="draft-textarea"
                rows={6}
                value={frameInput}
                onChange={(e) => setFrameInput(e.target.value)}
                placeholder={
                  frameSkill === 'li-repurpose'
                    ? 'Optional: paste transcript, article, or notes (leave blank to use inputs/video_transcript.txt)...'
                    : 'Optional: enter topic or framework for an 8-12 slide carousel...'
                }
              />

              <div className="action-row">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleRunFrame}
                  disabled={runningFrame}
                >
                  <Sparkles size={15} />
                  <span>{runningFrame ? 'Generating...' : 'Generate'}</span>
                </button>
              </div>

              {frameResult && (
                <div className="output-panel">
                  <div className="output-panel-head">
                    <span>Saved to out/{frameResult.outputFile}</span>
                    {frameResult.extractedPost && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => {
                          setHookDraft(frameResult.extractedPost);
                          setApproved(false);
                          setActiveAgent('hook');
                        }}
                      >
                        <Send size={14} />
                        <span>Send to Hook</span>
                      </button>
                    )}
                  </div>
                  <pre className="markdown-pre">{frameResult.output}</pre>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Clean Settings Modal */}
      {showSettings && (
        <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Voice &amp; LinkedIn Settings</h2>
              <button
                type="button"
                className="icon-close"
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <section className="modal-section">
                <div className="modal-section-head">
                  <div className="li-title">
                    <Linkedin size={18} className="li-icon" />
                    <strong>LinkedIn OAuth 2.0</strong>
                  </div>
                  <span className={`score-badge ${linkedin?.connected ? 'score-pass' : 'score-review'}`}>
                    {linkedin?.connected ? 'Connected' : 'Not Connected'}
                  </span>
                </div>

                {linkedin?.connected ? (
                  <div className="li-connected-row">
                    <div>
                      <strong>{linkedin.profile?.name}</strong>
                      <div className="muted-label">{linkedin.profile?.email}</div>
                    </div>
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={handleDisconnect}
                      disabled={disconnecting}
                    >
                      {disconnecting ? 'Disconnecting...' : 'Disconnect'}
                    </button>
                  </div>
                ) : linkedin?.configured ? (
                  <a href="/api/linkedin/auth" className="btn-primary">
                    <Linkedin size={15} />
                    <span>Connect with LinkedIn</span>
                  </a>
                ) : (
                  <div className="oauth-help">
                    <p>
                      Add <code>LINKEDIN_CLIENT_ID</code> and <code>LINKEDIN_CLIENT_SECRET</code> in root{' '}
                      <code>.env</code>, and set this Redirect URI in{' '}
                      <a href="https://www.linkedin.com/developers/apps" target="_blank" rel="noreferrer">
                        LinkedIn Developers <ExternalLink size={12} />
                      </a>
                      :
                    </p>
                    <div className="uri-row">
                      <code>{redirectUri}</code>
                      <button type="button" className="btn-ghost btn-sm" onClick={handleCopyUri}>
                        {copiedUri ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="modal-section">
                <div className="modal-section-head">
                  <strong>Your Voice Guide (linkedin/voice.md)</strong>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={handleSaveVoice}
                    disabled={savingVoice}
                  >
                    <Save size={14} />
                    <span>{savingVoice ? 'Saving...' : 'Save Voice'}</span>
                  </button>
                </div>
                <textarea
                  id="settings-voice-textarea"
                  name="voiceText"
                  className="draft-textarea mono"
                  rows={8}
                  value={voiceText}
                  onChange={(e) => setVoiceText(e.target.value)}
                />
              </section>

              <section className="modal-section">
                <strong>Publish Log (linkedin/log.md)</strong>
                <pre className="markdown-pre small">{logText || 'No posts logged yet.'}</pre>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
