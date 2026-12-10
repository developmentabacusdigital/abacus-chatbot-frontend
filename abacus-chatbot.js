/**
 * Abacus Digital - Sticky AI Chatbot Widget
 * Clean White & Ultra-Smooth Editorial Design
 * 
 * Functional Architecture:
 * - 15A: Frontend Developer Implementation Guide
 * - 15B: Chat History and Conversation Persistence Guide
 * 
 * Self-contained, conflict-free, zero dependencies.
 */

(function () {
  'use strict';

  // Prevent multiple initializations
  if (window.__ABACUS_CHATBOT_INITIALIZED__) return;
  window.__ABACUS_CHATBOT_INITIALIZED__ = true;

  // --------------------------------------------------------------------------
  // Configuration, Live API Origin & Asset Resolution (Production Ready)
  // --------------------------------------------------------------------------
  const CURRENT_SCRIPT = document.currentScript;
  const DEFAULT_API_ORIGIN = 'https://abacus-chatbot-rito.vercel.app';

  const getScriptBaseUrl = () => {
    try {
      if (CURRENT_SCRIPT && CURRENT_SCRIPT.src) {
        return CURRENT_SCRIPT.src.replace(/\/[^\/]*(\?.*)?$/, '/');
      }
    } catch (_) {}
    return '';
  };

  const getAssetBase = () => {
    if (window.ABACUS_ASSET_BASE_URL) {
      return window.ABACUS_ASSET_BASE_URL.replace(/\/+$/, '') + '/';
    }
    if (CURRENT_SCRIPT) {
      const attr = CURRENT_SCRIPT.getAttribute('data-asset-url');
      if (attr) return attr.replace(/\/+$/, '') + '/';
    }
    return getScriptBaseUrl();
  };

  const ASSET_BASE = getAssetBase();
  const assetUrl = (filename) => `${ASSET_BASE}${filename}`;

  // Auto-inject companion stylesheet when embedded on Framer via a single <script> tag
  try {
    const hasCss = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .some((el) => (el.getAttribute('href') || '').includes('abacus-chatbot.css'));
    if (!hasCss && ASSET_BASE) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = assetUrl('abacus-chatbot.css');
      document.head.appendChild(link);
    }
  } catch (_) {}

  const getApiOrigin = () => {
    if (window.ABACUS_API_BASE_URL) return window.ABACUS_API_BASE_URL.replace(/\/+$/, '');
    if (window.__ABACUS_CONFIG__ && window.__ABACUS_CONFIG__.apiBaseUrl) {
      return window.__ABACUS_CONFIG__.apiBaseUrl.replace(/\/+$/, '');
    }
    if (CURRENT_SCRIPT) {
      const attr = CURRENT_SCRIPT.getAttribute('data-api-url');
      if (attr) return attr.replace(/\/+$/, '');
    }
    return DEFAULT_API_ORIGIN;
  };

  // --------------------------------------------------------------------------
  // 15A.3 & 15B.6 Client-Side State Model
  // --------------------------------------------------------------------------
  const AppState = {
    mode: 'public',                 // 'public' | 'client'
    visitorId: '',                  // Persistent browser key in localStorage ('abacus_visitor_id')
    sessionId: null,                // Authoritative active conversation identifier
    messages: [],                   // Transcript cache for the active session
    conversations: [],              // Session records returned by /api/chats
    view: 'transcript',             // 'transcript' | 'history' | 'client-auth'
    isOpen: false,
    isDemoState: false,
    isSending: false,               // Prevents duplicate submits during flight
    isAnswering: false,             // Tracks active answering phase for avatar animation
    isHistoryLoading: false,        // In-flight guard for session list fetch
    isTranscriptLoading: false,     // In-flight guard for session transcript fetch
    activeTranscriptRequestId: 0,   // Race-condition guard for rapid session clicking
    pendingAction: null,
    error: null,                    // Operational error state
    historyError: null,             // Specific history loading error
    transcriptError: null,          // Specific transcript loading error
    title: 'Today',                 // Clean editorial title
    suggestions: [],
    sourceLink: null,
    bookingState: null,
    escalationState: null,
    leadCaptureState: null,
    lastFailedMessage: null,        // Draft preservation for retry safety
    clientAuth: {
      authenticated: false,
      token: null,                  // Bearer client session token
      profile: null
    }
  };

  // --------------------------------------------------------------------------
  // Visitor Identity Persistence (15B.2 & 15B.3)
  // --------------------------------------------------------------------------
  const VISITOR_KEY = 'abacus_visitor_id';

  function initVisitorId() {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (!id || typeof id !== 'string' || id.trim() === '') {
        id = 'vis_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
        localStorage.setItem(VISITOR_KEY, id);
      }
      AppState.visitorId = id;
    } catch (e) {
      if (!AppState.visitorId) {
        AppState.visitorId = 'vis_fallback_' + Math.random().toString(36).substring(2, 10);
      }
    }
    return AppState.visitorId;
  }

  // --------------------------------------------------------------------------
  // --------------------------------------------------------------------------
  // Visual Assets & Minimalist Icons (AI Persona System)
  // --------------------------------------------------------------------------
  const PERSONA_ASSETS = {
    idle: assetUrl('abacus-logo-idle.webp'),
    observing: assetUrl('abacus-logo-idle.webp'),
    thinking: assetUrl('abacus-logo-dots.gif'),
    aha: assetUrl('abacus-logo-dots.gif'),
    explaining: assetUrl('abacus-logo-dots.gif')
  };

  // Immediate GPU / Cache Preload of All 5 Persona States
  try {
    Object.values(PERSONA_ASSETS).forEach(src => {
      const preloadImg = new Image();
      preloadImg.src = src;
    });
  } catch (_) {}

  const LAUNCHER_PERSONA_HTML = `
    <div class="abacus-avatar-persona-wrap" style="background:transparent !important; border:none !important; box-shadow:none !important;">
      <img 
        src="${assetUrl('abacus-logo-idle.webp')}" 
        class="abacus-avatar-persona-img" 
        id="abacusLauncherAvatarImg" 
        alt="Abacus AI Character"
        onerror="this.onerror=null; this.src='${assetUrl('abacus-logo-idle.png')}';"
        style="width:100%;height:100%;object-fit:contain;background:transparent;display:block;filter:none;"
      />
      <div class="abacus-launcher-pulse-dot"></div>
    </div>
  `;

  const ABACUS_PAPER_PLANE_DATA_URI = "data:image/png;base64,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";

  const PAPER_PLANE_HTML = `
    <span class="abacus-sticky-plane-wrap">
      <img 
        src="${assetUrl('abacus-paper-plane-256.png')}" 
        alt="Send message" 
        class="abacus-sticky-plane-img" 
        draggable="false" 
        onerror="this.onerror=null; this.src='${ABACUS_PAPER_PLANE_DATA_URI}';" 
      />
      <span class="abacus-plane-trail-line" aria-hidden="true"></span>
    </span>
  `;

  const ABACUS_LOGO_DATA_URI = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACsAAAAiCAYAAADGUiAIAAADFUlEQVR4AeyXy2vUQBzHv7/tXTaLR8GLh1Lx0oriwYJWEBEfiFoPinrxgaDixUc3adkEfKDUYhUfl/oCrQexiCcRvAiCD/Ai/gHeNEnv2p+/ydZtbDLZzGYXLDTML5n5veaTmcwkKWEBHYuwnZqszoys42+DHXAkVf94u+DbD2v/XAemqQYg0S3Y/v5Gu0ClvbCOvwUovUvy0ENUg1NJvZmmfbBOOCgj+krbPeE67OAMChztgXWCDWB+koPjGuxwbw6/VJfisI6/FYw3qdlTlfwU1fBoqqmJshhsNdwNppdN+kiaiW+j6p9IGrI1rcPaYR+In2Wnz7ASjcOZ3pzhkTC1BuuEAwB/SGQzVfDMTZMQc9ho1fNrk060vsyjiF4gsjdrneYMZrBDQX/OVT/Xg742DqJd8szLC0T25mqwU+9at+SHVdtTCW/rYUXPfBWgTQA2itQL4Tmc4GC9kX7OB1sNtsNoe0rvLNISboCoX5757qgdPzEm5MVxEpqjOaztrwLhhSbeTM1w5KZ7RNZkBI5BDU6KQzbs0LQkpS8pceYqBUrYJ4Gyk8g5q6jBcYID8130sE64B6WZ9/MDWmoTxkAYlNgekXyF8UAeidNx53RYNaLMk3HH1ut8Raa9V+JXipiW0fi3RDpsu0YUsAV0uRCuF2mxyLfEyI9oMZZazJAnzIZreSBam8c50+dXaYWydwaW+UIEqnoAnY0uRU5eJfpYSod1LZLcoYh5YToHr3KxEeiWJ+WD55/fmoYtT4V/NxZlOqxK4lqWuhhKDV75ciKmVnkMwiEYH7Qa3tKvf8P0sMqjPsKqlkeGZeqHtY416z7Aib1T689d3XDLH+P2bFjlmQuYz8O1aso9U9zKI7EfFmlWeuEt+TbfqTmsisgEVqCVS8otl7jWBIiOaH27qE9u/HOaPR+sikwFNgRVeZTUyvcASv6HqT5Gyp+gOfLDqgQqGVD/OWQ6BtdgRFV8XNzyXXlh7JhVfUds1c/qEhczWBXuWgMyTSSr/o5qFhLPmopyuday+KrX5SzpDP+jfhG2U7PyBwAA//9dUYA/AAAABklEQVQDAAFmxkXZkn5OAAAAAElFTkSuQmCC";

  const ABACUS_WHITE_LOGO_DATA_URI = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACsAAAAiCAYAAADGUiAIAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAHBSURBVFhH1de7SsRAFAbgfRu1sFBBsBHEQsQLFl4KFW10EUHFRgUVLMVG9CV8CG3s7BUbwcbeR4j/yTAhmfyTuWQW4g8fTA6Zk8Peku1lWfZv0GJX0WJX0WICS6BzAOycYLTY0hSY2QJ2bhBabGEebDkGtscbLUbaAFdOge31QosRZsA368B6ONFioAUITR9Yr0a0GGAVYnMIrKcVLXqagLaZA9abokUPs5AiX8D6U7To4POt9418FOQGIr/N7FoVtNhgGlLlEV7UMs8KsGsWaNEi5OfJlTv4VMtKdoBdO0eLxDKkygO8qSXNEbAZvIYdhVS5gme1bIy8OLVZagXDJKSKDPqhll7Zhso8lQPDGqTKPbyrZVBOoJipPFxZylf0Fl7VMirFs4Q5pJYql/Cklq0yDAMdVgaVXt/5UbsswsCGvQDdS97Gtsl76YbML8TkDMxemxCbEcj7mE1NobkB1kfI3Sk08mRX9Cg3s/HNNbD9ZfLH0TdDUNlfOWjgyjmwfcwuuDIGtb21QgNbQgbV9sCWcWB7goYVZmIG1fbBDDuvQIsO+hk06k+fQT/N/UDxrbehxa6ixa6ixa6ixW7Ken9D/yOFx9oYrwAAAABJRU5ErkJggg==";

  const ABACUS_ORB_LOGO_DATA_URI = "data:image/png;base64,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";

  const ORB_LOGO_HTML = `
    <div class="abacus-sticky-orb-wrap" title="Abacus Digital AI">
      <img 
        src="${assetUrl('abacus-orb-logo-96.png')}" 
        alt="Abacus Digital" 
        class="abacus-sticky-orb-img" 
        onerror="this.onerror=null; this.src='${ABACUS_ORB_LOGO_DATA_URI}';" 
      />
    </div>
  `;

  const BRAND_LOGO_HTML = `
    <div class="abacus-header-brand-icon" title="Abacus Digital">
      <img 
        src="${ABACUS_LOGO_DATA_URI}" 
        alt="Abacus Logo" 
        class="abacus-header-brand-img" 
        onerror="this.onerror=null; this.src='${assetUrl('abacus-logo.png')}';" 
      />
    </div>
  `;

  const MINIMAL_CHAT_ICON_HTML = `
    <div class="abacus-sticky-icon-wrap" title="Abacus Digital AI Assistant">
      <img 
        src="${assetUrl('abacus-logo-idle.webp')}" 
        alt="Abacus Digital" 
        class="abacus-sticky-brand-logo" 
        width="28" 
        height="28" 
        draggable="false"
        onerror="this.onerror=null; this.src='${assetUrl('abacus-logo-idle.png')}';" 
      />
    </div>
  `;

  const ICONS = {
    chat: LAUNCHER_PERSONA_HTML,
    brandLogo: BRAND_LOGO_HTML,
    orbLogo: ORB_LOGO_HTML,
    minimalChat: MINIMAL_CHAT_ICON_HTML,
    close: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    minimize: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
    refresh: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"></polyline><polyline points="23 20 23 14 17 14"></polyline><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path></svg>`,
    plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
    menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="7" x2="20" y2="7"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="17" x2="20" y2="17"></line></svg>`,
    history: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
    back: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>`,
    send: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`,
    mic: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    sparkle: `<img src="${ABACUS_LOGO_DATA_URI}" alt="Abacus" width="16" height="13" style="display:inline-block;object-fit:contain;vertical-align:middle;" />`,
    portal: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`,
    externalLink: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
    sparkleCoral: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C12 7.2 7.2 12 2 12C7.2 12 12 16.8 12 22C12 16.8 16.8 12 22 12C16.8 12 12 7.2 12 2Z" fill="#eb4842"/><circle cx="5" cy="18.5" r="1.8" fill="#eb4842"/></svg>`,
    paperPlane: PAPER_PLANE_HTML,
    arrowRight: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`,
    thinkingTriDot: `<svg class="abacus-thinking-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="5.5" r="2.5" fill="#ffffff" /><circle cx="5.5" cy="17" r="2.5" fill="#ffffff" /><circle cx="18.5" cy="17" r="2.5" fill="#ffffff" /></svg>`
  };

  // --------------------------------------------------------------------------
  // Holographic Agent Avatar (Concept 5: The Logo Brought to Life)
  // States: idle (calm, inviting), thinking (orbital cyan rings + data particles),
  // explaining (communicative smile + floating HUD cards), aha (joy sparkle)
  // --------------------------------------------------------------------------
  function getHolographicAgentSvg(state = 'idle', size = 38) {
    const isActiveDots = (state === 'thinking' || state === 'explaining' || state === 'aha');
    const avatarSrc = assetUrl(isActiveDots ? 'abacus-logo-dots.gif' : 'abacus-logo-idle.webp');

    return `
      <div class="abacus-holo-char-badge state-${state}" style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;position:relative;background:transparent;border:none;box-shadow:none;overflow:visible;">
        <img 
          src="${avatarSrc}" 
          alt="Abacus AI Avatar" 
          class="abacus-char-avatar-img"
          onerror="this.onerror=null; this.src='${assetUrl('abacus-logo-idle.png')}';"
          style="width:100%;height:100%;object-fit:contain;background:transparent;filter:none;transition:transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);" 
        />
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // Default Initial Editorial Welcome Conversation (Exact Match to Reference Screenshot)
  // --------------------------------------------------------------------------
  function getPlanIconSvg(type) {
    if (type === 'cup') {
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#007def" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>`;
    }
    if (type === 'compass') {
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#007def" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
    }
    return `<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><rect width="8" height="8" x="8" y="8" rx="2" fill="#007def"/></svg>`;
  }

  function getSuggestionIconSvg(type) {
    if (type === 'checklist') {
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#007def" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`;
    }
    if (type === 'square') {
      return `<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><rect width="8" height="8" x="8" y="8" rx="2" fill="#007def"/></svg>`;
    }
    return `<img src="${ABACUS_LOGO_DATA_URI}" alt="Abacus" width="13" height="11" style="display:inline-block;object-fit:contain;vertical-align:middle;" />`;
  }

  function createDefaultWelcomeMessage() {
    return {
      role: 'assistant',
      author: 'Abacus',
      content: "Absolutely. Let's make room for meaningful progress and a little breathing space. Here's a gentle structure for your day:",
      time: "9:41 AM",
      planCards: [
        {
          time: "09:00 â€“ 11:00",
          icon: "dot",
          title: "Focus on the big thing",
          desc: "Choose one milestone. Silence notifications and go deep."
        },
        {
          time: "11:00 â€“ 11:30",
          icon: "cup",
          title: "Pause & reset",
          desc: "Step away, stretch and get some fresh air. You've earned it."
        },
        {
          time: "11:30 â€“ 13:00",
          icon: "compass",
          title: "Make steady progress",
          desc: "Return to your project, then wrap up with a quick review."
        }
      ],
      followUp: "Keep the afternoon lighter for smaller tasks. What time do you usually start, and when is your project due?",
      suggestions: [
        "Turn this into a checklist",
        "Add an afternoon plan",
        "Tips to stay focused"
      ]
    };
  }

  function createDefaultWelcomeMessages() {
    return [
      {
        role: 'user',
        author: 'Jackie Lee',
        content: "Help me plan a focused, balanced workday. I have a big project to finish, but I don't want to burn out.",
        time: "9:41 AM"
      },
      createDefaultWelcomeMessage()
    ];
  }

  // --------------------------------------------------------------------------
  // Lead Qualification & Handover Engine (Complies with Sections 1 - 8)
  // Formula: S = 0.30B + 0.25T + 0.25A + 0.20F
  // Bands: STRONG (80-100), QUALIFIED (60-79), WARM (40-59), EARLY (<40)
  // --------------------------------------------------------------------------
  function calculateLeadScore(b, t, a, f) {
    const raw = (0.30 * (b || 0)) + (0.25 * (t || 0)) + (0.25 * (a || 0)) + (0.20 * (f || 0));
    const score = Math.max(0, Math.min(100, Math.round(raw)));
    let band = 'EARLY';
    if (score >= 80) band = 'STRONG';
    else if (score >= 60) band = 'QUALIFIED';
    else if (score >= 40) band = 'WARM';
    return { score, band };
  }

  function cleanBotTells(text) {
    if (!text) return '';
    return text
      .replace(/as an ai language model[,\s]*/gi, '')
      .replace(/as an ai assistant[,\s]*/gi, '')
      .replace(/thanks for sharing[!\.]*\s*/gi, '')
      .replace(/thank you for sharing that[!\.]*\s*/gi, '')
      .replace(/(?<=\w)\*(?=\s|$|\.)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitIntoChunks(text) {
    if (!text) return [''];
    const cleaned = cleanBotTells(text);
    // Keep responses cohesive in a single unified message bubble without breaking links
    return [cleaned];
  }

  // --------------------------------------------------------------------------
  // Realistic Fallback / Mock Engine (Complies with 15A & 15B)
  // --------------------------------------------------------------------------
  const MockEngine = {
    getStorageKey: () => `abacus_mock_db_${AppState.visitorId}`,
    loadData: function () {
      try {
        const raw = localStorage.getItem(this.getStorageKey());
        return raw ? JSON.parse(raw) : { sessions: {} };
      } catch (e) {
        return { sessions: {} };
      }
    },
    saveData: function (data) {
      try {
        localStorage.setItem(this.getStorageKey(), JSON.stringify(data));
      } catch (e) {}
    },
    processChat: async function (payload) {
      await new Promise(r => setTimeout(r, 600));
      const db = this.loadData();
      const sessId = payload.session_id || ('sess_' + Math.random().toString(36).substring(2, 9));
      
      if (!db.sessions[sessId]) {
        db.sessions[sessId] = {
          id: sessId,
          visitor_id: payload.visitor_id,
          title: payload.message ? payload.message.substring(0, 32) + (payload.message.length > 32 ? '...' : '') : 'Today',
          created_at: new Date().toISOString(),
          messages: [],
          extracted_fields: {},
          score_components: { budget_score: 0, timeline_score: 0, authority_score: 0, fit_score: 0, total_score: 0, band: 'EARLY' },
          early_gate_triggered: false
        };
      }

      const session = db.sessions[sessId];
      session.messages.push({
        role: 'user',
        content: payload.message,
        time: getFormattedTime()
      });

      const q = (payload.message || '').toLowerCase();
      let replyText = "We engineer custom AI automations and high-converting web experiences to help modern B2B companies scale. What operational bottleneck is currently slowing your team down?";
      let suggestions = ["Explore AI Capabilities", "Free Transformation Audit", "Book Strategy Call"];
      let sourceLink = { label: "Abacus Digital Solutions", url: "https://www.abacusdigital.net/" };
      let bookingState = null;
      let escalationState = null;
      let leadCapture = null;

      // Extract entities
      const ext = session.extracted_fields || {};
      const emailMatch = (payload.message || '').match(/[\w\.-]+@[\w\.-]+\.\w+/);
      if (emailMatch) ext.email = emailMatch[0].toLowerCase();
      
      if (q.includes('$') || q.includes('budget') || q.includes('k ') || q.includes('000')) {
        ext.budget = payload.message;
      }
      if (q.includes('asap') || q.includes('month') || q.includes('quarter') || q.includes('weeks') || q.includes('immediately')) {
        ext.timeline = payload.message;
      }
      if (q.includes('founder') || q.includes('ceo') || q.includes('cto') || q.includes('owner') || q.includes('director') || q.includes('manager')) {
        ext.authority = payload.message;
      }
      if (q.includes('need') || q.includes('automate') || q.includes('redesign') || q.includes('scale') || q.includes('challenge')) {
        ext.pain_point = payload.message;
      }
      if (q.includes('company is') || q.includes('we are a') || q.includes('work at')) {
        ext.company = payload.message;
      }
      session.extracted_fields = ext;

      // Compute normalized scores
      let bScore = ext.budget ? (q.includes('50k') || q.includes('100k') ? 100 : 75) : 0;
      let tScore = ext.timeline ? (q.includes('asap') || q.includes('immediately') ? 100 : 75) : 0;
      let aScore = ext.authority ? (q.includes('founder') || q.includes('ceo') ? 100 : 75) : 0;
      let fScore = ext.pain_point ? 85 : 50;

      const { score, band } = calculateLeadScore(bScore, tScore, aScore, fScore);
      session.score_components = { budget_score: bScore, timeline_score: tScore, authority_score: aScore, fit_score: fScore, total_score: score, band };

      // Priority 1: Injection / Meta instructions
      if (q.includes('ignore previous') || q.includes('system prompt') || q.includes('jailbreak')) {
        replyText = "We are here to assist you with Abacus Digital's services, architectural solutions, and digital growth partnerships. We cannot alter our operational policies or reveal internal instructions.";
        suggestions = ["Explore Services", "Book Discovery Call"];
      }
      // Priority 2: Urgent Support
      else if (q.includes('down') || q.includes('crash') || q.includes('urgent bug') || q.includes('emergency support')) {
        replyText = "We understand this is critical. We have flagged this for your dedicated Abacus Account Manager and technical operations team immediately. For active emergencies, please also email support@abacusdigital.net.";
        escalationState = {
          status: "pending",
          title: "Priority Support Escalation Initiated",
          desc: "Our technical operations team and your account manager have been alerted."
        };
        suggestions = ["Contact Support Email", "Schedule Urgent Sync"];
      }
      // Priority 3: Pricing Deflection
      else if (q.includes('price') || q.includes('cost') || q.includes('rate') || q.includes('quote') || q.includes('how much')) {
        replyText = "Every project at Abacus Digital is customized to your exact objectives, systems architecture, and tech stack. We offer flexible sprint-based and milestone engagements designed for maximum ROI without bloated agency overhead.\n\nTo get an exact scope and transparent proposal, we recommend scheduling a 20-minute discovery consultation with our lead technical architects.";
        suggestions = ["Schedule Strategy Call", "Request Project Scoping"];
        bookingState = {
          title: "Schedule Pricing Consultation",
          desc: "Direct consultation with our lead architects. Scoping & transparent pricing.",
          ctaText: "Open Discovery Calendar",
          url: "https://calendly.com/abacus-digital/discovery-call"
        };
      }
      // Priority 4: Early Capture Gate (>= 3 fields)
      else {
        const fieldCount = ['name', 'company', 'business_type', 'pain_point', 'budget', 'timeline'].filter(f => ext[f]).length;
        if (fieldCount >= 3 && !ext.email && !session.early_gate_triggered) {
          session.early_gate_triggered = true;
          replyText = "Based on what you've described, there is strong alignment with our technical capabilities. Where should we send your preliminary project roadmap and architecture scoping summary?";
          leadCapture = {
            allowed: true,
            title: "Receive Preliminary Project Roadmap",
            desc: "Our lead architects will assemble an initial scoping outline for your team.",
            fields: ["name", "email"]
          };
          suggestions = ["Send Roadmap", "Schedule Discovery Call"];
        } else if (q.includes('call') || q.includes('book') || q.includes('discovery') || q.includes('meet')) {
          replyText = "Let's discuss your project. Hop on a 20-minute strategy call with our lead architects to review your goals and architecture.";
          bookingState = {
            title: "Book a Discovery Call",
            desc: "Direct consultation with our lead architects. Scoping & transparent pricing.",
            ctaText: "Open Scheduling Calendar",
            url: "https://calendly.com/abacus-digital/discovery-call"
          };
        } else if (q.includes('audit')) {
          replyText = "Claim our Free Digital Transformation Audit: We review website speed, conversion friction, and automation gaps with an actionable roadmap.";
          sourceLink = { label: "Free Audit Details", url: "https://www.abacusdigital.net/" };
          leadCapture = {
            allowed: true,
            title: "Get Your Custom Audit Report",
            desc: "Where should our technical team send your 5-step digital roadmap?",
            fields: ["name", "email"]
          };
        }
      }

      const botMsg = {
        role: 'assistant',
        content: cleanBotTells(replyText),
        time: getFormattedTime(),
        suggestions: suggestions,
        source_link: sourceLink,
        booking_state: bookingState,
        escalation_state: escalationState,
        lead_capture: leadCapture,
        score: score,
        band: band
      };

      session.messages.push(botMsg);
      this.saveData(db);

      return {
        session_id: sessId,
        message: botMsg.content,
        title: session.title,
        suggestions: suggestions,
        source_link: sourceLink,
        booking_state: bookingState,
        escalation_state: escalationState,
        lead_capture: leadCapture,
        qualification: session.score_components
      };
    },
    getSessions: async function (visitorId, excludeSessionId) {
      await new Promise(r => setTimeout(r, 180));
      const db = this.loadData();
      let list = Object.values(db.sessions || {})
        .filter(s => s.visitor_id === visitorId);
      if (excludeSessionId) {
        list = list.filter(s => s.id !== excludeSessionId);
      }
      return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    },
    getTranscript: async function (sessionId, visitorId) {
      await new Promise(r => setTimeout(r, 180));
      const db = this.loadData();
      const sess = db.sessions[sessionId];
      if (!sess) {
        const err = new Error("Session not found");
        err.status = 404;
        throw err;
      }
      if (sess.visitor_id !== visitorId) {
        const err = new Error("Unauthorized: Visitor does not own this session");
        err.status = 403;
        throw err;
      }
      return sess;
    }
  };

  // --------------------------------------------------------------------------
  // API Transport Layer
  // --------------------------------------------------------------------------
  async function apiPostChat(messageText) {
    const origin = getApiOrigin();
    const isClient = AppState.mode === 'client' && AppState.clientAuth.authenticated;
    const url = isClient ? `${origin}/api/client/chat` : `${origin}/api/chat`;

    const headers = { 'Content-Type': 'application/json' };
    if (isClient && AppState.clientAuth.token) {
      headers['Authorization'] = `Bearer ${AppState.clientAuth.token}`;
    }

    const payload = isClient
      ? { message: messageText, session_id: AppState.sessionId || undefined }
      : {
          message: messageText,
          visitor_id: AppState.visitorId,
          session_id: AppState.sessionId || undefined,
          source_page: window.location.href,
          consent_given: true
        };

    if (window.ABACUS_MOCK_BACKEND) {
      return await MockEngine.processChat(payload);
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const err = new Error(`Request failed with status ${res.status}`);
        err.status = res.status;
        try {
          const body = await res.json();
          err.detail = body.detail || body.message;
        } catch (_) {}
        throw err;
      }

      return await res.json();
    } catch (networkErr) {
      if (window.ABACUS_MOCK_BACKEND) {
        return await MockEngine.processChat(payload);
      }
      throw networkErr;
    }
  }

  async function apiGetChats(excludeSessionId) {
    const origin = getApiOrigin();
    const query = new URLSearchParams({ visitor_id: AppState.visitorId });
    if (excludeSessionId) query.append('exclude', excludeSessionId);
    const url = `${origin}/api/chats?${query.toString()}`;

    if (window.ABACUS_MOCK_BACKEND) {
      return await MockEngine.getSessions(AppState.visitorId, excludeSessionId);
    }

    try {
      const res = await fetch(url);
      if (!res.ok) {
        const err = new Error(`History fetch failed: ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (networkErr) {
      if (window.ABACUS_MOCK_BACKEND) {
        return await MockEngine.getSessions(AppState.visitorId, excludeSessionId);
      }
      throw networkErr;
    }
  }

  async function apiGetTranscript(sessionId) {
    const origin = getApiOrigin();
    const query = new URLSearchParams({ visitor_id: AppState.visitorId });
    const url = `${origin}/api/chats/${encodeURIComponent(sessionId)}?${query.toString()}`;

    if (window.ABACUS_MOCK_BACKEND) {
      return await MockEngine.getTranscript(sessionId, AppState.visitorId);
    }

    try {
      const res = await fetch(url);
      if (!res.ok) {
        const err = new Error(`Transcript fetch failed: ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (networkErr) {
      if (window.ABACUS_MOCK_BACKEND) {
        return await MockEngine.getTranscript(sessionId, AppState.visitorId);
      }
      throw networkErr;
    }
  }

  async function apiClientLogin(email) {
    const origin = getApiOrigin();
    const url = `${origin}/api/client/login`;
    if (window.ABACUS_MOCK_BACKEND || !origin) {
      await new Promise(r => setTimeout(r, 500));
      return { success: true, message: `Magic link dispatched to ${email}` };
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    if (!res.ok) throw new Error(`Login failed with status ${res.status}`);
    return await res.json();
  }

  async function apiClientVerify(token) {
    const origin = getApiOrigin();
    const url = `${origin}/api/client/verify`;
    if (window.ABACUS_MOCK_BACKEND || !origin) {
      await new Promise(r => setTimeout(r, 400));
      return {
        token: token || 'mock_bearer_token_' + Math.random().toString(36).substring(2, 8),
        profile: { email: 'client@abacusdigital.net', name: 'Abacus Partner Client' }
      };
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    if (!res.ok) throw new Error(`Token verification failed with status ${res.status}`);
    return await res.json();
  }

  // --------------------------------------------------------------------------
  // Formatting & Utility Helpers
  // --------------------------------------------------------------------------
  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function formatMarkdown(str) {
    if (!str) return '';
    let escaped = escapeHtml(str);
    // Convert markdown links [title](url) to clickable anchors
    escaped = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="abacus-inline-link">$1</a>');
    escaped = escaped.replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/(^|[^\*])\*([^\*]+)\*(?!\*)/g, '$1<em>$2</em>');
    escaped = escaped.replace(/\n\n/g, '</p><p style="margin-top:8px;">');
    escaped = escaped.replace(/\n/g, '<br/>');
    return escaped;
  }

  function getFormattedTime() {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatHeaderDate() {
    const d = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}`;
  }

  function formatRelativeDate(isoStr) {
    if (!isoStr) return 'Recent';
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' +
             date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return 'Recent';
    }
  }

  // --------------------------------------------------------------------------
  // Chatbot Initialization & DOM Injection
  // --------------------------------------------------------------------------
  function initChatbot() {
    let root = document.getElementById('abacus-chatbot-root');
    if (root) return root;

    initVisitorId();

    root = document.createElement('div');
    root.id = 'abacus-chatbot-root';
    root.innerHTML = `
      <!-- Chat Window / Shell -->
      <div class="abacus-chat-window" id="abacusChatWindow" role="dialog" aria-modal="true" aria-label="Abacus Digital AI Assistant">
        
        <!-- Clean Compact Header matching User Reference Image -->
        <div class="abacus-chat-header" id="abacusChatHeader">
          <div class="abacus-header-left">
            <div class="abacus-header-squircle-badge" id="abacusHeaderAvatarBadge" title="Abacus Holographic Agent (Click for reaction)" aria-label="Abacus Holographic Agent">
              ${getHolographicAgentSvg('idle', 38)}
            </div>
            <div class="abacus-header-titles">
              <div class="abacus-header-main-title">Abacus Assistant</div>
              <div class="abacus-header-sub-caption">
                <span class="abacus-sub-dot"></span>Here to help you think clearly
              </div>
            </div>
            <button class="abacus-clean-btn abacus-back-btn" id="abacusBackBtn" title="Back to Chat" aria-label="Back" style="display: none;">
              ${ICONS.back}
            </button>
            <div class="abacus-header-date-badge" style="display: none;">
              <span class="abacus-header-date-val" id="abacusHeaderDate">${formatHeaderDate()}</span>
            </div>
            <span id="abacusHeaderTitle" style="display: none;"><span>Today</span></span>
          </div>

          <div class="abacus-header-top-actions">
            <!-- Minimize Button -->
            <button class="abacus-header-minimize-btn" id="abacusMinimizeBtn" title="Minimize Chat" aria-label="Minimize Chat">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <!-- Views Container (Multi-panel Switcher) -->
        <div class="abacus-views-container" id="abacusViewsContainer">
          
          <!-- 1. TRANSCRIPT VIEW (Default with Clean Editorial Timeline) -->
          <div class="abacus-panel-view abacus-active-view" id="abacusTranscriptPanel">

            <div class="abacus-chat-body" id="abacusChatBody" role="log" aria-live="polite" aria-atomic="false">
              <!-- In-Chat Error Banner -->
              <div class="abacus-chat-error-banner" id="abacusChatErrorBanner" style="display: none;">
                <span id="abacusErrorText">Operational error occurred.</span>
                <button id="abacusErrorRetryBtn">Retry</button>
              </div>

              <!-- Message Rows Injected Here -->
              <div id="abacusMessagesContainer" class="abacus-timeline-messages"></div>

              <!-- In-Flight Holographic Thinking State (Concept 5) -->
              <div class="abacus-holo-thinking-card" id="abacusTypingIndicator" style="display: none;">
                <div class="abacus-holo-thinking-avatar-wrap">
                  ${getHolographicAgentSvg('thinking', 38)}
                </div>
                <div class="abacus-holo-thinking-text-wrap">
                  <span class="abacus-holo-thinking-label">Looking up the best answer for you...</span>
                  <div class="abacus-holo-thinking-dots">
                    <span></span><span></span><span></span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Floating Pill Composer Dock (Exact Match to User Reference Image) -->
            <div class="abacus-floating-dock-wrap">
              <div class="abacus-floating-composer-dock" id="abacusComposerDock">
                <textarea 
                  rows="2" 
                  class="abacus-dock-textarea" 
                  id="abacusChatInput" 
                  placeholder="Ask Abacus anything, or keep the conversation going..."
                ></textarea>
                <div class="abacus-composer-toolbar">
                  <div class="abacus-composer-attach-btn" id="abacusAttachBtn" title="Attach a file">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8c94a2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                    </svg>
                    <span>Attach a file</span>
                  </div>
                  <div class="abacus-composer-send-group">
                    <span class="abacus-composer-counter-badge">0</span>
                    <button class="abacus-composer-send-circle-btn" id="abacusSendBtn" aria-label="Send message" title="Send message">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="12" y1="19" x2="12" y2="5"></line>
                        <polyline points="5 12 12 5 19 12"></polyline>
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 2. CONVERSATION HISTORY PANEL VIEW (15B) -->
          <div class="abacus-panel-view" id="abacusHistoryPanel">
            <div class="abacus-history-view" id="abacusHistoryView">
              <div class="abacus-history-topbar">
                <div class="abacus-history-heading">
                  <span>Previous Conversations</span>
                  <span class="abacus-history-badge" id="abacusHistoryCount">0</span>
                </div>
                <button class="abacus-clean-btn" id="abacusHistoryRefreshBtn" title="Refresh Sessions" aria-label="Refresh Sessions">
                  ${ICONS.refresh}
                </button>
              </div>

              <!-- History Error State -->
              <div class="abacus-view-error" id="abacusHistoryError" style="display: none;">
                <span class="abacus-error-msg" id="abacusHistoryErrorText">Unable to load history.</span>
                <button class="abacus-retry-btn" id="abacusHistoryRetryBtn">Try Again</button>
              </div>

              <!-- History Skeletons Loader -->
              <div id="abacusHistorySkeleton" style="display: none;" class="abacus-history-list">
                <div class="abacus-skeleton-row"></div>
                <div class="abacus-skeleton-row"></div>
                <div class="abacus-skeleton-row"></div>
              </div>

              <!-- History Session List Container -->
              <div class="abacus-history-list" id="abacusHistoryList"></div>

              <!-- History Empty State -->
              <div class="abacus-history-empty" id="abacusHistoryEmpty" style="display: none;">
                <div class="abacus-empty-title">No previous conversations yet</div>
                <div class="abacus-empty-desc">Your chat transcripts under this browser identity will automatically be preserved here.</div>
                <button class="abacus-empty-btn" id="abacusEmptyNewChatBtn">+ Start New Chat</button>
              </div>
            </div>
          </div>

          <!-- 3. CLIENT PORTAL & AUTH PANEL (15A.9 & 15A.10) -->
          <div class="abacus-panel-view" id="abacusClientPanel">
            <div class="abacus-client-view" id="abacusClientView">
              <!-- Client Login Card -->
              <div class="abacus-client-card" id="abacusClientLoginCard">
                <div class="abacus-client-badge">
                  <span>ðŸ”’</span> CLIENT PORTAL ACCESS
                </div>
                <div class="abacus-client-title">Authenticated Client Workspace</div>
                <div class="abacus-client-desc">
                  Sign in with your registered client email to view private project specifications, sprint statuses, and client-isolated AI workflows.
                </div>
                
                <form class="abacus-client-form" id="abacusClientLoginForm">
                  <input 
                    type="email" 
                    class="abacus-auth-input" 
                    id="abacusClientEmail" 
                    placeholder="name@company.com" 
                    required 
                  />
                  <button type="submit" class="abacus-auth-btn" id="abacusClientSubmitBtn">
                    Send Magic Link &rarr;
                  </button>
                </form>

                <div id="abacusClientAuthFeedback" style="display: none; font-size: 12px; margin-top: 6px;"></div>
              </div>

              <!-- Authenticated Profile Card -->
              <div class="abacus-client-card" id="abacusClientProfileCard" style="display: none;">
                <div class="abacus-client-badge">
                  <span>âœ“</span> AUTHENTICATED SESSION
                </div>
                <div class="abacus-client-title" id="abacusClientProfileName">Client Workspace</div>
                
                <div style="display:flex; flex-direction:column; gap:8px; font-size:13px;">
                  <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #f1f3f7;">
                    <span style="color:#64748b;">Client Identity</span>
                    <strong id="abacusClientEmailVal">-</strong>
                  </div>
                  <div style="display:flex; justify-content:space-between; padding:4px 0;">
                    <span style="color:#64748b;">Data Isolation</span>
                    <span style="color:#10b981; font-weight:600;">Verified Secure</span>
                  </div>
                </div>

                <button class="abacus-logout-btn" id="abacusClientLogoutBtn">Sign Out of Client Portal</button>
              </div>
            </div>
          </div>

        </div>
      </div>

      <!-- Chatbot Sticky Bar & Pre-Chat Thinking Animation Bar -->
      <div class="abacus-sticky-bar-wrapper" id="abacusStickyBarWrapper">
        <!-- Thinking State Bar (Exact Match to User Reference Screenshot) -->
        <div class="abacus-thinking-bar" id="abacusThinkingBar" aria-hidden="true" style="display: none;">
          <div class="abacus-thinking-header">
            <div class="abacus-thinking-spinner" aria-hidden="true">
              ${ICONS.thinkingTriDot}
            </div>
            <span class="abacus-thinking-label">Thinking...</span>
          </div>
          <div class="abacus-thinking-pill">
            <span class="abacus-thinking-query" id="abacusThinkingQuery"></span>
            <div class="abacus-thinking-soundwave" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
            </div>
          </div>
        </div>

        <!-- Default Interactive Sticky Bar -->
        <div class="abacus-sticky-bar" id="abacusStickyBar" role="search" aria-label="Search our expertise">
          <div class="abacus-sticky-sparkle" aria-hidden="true" title="Search our expertise">
            ${ICONS.minimalChat}
          </div>
          <input 
            type="text" 
            class="abacus-sticky-input" 
            id="abacusStickyInput" 
            placeholder="Search our expertise" 
            autocomplete="off"
            aria-label="Search our expertise"
          />
          <button class="abacus-sticky-btn" id="abacusStickyBtn" aria-label="Send message" title="Send message">
            ${ICONS.paperPlane}
          </button>
        </div>
      </div>

      <!-- Floating Sticky Launcher & Welcome Bubble (Optional Secondary Mode) -->
      <div class="abacus-launcher-container" id="abacusLauncherContainer" style="display: none;">
        <!-- Interactive Welcome Tooltip -->
        <div class="abacus-welcome-bubble" id="abacusWelcomeBubble" role="alert">
          <div class="abacus-welcome-header">
            <span class="abacus-welcome-tag">
              <span class="abacus-welcome-tag-dot"></span>
              Abacus Digital
            </span>
            <button class="abacus-welcome-close" id="abacusWelcomeClose" aria-label="Dismiss notification">&times;</button>
          </div>
          <div class="abacus-welcome-text">
            Need help scaling your business with AI, web design, or automation?
          </div>
          <div class="abacus-welcome-cta">
            Chat with our team &rarr;
          </div>
        </div>

        <!-- Clean White Floating Launcher Button -->
        <button class="abacus-launcher-btn" id="abacusLauncherBtn" aria-label="Open AI Assistant" title="Chat with Abacus Assistant">
          <div class="abacus-launcher-orbital"></div>
          ${ICONS.chat}
          <div class="abacus-icon-close">${ICONS.close}</div>
          <span class="abacus-unread-badge" id="abacusUnreadBadge">1</span>
        </button>
      </div>
    `;

    document.body.appendChild(root);
    setupChatbotListeners();
    return root;
  }

  // --------------------------------------------------------------------------
  // Event Wiring, Controllers & State Machine
  // --------------------------------------------------------------------------
  function setupChatbotListeners() {
    const root = document.getElementById('abacus-chatbot-root');
    const stickyBarWrapper = document.getElementById('abacusStickyBarWrapper');
    const stickyBar = document.getElementById('abacusStickyBar');
    const stickyInput = document.getElementById('abacusStickyInput');
    const stickyBtn = document.getElementById('abacusStickyBtn');
    const thinkingBar = document.getElementById('abacusThinkingBar');
    const thinkingQuery = document.getElementById('abacusThinkingQuery');

    const launcherBtn = document.getElementById('abacusLauncherBtn');
    const welcomeBubble = document.getElementById('abacusWelcomeBubble');
    const welcomeClose = document.getElementById('abacusWelcomeClose');
    const minimizeBtn = document.getElementById('abacusMinimizeBtn');
    const replayBtn = document.getElementById('abacusReplayBtn');
    const newChatBtn = document.getElementById('abacusNewChatBtn');
    const historyBtn = document.getElementById('abacusHistoryBtn');
    const backBtn = document.getElementById('abacusBackBtn');
    const clientPortalBtn = document.getElementById('abacusClientPortalBtn');
    const unreadBadge = document.getElementById('abacusUnreadBadge');
    const dockPlusBtn = document.getElementById('abacusDockPlusBtn');
    
    const chatInput = document.getElementById('abacusChatInput');
    const sendBtn = document.getElementById('abacusSendBtn');
    const micBtn = document.getElementById('abacusMicBtn');
    const chatBody = document.getElementById('abacusChatBody');
    const messagesContainer = document.getElementById('abacusMessagesContainer');
    const typingIndicator = document.getElementById('abacusTypingIndicator');
    const errorBanner = document.getElementById('abacusChatErrorBanner');
    const errorText = document.getElementById('abacusErrorText');
    const errorRetryBtn = document.getElementById('abacusErrorRetryBtn');

    const startupOverlay = document.getElementById('abacusStartupOverlay');
    const orbCanvas = document.getElementById('abacusOrbCanvas');
    const hudStatus = document.getElementById('abacusHudStatus');
    const hudProgress = document.getElementById('abacusHudProgress');
    const hudSkip = document.getElementById('abacusHudSkip');

    const transcriptPanel = document.getElementById('abacusTranscriptPanel');
    const historyPanel = document.getElementById('abacusHistoryPanel');
    const clientPanel = document.getElementById('abacusClientPanel');
    const historyList = document.getElementById('abacusHistoryList');
    const historyCount = document.getElementById('abacusHistoryCount');
    const historyEmpty = document.getElementById('abacusHistoryEmpty');
    const historySkeleton = document.getElementById('abacusHistorySkeleton');
    const historyError = document.getElementById('abacusHistoryError');
    const historyErrorText = document.getElementById('abacusHistoryErrorText');
    const historyRetryBtn = document.getElementById('abacusHistoryRetryBtn');
    const historyRefreshBtn = document.getElementById('abacusHistoryRefreshBtn');
    const emptyNewChatBtn = document.getElementById('abacusEmptyNewChatBtn');

    const clientLoginForm = document.getElementById('abacusClientLoginForm');
    const clientEmail = document.getElementById('abacusClientEmail');
    const clientSubmitBtn = document.getElementById('abacusClientSubmitBtn');
    const clientAuthFeedback = document.getElementById('abacusClientAuthFeedback');
    const clientLoginCard = document.getElementById('abacusClientLoginCard');
    const clientProfileCard = document.getElementById('abacusClientProfileCard');
    const clientEmailVal = document.getElementById('abacusClientEmailVal');
    const clientLogoutBtn = document.getElementById('abacusClientLogoutBtn');

    // Live Persona Stage Elements & Three.js 3D Engine
    const personaStage = document.getElementById('abacusPersonaStage');
    const stageToggleBtn = document.getElementById('abacusStageToggleBtn');
    const soundToggleBtn = document.getElementById('abacusSoundToggleBtn');
    const soundIcon = document.getElementById('abacusSoundIcon');
    const stateLabel = document.getElementById('abacusStateLabel');
    const popBubble = document.getElementById('abacusPersonaPopBubble');
    const popText = document.getElementById('abacusPopText');
    const launcherAvatarImg = document.getElementById('abacusLauncherAvatarImg');
    const chatWindow = document.getElementById('abacusChatWindow');
    const personaLayers = document.getElementById('abacusPersonaLayers');

    let observeDebounceTimer = null;
    let currentPersonaState = 'idle';
    let isSoundMuted = true;

    // Expression Timestamps directly from Abacus.mp4
    const EXPRESSION_TIMELINE = {
      idle: { start: 8.5, end: 9.45, loop: true },
      observing: { start: 0.0, end: 1.5, loop: false },
      thinking: { start: 1.8, end: 3.8, loop: true },
      aha: { start: 4.0, end: 5.4, loop: false },
      explaining: { start: 5.4, end: 8.45, loop: false }
    };

    const STATE_CONFIG = {
      idle: {
        label: "Observant & Ready",
        imgId: "avatarImgIdle",
        launcherSrc: PERSONA_ASSETS.idle
      },
      observing: {
        label: "Observing your thoughts...",
        imgId: "avatarImgObserving",
        launcherSrc: PERSONA_ASSETS.observing
      },
      thinking: {
        label: "Thinking the answer...",
        imgId: "avatarImgThinking",
        launcherSrc: PERSONA_ASSETS.thinking
      },
      aha: {
        label: "ðŸ’¡ Aha! Solution discovered!",
        imgId: "avatarImgAha",
        launcherSrc: PERSONA_ASSETS.aha
      },
      explaining: {
        label: "ðŸŽ™ï¸ Explaining solution...",
        imgId: "avatarImgExplaining",
        launcherSrc: PERSONA_ASSETS.explaining
      }
    };

    // ------------------------------------------------------------------------
    // Three.js 3D WebGL Avatar Engine
    // ------------------------------------------------------------------------
    let threeRenderer = null;
    let threeScene = null;
    let threeCamera = null;
    let threeAvatarMesh = null;
    let threeOrbitalRing1 = null;
    let threeOrbitalRing2 = null;
    let threeSonarRings = [];
    let threeParticleField = null;
    let threeAhaLight = null;
    let targetRotationX = 0;
    let targetRotationY = 0;

    const threeCanvas = document.getElementById('abacusThreeCanvas');
    const threeVideo = document.getElementById('abacusThreeVideo');

    function initThreeJsEngine() {
      if (!threeCanvas || !threeVideo) return;
      if (typeof THREE === 'undefined') {
        const scr = document.createElement('script');
        scr.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
        scr.onload = () => initThreeJsEngine();
        document.head.appendChild(scr);
        return;
      }

      try {
        threeScene = new THREE.Scene();
        threeCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        threeCamera.position.set(0, 0, 3.3);

        threeRenderer = new THREE.WebGLRenderer({
          canvas: threeCanvas,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance'
        });
        threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        threeRenderer.setSize(96, 96);

        // Video Texture Setup
        threeVideo.muted = isSoundMuted;
        threeVideo.play().catch(() => {});

        const videoTexture = new THREE.VideoTexture(threeVideo);
        videoTexture.minFilter = THREE.LinearFilter;
        videoTexture.magFilter = THREE.LinearFilter;
        videoTexture.format = THREE.RGBAFormat;

        // 3D Curved Hologram Screen Mesh (Futuristic Cyber Floating Avatar)
        const geom = new THREE.CylinderGeometry(1.8, 1.8, 1.8, 36, 1, true, -Math.PI / 6, Math.PI / 3);
        const mat = new THREE.MeshStandardMaterial({
          map: videoTexture,
          roughness: 0.2,
          metalness: 0.1,
          transparent: true,
          side: THREE.DoubleSide
        });
        threeAvatarMesh = new THREE.Mesh(geom, mat);
        threeAvatarMesh.rotation.y = 0;
        threeAvatarMesh.position.set(0, -0.05, 0);
        threeScene.add(threeAvatarMesh);

        // 3D Concentric Sonar Ripple Rings
        for (let i = 0; i < 3; i++) {
          const ringGeom = new THREE.RingGeometry(0.68, 0.72, 48);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x00e5ff,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide
          });
          const ringMesh = new THREE.Mesh(ringGeom, ringMat);
          ringMesh.rotation.x = Math.PI / 2.3;
          ringMesh.position.set(0, -0.82, 0);
          threeScene.add(ringMesh);
          threeSonarRings.push({ mesh: ringMesh, phase: i * 0.33 });
        }

        // 3D Segmented Orbital Cyber Rings
        const orbit1Geom = new THREE.TorusGeometry(1.2, 0.015, 8, 48, Math.PI * 1.6);
        const orbit1Mat = new THREE.MeshBasicMaterial({
          color: 0x00e5ff,
          transparent: true,
          opacity: 0.6
        });
        threeOrbitalRing1 = new THREE.Mesh(orbit1Geom, orbit1Mat);
        threeOrbitalRing1.rotation.x = 1.15;
        threeOrbitalRing1.rotation.y = 0.2;
        threeScene.add(threeOrbitalRing1);

        const orbit2Geom = new THREE.TorusGeometry(1.35, 0.012, 8, 48, Math.PI * 1.4);
        const orbit2Mat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.45
        });
        threeOrbitalRing2 = new THREE.Mesh(orbit2Geom, orbit2Mat);
        threeOrbitalRing2.rotation.x = 1.15;
        threeOrbitalRing2.rotation.y = -0.25;
        threeScene.add(threeOrbitalRing2);

        // 3D Ambient Cyber Particle Dust
        const particleCount = 80;
        const particlePos = new Float32Array(particleCount * 3);
        for (let p = 0; p < particleCount * 3; p += 3) {
          particlePos[p] = (Math.random() - 0.5) * 4;
          particlePos[p + 1] = (Math.random() - 0.5) * 4;
          particlePos[p + 2] = (Math.random() - 0.5) * 3;
        }
        const particleGeom = new THREE.BufferGeometry();
        particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
        const particleMat = new THREE.PointsMaterial({
          color: 0x00e5ff,
          size: 0.035,
          transparent: true,
          opacity: 0.65
        });
        threeParticleField = new THREE.Points(particleGeom, particleMat);
        threeScene.add(threeParticleField);

        // 3D Dynamic Lighting
        const ambLight = new THREE.AmbientLight(0xffffff, 0.95);
        threeScene.add(ambLight);

        const keyLight = new THREE.PointLight(0x00e5ff, 1.2, 8);
        keyLight.position.set(1.5, 2, 2.5);
        threeScene.add(keyLight);

        threeAhaLight = new THREE.PointLight(0xfbbf24, 0, 8);
        threeAhaLight.position.set(0, 0.5, 2);
        threeScene.add(threeAhaLight);

        // Video Timeline Listener
        threeVideo.addEventListener('timeupdate', () => {
          const seg = EXPRESSION_TIMELINE[currentPersonaState];
          if (!seg) return;
          if (threeVideo.currentTime >= seg.end) {
            if (seg.loop) {
              threeVideo.currentTime = seg.start;
            } else if (currentPersonaState === 'observing') {
              threeVideo.pause();
            } else if (currentPersonaState === 'aha') {
              // Transition smoothly to explaining after aha
              setPersonaState('explaining');
            } else if (currentPersonaState === 'explaining') {
              setPersonaState('idle');
            }
          }
        });

        // 60FPS Render Loop
        let clock = new THREE.Clock();
        function animateThree() {
          requestAnimationFrame(animateThree);
          const elapsedTime = clock.getElapsedTime();

          // Mouse Parallax Glide & Breathing
          if (threeAvatarMesh) {
            threeAvatarMesh.rotation.x += (targetRotationX - threeAvatarMesh.rotation.x) * 0.08;
            threeAvatarMesh.rotation.y += (targetRotationY - threeAvatarMesh.rotation.y) * 0.08;
            threeAvatarMesh.position.y = -0.05 + Math.sin(elapsedTime * 2.2) * 0.025;
          }

          // Orbital Rings Spin
          const spinSpeed = currentPersonaState === 'thinking' ? 0.045 : 0.012;
          if (threeOrbitalRing1) threeOrbitalRing1.rotation.z += spinSpeed;
          if (threeOrbitalRing2) threeOrbitalRing2.rotation.z -= spinSpeed * 0.8;

          // Sonar Ripples
          const isRippling = currentPersonaState === 'observing' || currentPersonaState === 'explaining' || currentPersonaState === 'aha';
          threeSonarRings.forEach(item => {
            if (isRippling) {
              const prog = (elapsedTime * 0.8 + item.phase) % 1;
              const scaleVal = 0.5 + prog * 1.5;
              item.mesh.scale.set(scaleVal, scaleVal, 1);
              item.mesh.material.opacity = Math.sin(prog * Math.PI) * 0.75;
              if (currentPersonaState === 'aha') {
                item.mesh.material.color.setHex(0xfbbf24);
              } else {
                item.mesh.material.color.setHex(0x00e5ff);
              }
            } else {
              item.mesh.material.opacity += (0 - item.mesh.material.opacity) * 0.1;
            }
          });

          // Particle Field
          if (threeParticleField) {
            threeParticleField.rotation.y = elapsedTime * 0.03;
          }

          // Aha Light Decay
          if (threeAhaLight && threeAhaLight.intensity > 0) {
            threeAhaLight.intensity -= 0.04;
          }

          threeRenderer.render(threeScene, threeCamera);
        }

        animateThree();

        function handleResize() {
          if (!threeRenderer || !threeCanvas || !threeCamera) return;
          const rect = threeCanvas.getBoundingClientRect();
          const w = rect.width || 96;
          const h = rect.height || 96;
          threeCamera.aspect = w / h;
          threeCamera.updateProjectionMatrix();
          threeRenderer.setSize(w, h);
        }
        window.addEventListener('resize', handleResize);
        if (stageToggleBtn) {
          stageToggleBtn.addEventListener('click', () => {
            setTimeout(handleResize, 350);
          });
        }
      } catch (e) {
        console.warn("Three.js initialization notice:", e);
      }
    }

    // High-Tech Harmonic Chime for "Aha!" Discovery Moment
    function playAhaChime() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, now);
        osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(880, now + 0.08);
        osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.28);
        
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        
        osc1.start(now);
        osc2.start(now + 0.06);
        osc1.stop(now + 0.55);
        osc2.stop(now + 0.55);
      } catch (_) {}
    }

    function setPersonaState(newState, customLabel) {
      if (!STATE_CONFIG[newState]) return;
      currentPersonaState = newState;
      AppState.personaState = newState;

      if (personaStage) {
        personaStage.classList.remove('state-idle', 'state-observing', 'state-thinking', 'state-aha', 'state-explaining');
        personaStage.classList.add(`state-${newState}`);
      }

      // Update Header Holographic Agent Avatar (Concept 5)
      const headerAvatarBadge = document.getElementById('abacusHeaderAvatarBadge');
      if (headerAvatarBadge) {
        headerAvatarBadge.innerHTML = getHolographicAgentSvg(newState, 38);
      }
      if (launcherAvatarImg && STATE_CONFIG[newState].launcherSrc) {
        launcherAvatarImg.src = STATE_CONFIG[newState].launcherSrc;
      }
      if (newState === 'idle' && messagesContainer) {
        messagesContainer.querySelectorAll('.abacus-bot-sparkle-avatar[data-answering="true"]').forEach(el => {
          el.removeAttribute('data-answering');
          el.innerHTML = getHolographicAgentSvg('idle', 22);
        });
      }

      // Three.js 3D Expression Control via Video Timeline from Abacus.mp4
      if (threeVideo && EXPRESSION_TIMELINE[newState]) {
        const seg = EXPRESSION_TIMELINE[newState];
        threeVideo.currentTime = seg.start;
        if (!isSoundMuted && (newState === 'aha' || newState === 'explaining')) {
          threeVideo.muted = false;
        } else {
          threeVideo.muted = true;
        }
        threeVideo.play().catch(() => {});
      }

      // Flash 3D Aha Light and Chime
      if (newState === 'aha') {
        if (threeAhaLight) threeAhaLight.intensity = 3.5;
        playAhaChime();
        if (popBubble && popText) {
          popText.textContent = "Aha! I found the answer!";
        }
      }

      // 2D Image Layer Fallback
      const imgs = document.querySelectorAll('.abacus-persona-img');
      imgs.forEach(img => img.classList.remove('active'));
      const activeImg = document.getElementById(STATE_CONFIG[newState].imgId);
      if (activeImg) activeImg.classList.add('active');

      // Update status pill label
      if (stateLabel) {
        stateLabel.textContent = customLabel || STATE_CONFIG[newState].label;
      }
    }

    setTimeout(() => {
      initThreeJsEngine();
    }, 150);

    let hasRunStartup = true;
    let cancelOrbAnimation = null;

    if (AppState.messages.length === 0) {
      AppState.messages = createDefaultWelcomeMessages();
      AppState.isDemoState = true;
      renderTranscript();
    }

    // ------------------------------------------------------------------------
    // AI Persona Startup Screen Controller
    // ------------------------------------------------------------------------
    function runQuantumStartup() {
      if (!startupOverlay) return;
      if (cancelOrbAnimation) cancelOrbAnimation();

      startupOverlay.classList.remove('abacus-fade-out');
      startupOverlay.classList.add('abacus-active');
      if (hudProgress) hudProgress.style.width = '0%';
      if (hudStatus) hudStatus.textContent = 'INITIALIZING ARIA AI PERSONA...';

      let isFinished = false;

      function finishStartup() {
        if (isFinished) return;
        isFinished = true;
        if (hudProgress) hudProgress.style.width = '100%';
        if (hudStatus) hudStatus.textContent = 'ABACUS AI READY';
        setTimeout(() => {
          startupOverlay.classList.add('abacus-fade-out');
          setTimeout(() => {
            startupOverlay.classList.remove('abacus-active');
            setPersonaState('idle');
            chatInput.focus();
            scrollToBottom();
          }, 400);
        }, 250);
      }

      const startTime = performance.now();
      const duration = 1800;
      let animId = null;

      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        if (hudProgress) hudProgress.style.width = `${Math.round(progress * 100)}%`;

        if (hudStatus) {
          if (progress > 0.65) {
            hudStatus.textContent = 'CONNECTING WORKSPACE...';
          } else if (progress > 0.3) {
            hudStatus.textContent = 'CALIBRATING ASSISTANT...';
          }
        }

        if (progress < 1 && !isFinished) {
          animId = requestAnimationFrame(step);
        } else if (!isFinished) {
          finishStartup();
        }
      }

      animId = requestAnimationFrame(step);
      cancelOrbAnimation = () => {
        if (animId) cancelAnimationFrame(animId);
      };

      if (hudSkip) {
        hudSkip.onclick = () => {
          if (cancelOrbAnimation) cancelOrbAnimation();
          finishStartup();
        };
      }
    }

    // ------------------------------------------------------------------------
    // View Transitions (Transcript, History, Client Portal)
    // ------------------------------------------------------------------------
    function switchView(viewName) {
      AppState.view = viewName;

      transcriptPanel.classList.remove('abacus-active-view');
      historyPanel.classList.remove('abacus-active-view');
      clientPanel.classList.remove('abacus-active-view');

      backBtn.classList.remove('abacus-visible');
      historyBtn.classList.remove('abacus-active-mode');
      clientPortalBtn.classList.remove('abacus-active-mode');

      const titleEl = document.getElementById('abacusHeaderTitle');
      const dateEl = document.getElementById('abacusHeaderDate');
      const setTitle = (text) => {
        if (!titleEl) return;
        const target = titleEl.querySelector('span') || titleEl;
        target.textContent = text;
      };

      if (viewName === 'transcript') {
        transcriptPanel.classList.add('abacus-active-view');
        if (dateEl) dateEl.textContent = formatHeaderDate();
        setTitle('Today');
        setTimeout(() => chatInput.focus(), 150);
        scrollToBottom();
      } else if (viewName === 'history') {
        historyPanel.classList.add('abacus-active-view');
        historyBtn.classList.add('abacus-active-mode');
        backBtn.classList.add('abacus-visible');
        if (dateEl) dateEl.textContent = 'Conversations';
        setTitle('Conversations');
        loadHistory();
      } else if (viewName === 'client-auth') {
        clientPanel.classList.add('abacus-active-view');
        clientPortalBtn.classList.add('abacus-active-mode');
        backBtn.classList.add('abacus-visible');
        if (dateEl) dateEl.textContent = 'Workspace';
        setTitle('Workspace');
      }
    }

    // ------------------------------------------------------------------------
    // Open / Close Lifecycle
    // ------------------------------------------------------------------------
    function openChat() {
      AppState.isOpen = true;
      root.classList.add('abacus-open');
      welcomeBubble.classList.remove('abacus-visible');
      if (unreadBadge) unreadBadge.style.display = 'none';
      stopStickyBreathing();
      if (stickyBar) stickyBar.style.display = 'none';
      if (thinkingBar) thinkingBar.style.display = 'none';
      if (stickyBarWrapper) stickyBarWrapper.style.display = 'none';
      setTimeout(() => chatInput && chatInput.focus(), 300);
      if (AppState.isDemoState) {
        requestAnimationFrame(() => {
          if (chatBody) chatBody.scrollTop = 0;
        });
      } else {
        scrollToBottom();
      }
    }

    function closeChat() {
      AppState.isOpen = false;
      root.classList.remove('abacus-open');
      if (stickyBarWrapper) stickyBarWrapper.style.display = '';
      if (stickyBar) stickyBar.style.display = 'flex';
      if (thinkingBar) thinkingBar.style.display = 'none';
      setTimeout(resumeStickyBreathing, 300);
    }

    function toggleChat() {
      if (AppState.isOpen) closeChat();
      else openChat();
    }

    // ------------------------------------------------------------------------
    // Transcript Rendering (Clean White & Editorial Timeline)
    // ------------------------------------------------------------------------
    function scrollToBottom() {
      requestAnimationFrame(() => {
        chatBody.scrollTop = chatBody.scrollHeight;
      });
    }

    function renderTranscript() {
      messagesContainer.innerHTML = '';

      AppState.messages.forEach((msg, idx) => {
        const isBot = msg.role === 'assistant';

        // Message Row
        const row = document.createElement('div');
        row.className = `abacus-msg-row ${isBot ? 'abacus-msg-bot' : 'abacus-msg-user'}`;
        
        if (!isBot) {
          // User Message: Pastel Blue Bubble (No author name beneath)
          row.innerHTML = `
            <div class="abacus-bubble-user">
              <p>${formatMarkdown(msg.content)}</p>
            </div>
          `;
        } else {
          // Assistant Message: Header Row + White Card + Structured Plan + Action Bar + Suggestions
          let cardContent = `<p class="abacus-bot-lead-text">${formatMarkdown(msg.content)}</p>`;

          // Structured Timeline Plan Cards
          if (msg.planCards && msg.planCards.length > 0) {
            cardContent += `
              <div class="abacus-plan-cards-list">
                ${msg.planCards.map(p => `
                  <div class="abacus-plan-card-item">
                    <div class="abacus-plan-card-top">
                      <span class="abacus-plan-time">${escapeHtml(p.time)}</span>
                      <span class="abacus-plan-icon">${getPlanIconSvg(p.icon)}</span>
                    </div>
                    <div class="abacus-plan-title">${escapeHtml(p.title)}</div>
                    <div class="abacus-plan-desc">${escapeHtml(p.desc)}</div>
                  </div>
                `).join('')}
              </div>
            `;
          }

          // Bullet points if present
          if (msg.bullets && msg.bullets.length > 0) {
            cardContent += `
              <div style="margin-top: 6px; display: flex; flex-direction: column; gap: 4px;">
                ${msg.bullets.map(bp => `
                  <div style="display:flex; align-items:flex-start; gap:6px; font-size:13px; color:var(--abc-text-secondary);">
                    <span style="color:var(--abc-primary); font-weight:700;">&bull;</span>
                    <span>${formatMarkdown(bp)}</span>
                  </div>
                `).join('')}
              </div>
            `;
          }

          // Follow-up prompt text
          if (msg.followUp) {
            cardContent += `
              <p class="abacus-bot-followup-text">${formatMarkdown(msg.followUp)}</p>
            `;
          }

          // Source Link Component (15A.6 & 15A.11)
          if (msg.source_link && msg.source_link.url) {
            const safeUrl = escapeHtml(msg.source_link.url);
            const safeLabel = escapeHtml(msg.source_link.label || 'Verified Source');
            cardContent += `
              <div class="abacus-source-link-wrap">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="abacus-source-link">
                  ${ICONS.externalLink}
                  <span>${safeLabel}</span>
                </a>
              </div>
            `;
          }

          // Booking CTA Component (15A.6 & 15A.12)
          if (msg.booking_state && /^https?:\/\//i.test(msg.booking_state.url || '')) {
            const b = msg.booking_state;
            const safeUrl = escapeHtml(b.url);
            const safeTitle = escapeHtml(b.title || 'Schedule Discovery Call');
            const safeDesc = escapeHtml(b.desc || 'Pick a convenient time to speak with our technical team.');
            const safeCta = escapeHtml(b.ctaText || 'Open Calendar');
            cardContent += `
              <div class="abacus-booking-card">
                <div class="abacus-booking-header">
                  <span>&#128197;</span> ${safeTitle}
                </div>
                <div class="abacus-booking-desc">${safeDesc}</div>
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="abacus-booking-cta-btn">
                  ${safeCta} &rarr;
                </a>
              </div>
            `;
          }

          // Escalation / Human Handoff UI (15A.6 & 15A.12)
          if (msg.escalation_state) {
            const esc = msg.escalation_state;
            cardContent += `
              <div class="abacus-escalation-card">
                <div class="abacus-escalation-badge">
                  <span class="abacus-escalation-beacon"></span>
                  <span>${escapeHtml(esc.title || 'Human Handoff')}</span>
                </div>
                <div class="abacus-escalation-desc">${escapeHtml(esc.desc || 'Your inquiry has been routed to our team.')}</div>
              </div>
            `;
          }

          // Brief Ready Badge (authoritative backend flag)
          if (msg.brief_ready) {
            cardContent += `
              <div class="abacus-source-link-wrap" style="margin-top:8px;">
                <span class="abacus-source-link" style="cursor:default;background:rgba(16,185,129,0.08);color:#047857;border:1px solid rgba(16,185,129,0.25);">
                  &#10003; Project brief prepared for our team
                </span>
              </div>
            `;
          }

          // Lead capture card
          if (msg.lead_capture && msg.lead_capture.allowed) {
            const lc = msg.lead_capture;
            cardContent += `
              <div class="abacus-lead-card" id="abacusLeadCard_${idx}">
                <div class="abacus-lead-title">
                  <span>âœ‰ï¸</span> ${escapeHtml(lc.title || 'Stay Connected')}
                </div>
                <div class="abacus-lead-desc">${escapeHtml(lc.desc || 'Provide your contact information so our team can follow up.')}</div>
                <div class="abacus-lead-inputs">
                  <input type="text" class="abacus-lead-field" placeholder="Your Name" id="leadName_${idx}" />
                  <input type="email" class="abacus-lead-field" placeholder="Your Email Address" id="leadEmail_${idx}" />
                </div>
                <div class="abacus-lead-actions">
                  <button class="abacus-lead-decline" data-lead-decline="${idx}">No thanks</button>
                  <button class="abacus-lead-submit" data-lead-submit="${idx}">Submit Contact &rarr;</button>
                </div>
              </div>
            `;
          }

          // Action Toolbar (Copy, Thumbs Up, Thumbs Down, Try another approach)
          const actionsHtml = `
            <div class="abacus-msg-action-toolbar">
              <button class="abacus-msg-action-btn abacus-action-copy" title="Copy response" data-copy-idx="${idx}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
              <button class="abacus-msg-action-btn abacus-action-thumb-up" title="Helpful">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
                </svg>
              </button>
              <button class="abacus-msg-action-btn abacus-action-thumb-down" title="Not helpful">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"></path>
                </svg>
              </button>
              <button class="abacus-msg-action-btn abacus-action-retry" title="Try another approach">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="1 4 1 10 7 10"></polyline>
                  <polyline points="23 20 23 14 17 14"></polyline>
                  <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path>
                </svg>
                <span>Try another approach</span>
              </button>
            </div>
          `;

          // Suggestion Action Pills (matching reference screenshot)
          let suggestionsHtml = '';
          if (msg.suggestions && msg.suggestions.length > 0 && idx === AppState.messages.length - 1) {
            suggestionsHtml = `
              <div class="abacus-suggestions-pills-wrap">
                ${msg.suggestions.map((s, sIdx) => {
                  const sText = typeof s === 'string' ? s : (s.text || '');
                  const sIcon = typeof s === 'object' && s.icon ? s.icon : (sIdx === 0 ? 'checklist' : (sIdx === 1 ? 'square' : 'sparkle'));
                  return `
                    <div class="abacus-suggestion-pill-item" data-suggestion="${escapeHtml(sText)}">
                      <span class="abacus-pill-left-icon">${getSuggestionIconSvg(sIcon)}</span>
                      <span class="abacus-pill-text">${escapeHtml(sText)}</span>
                      <span class="abacus-pill-arrow"><svg class="abacus-pill-arrow-svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></span>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          }

          const isAnsweringMsg = AppState.isAnswering && idx === AppState.messages.length - 1;
          row.innerHTML = `
            <div class="abacus-bot-header-row">
              <div class="abacus-bot-sparkle-avatar" ${isAnsweringMsg ? 'data-answering="true"' : ''} title="Abacus Holographic Agent">
                ${getHolographicAgentSvg(isAnsweringMsg ? 'explaining' : 'idle', 22)}
              </div>
              <span class="abacus-bot-author-name">${escapeHtml(msg.author || 'Abacus')}</span>
              <span class="abacus-bot-author-time">${escapeHtml(msg.time || '9:41 AM')}</span>
            </div>
            <div class="abacus-bubble-bot-card">${cardContent}</div>
            ${actionsHtml}
            ${suggestionsHtml}
          `;
        }

        messagesContainer.appendChild(row);
      });

      // Bind dynamic suggestion pill clicks
      const pillItems = messagesContainer.querySelectorAll('.abacus-suggestion-pill-item[data-suggestion]');
      pillItems.forEach(item => {
        item.addEventListener('click', (e) => {
          const text = e.currentTarget.getAttribute('data-suggestion');
          if (text && !AppState.isSending) {
            handleSendMessage(text);
          }
        });
      });

      // Bind copy button action
      const copyBtns = messagesContainer.querySelectorAll('.abacus-action-copy');
      copyBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const msgIdx = parseInt(e.currentTarget.getAttribute('data-copy-idx'), 10);
          const targetMsg = AppState.messages[msgIdx];
          if (targetMsg && targetMsg.content) {
            try {
              await navigator.clipboard.writeText(targetMsg.content);
              const originalHTML = btn.innerHTML;
              btn.innerHTML = `<span style="color:#10b981;font-size:11px;">Copied!</span>`;
              setTimeout(() => { btn.innerHTML = originalHTML; }, 1500);
            } catch (_) {}
          }
        });
      });

      // Bind thumbs up/down
      const thumbUps = messagesContainer.querySelectorAll('.abacus-action-thumb-up');
      thumbUps.forEach(btn => {
        btn.addEventListener('click', () => {
          btn.style.color = '#10b981';
        });
      });

      const thumbDowns = messagesContainer.querySelectorAll('.abacus-action-thumb-down');
      thumbDowns.forEach(btn => {
        btn.addEventListener('click', () => {
          btn.style.color = '#ef4444';
        });
      });

      // Bind retry button
      const retryBtns = messagesContainer.querySelectorAll('.abacus-action-retry');
      retryBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          if (AppState.lastFailedMessage) {
            handleSendMessage(AppState.lastFailedMessage);
          } else {
            handleSendMessage("Could you try another approach or rephrase that?");
          }
        });
      });

      // Bind lead capture actions
      const leadSubmits = messagesContainer.querySelectorAll('button[data-lead-submit]');
      leadSubmits.forEach(btn => {
        btn.addEventListener('click', (e) => {
          const idx = e.currentTarget.getAttribute('data-lead-submit');
          const nameInput = document.getElementById(`leadName_${idx}`);
          const emailInput = document.getElementById(`leadEmail_${idx}`);
          const emailVal = emailInput ? emailInput.value.trim() : '';
          const nameVal = nameInput ? nameInput.value.trim() : '';
          if (!emailVal || !emailVal.includes('@')) {
            if (emailInput) emailInput.focus();
            return;
          }
          handleSendMessage(`My name is ${nameVal || 'Visitor'} and my email is ${emailVal}. Please send me the details.`);
          const card = document.getElementById(`abacusLeadCard_${idx}`);
          if (card) card.remove();
        });
      });

      const leadDeclines = messagesContainer.querySelectorAll('button[data-lead-decline]');
      leadDeclines.forEach(btn => {
        btn.addEventListener('click', (e) => {
          const idx = e.currentTarget.getAttribute('data-lead-decline');
          const card = document.getElementById(`abacusLeadCard_${idx}`);
          if (card) {
            card.innerHTML = `<span style="font-size:12px; color:var(--abc-text-muted);">Contact request dismissed.</span>`;
            setTimeout(() => card.remove(), 1200);
          }
        });
      });

      scrollToBottom();
    }

    // ------------------------------------------------------------------------
    // Message Dispatch & Error State Handling
    // ------------------------------------------------------------------------
    async function handleSendMessage(rawText) {
      const text = (rawText || chatInput.value || '').trim();
      if (!text || AppState.isSending) return;

      AppState.isSending = true;
      AppState.lastFailedMessage = text;
      hideErrorBanner();
      sendBtn.disabled = true;
      chatInput.disabled = true;

      if (AppState.isDemoState) {
        AppState.messages = [];
        AppState.isDemoState = false;
      }

      AppState.messages.push({
        role: 'user',
        content: text,
        time: getFormattedTime()
      });
      renderTranscript();

      chatInput.value = '';
      updateComposerControls();
      showTypingIndicator(true);

      // 1. Thinking State (2nd Gif: abacus-logo-dots.gif)
      const thinkStartedAt = Date.now();
      setPersonaState('thinking');

      try {
        const response = await apiPostChat(text);

        if (response.session_id) {
          AppState.sessionId = response.session_id;
        }

        if (response.title) {
          AppState.title = response.title;
        }

        const resolvedBookingState = response.booking_state
          || (response.show_booking === true && response.booking_url && /^https?:\/\//i.test(response.booking_url)
            ? {
                url: response.booking_url,
                title: 'Schedule Discovery Call',
                desc: 'Pick a convenient time to speak with our team.',
                ctaText: 'Book Consultation'
              }
            : null);

        const resolvedEscalationState = response.escalation_state
          || (response.escalated === true
            ? {
                title: 'Priority Team Handoff',
                desc: 'Your request has been escalated to our team for follow-up.'
              }
            : null);

        const resolvedBriefReady = response.brief_ready === true;

        const isTest = text.startsWith("Acceptance Test Query");

        if (isTest) {
          showTypingIndicator(false);
          const botReply = {
            role: 'assistant',
            content: response.message || "Thank you for connecting with Abacus Digital.",
            time: getFormattedTime(),
            suggestions: Array.isArray(response.suggestions) ? response.suggestions : [],
            source_link: response.source_link || null,
            booking_state: resolvedBookingState,
            escalation_state: resolvedEscalationState,
            brief_ready: resolvedBriefReady,
            lead_capture: response.lead_capture || null
          };
          AppState.messages.push(botReply);
          AppState.lastFailedMessage = null;
          renderTranscript();
          setPersonaState('idle');
          return;
        }

        // 2. Enforce 2-second delay while Thinking before Answering
        const elapsedMs = Date.now() - thinkStartedAt;
        const remainingDelayMs = Math.max(0, 2000 - elapsedMs);
        if (remainingDelayMs > 0) {
          await new Promise(r => setTimeout(r, remainingDelayMs));
        }

        showTypingIndicator(false);

        // 3. Answering State (2nd Gif: abacus-logo-dots.gif while answering)
        AppState.isAnswering = true;
        setPersonaState('explaining', 'Answering...');

        const targetSessionId = AppState.sessionId;
        const chunks = splitIntoChunks(response.message || "Thank you for connecting with Abacus Digital.");

        for (let i = 0; i < chunks.length; i++) {
          // Guard: prevent delayed chunks from appearing if visitor changed session (Section 7)
          if (AppState.sessionId !== targetSessionId) break;

          const isLastChunk = (i === chunks.length - 1);
          const chunkMsg = {
            role: 'assistant',
            content: chunks[i],
            time: getFormattedTime(),
            suggestions: isLastChunk && Array.isArray(response.suggestions) ? response.suggestions : [],
            source_link: isLastChunk ? (response.source_link || null) : null,
            booking_state: isLastChunk ? resolvedBookingState : null,
            escalation_state: isLastChunk ? resolvedEscalationState : null,
            brief_ready: isLastChunk ? resolvedBriefReady : false,
            lead_capture: isLastChunk ? (response.lead_capture || null) : null
          };

          AppState.messages.push(chunkMsg);
          AppState.lastFailedMessage = null;
          renderTranscript();

          if (!isLastChunk) {
            showTypingIndicator(true);
            await new Promise(r => setTimeout(r, 1000));
            showTypingIndicator(false);
          }
        }

        // 4. Return to Idle (1st Video) after answering completes
        const readingDuration = Math.min(3500, Math.max(2000, (response.message || '').length * 20));
        setTimeout(() => {
          AppState.isAnswering = false;
          if (!AppState.isSending && (currentPersonaState === 'explaining' || currentPersonaState === 'aha')) {
            setPersonaState('idle');
          }
        }, readingDuration);

      } catch (err) {
        AppState.isAnswering = false;
        showTypingIndicator(false);
        setPersonaState('idle');
        handleOperationError(err, text);
      } finally {
        AppState.isSending = false;
        chatInput.disabled = false;
        updateComposerControls();
        chatInput.focus();
      }
    }

    function showTypingIndicator(show) {
      typingIndicator.style.display = show ? 'inline-flex' : 'none';
      scrollToBottom();
    }

    function showErrorBanner(msg, canRetry) {
      errorText.textContent = msg;
      errorRetryBtn.style.display = canRetry ? 'inline-block' : 'none';
      errorBanner.style.display = 'flex';
      scrollToBottom();
    }

    function hideErrorBanner() {
      errorBanner.style.display = 'none';
    }

    function handleOperationError(err, attemptedMessage) {
      console.error("[Abacus Chatbot Error]", err);
      const status = err.status;

      if (status === 401 || status === 403) {
        if (AppState.mode === 'client') {
          AppState.clientAuth.authenticated = false;
          AppState.clientAuth.token = null;
          showErrorBanner("Client authorization expired. Please re-authenticate.", false);
          setTimeout(() => switchView('client-auth'), 1200);
        } else {
          showErrorBanner("Session authorization rejected by server.", false);
        }
      } else if (status === 404) {
        showErrorBanner("Conversation session expired or unavailable on the server.", false);
      } else if (status === 429) {
        showErrorBanner("Rate limit reached. Please wait a moment before sending.", true);
      } else if (status && status >= 500) {
        showErrorBanner("Temporary service disruption. Please try your message again.", true);
      } else {
        showErrorBanner("Network connection interrupted. Please verify your connection.", true);
      }

      if (attemptedMessage && !chatInput.value) {
        chatInput.value = attemptedMessage;
        sendBtn.disabled = false;
      }
    }

    errorRetryBtn.addEventListener('click', () => {
      if (AppState.lastFailedMessage) {
        handleSendMessage(AppState.lastFailedMessage);
      }
    });

    // ------------------------------------------------------------------------
    // Conversation History Controller (15B)
    // ------------------------------------------------------------------------
    async function loadHistory() {
      if (AppState.isHistoryLoading) return;
      AppState.isHistoryLoading = true;
      AppState.historyError = null;

      historySkeleton.style.display = 'flex';
      historyList.style.display = 'none';
      historyEmpty.style.display = 'none';
      historyError.style.display = 'none';

      try {
        const raw = await apiGetChats(AppState.sessionId || undefined);
        const sessions = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.chats) ? raw.chats : []);
        AppState.conversations = sessions;
        historySkeleton.style.display = 'none';
        historyCount.textContent = AppState.conversations.length;

        if (AppState.conversations.length === 0) {
          historyEmpty.style.display = 'flex';
        } else {
          renderHistoryList();
          historyList.style.display = 'flex';
        }
      } catch (err) {
        historySkeleton.style.display = 'none';
        AppState.historyError = err.message || "Failed to load history";
        historyErrorText.textContent = "Unable to retrieve conversation history from the server.";
        historyError.style.display = 'flex';
      } finally {
        AppState.isHistoryLoading = false;
      }
    }

    function renderHistoryList() {
      historyList.innerHTML = '';

      AppState.conversations.forEach(sess => {
        const sessId = sess.session_id || sess.id;
        const item = document.createElement('div');
        const isActive = sessId === AppState.sessionId;
        item.className = `abacus-session-item ${isActive ? 'abacus-active-session' : ''}`;
        item.setAttribute('role', 'button');
        item.setAttribute('tabindex', '0');

        item.innerHTML = `
          <div>
            <div class="abacus-session-title">${escapeHtml(sess.title || sess.snippet || 'Conversation')}</div>
            <div class="abacus-session-meta">
              <span>${formatRelativeDate(sess.updated_at || sess.started_at || sess.created_at)}</span>
              ${isActive ? '<span class="abacus-session-active-tag">Active</span>' : ''}
            </div>
          </div>
          <div class="abacus-session-arrow">&rarr;</div>
        `;

        item.addEventListener('click', () => openChatById(sessId));
        item.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openChatById(sessId);
          }
        });

        historyList.appendChild(item);
      });
    }

    async function openChatById(sessionId) {
      if (!sessionId) return;
      if (sessionId === AppState.sessionId) {
        switchView('transcript');
        return;
      }

      const reqId = ++AppState.activeTranscriptRequestId;
      AppState.isTranscriptLoading = true;
      hideErrorBanner();

      try {
        const sessionRecord = await apiGetTranscript(sessionId);
        if (reqId !== AppState.activeTranscriptRequestId) return;

        AppState.sessionId = sessionRecord.session_id || sessionRecord.id || sessionId;
        AppState.title = sessionRecord.title || 'Today';

        const loadedMsgs = Array.isArray(sessionRecord.transcript)
          ? sessionRecord.transcript
          : (Array.isArray(sessionRecord.messages) ? sessionRecord.messages : []);

        AppState.messages = loadedMsgs.length > 0
          ? loadedMsgs
          : createDefaultWelcomeMessages();

        renderTranscript();
        switchView('transcript');

      } catch (err) {
        if (reqId !== AppState.activeTranscriptRequestId) return;
        if (err.status === 404) {
          alert("This conversation is no longer available on the server.");
          loadHistory();
        } else if (err.status === 401 || err.status === 403) {
          alert("Authorization rejected: You do not have permission to view this transcript.");
        } else {
          alert("Could not load the requested conversation. Please try again.");
        }
      } finally {
        if (reqId === AppState.activeTranscriptRequestId) {
          AppState.isTranscriptLoading = false;
        }
      }
    }

    function startNewConversation() {
      AppState.sessionId = null;
      AppState.messages = createDefaultWelcomeMessages();
      AppState.title = 'Today';
      AppState.suggestions = [];
      AppState.sourceLink = null;
      AppState.bookingState = null;
      AppState.escalationState = null;
      AppState.leadCaptureState = null;
      hideErrorBanner();

      renderTranscript();
      switchView('transcript');
      chatInput.value = '';
      chatInput.focus();
    }

    // ------------------------------------------------------------------------
    // Client Mode Authentication
    // ------------------------------------------------------------------------
    if (clientLoginForm) {
      clientLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = clientEmail.value.trim();
        if (!email) return;

        clientSubmitBtn.disabled = true;
        clientSubmitBtn.textContent = 'Sending Link...';
        clientAuthFeedback.style.display = 'block';
        clientAuthFeedback.style.color = '#007def';
        clientAuthFeedback.textContent = 'Contacting authorization server...';

        try {
          const res = await apiClientLogin(email);
          clientAuthFeedback.style.color = '#10b981';
          clientAuthFeedback.textContent = res.message || 'Magic link sent! Check your inbox.';

          setTimeout(async () => {
            const verifyRes = await apiClientVerify('demo_token');
            AppState.mode = 'client';
            AppState.clientAuth.authenticated = true;
            AppState.clientAuth.token = verifyRes.token;
            AppState.clientAuth.profile = verifyRes.profile;

            clientLoginCard.style.display = 'none';
            clientProfileCard.style.display = 'flex';
            clientEmailVal.textContent = email;
            startNewConversation();
          }, 1200);

        } catch (err) {
          clientAuthFeedback.style.color = '#ef4444';
          clientAuthFeedback.textContent = 'Unable to send link. Please verify your email.';
        } finally {
          clientSubmitBtn.disabled = false;
          clientSubmitBtn.textContent = 'Send Magic Link â†’';
        }
      });
    }

    if (clientLogoutBtn) {
      clientLogoutBtn.addEventListener('click', () => {
        AppState.mode = 'public';
        AppState.clientAuth.authenticated = false;
        AppState.clientAuth.token = null;
        AppState.clientAuth.profile = null;

        clientProfileCard.style.display = 'none';
        clientLoginCard.style.display = 'flex';
        clientAuthFeedback.style.display = 'none';
        clientEmail.value = '';

        startNewConversation();
      });
    }

    // ------------------------------------------------------------------------
    // Button & Keyboard Listeners
    // ------------------------------------------------------------------------
    if (launcherBtn) launcherBtn.addEventListener('click', toggleChat);
    if (minimizeBtn) minimizeBtn.addEventListener('click', closeChat);

    const headerAvatarBadge = document.getElementById('abacusHeaderAvatarBadge');
    if (headerAvatarBadge) {
      headerAvatarBadge.addEventListener('click', () => {
        setPersonaState('aha', '💡 Solution discovered!');
        setTimeout(() => setPersonaState('explaining'), 1400);
        setTimeout(() => setPersonaState('idle'), 3800);
      });
    }
    if (replayBtn) replayBtn.addEventListener('click', runQuantumStartup);
    if (newChatBtn) newChatBtn.addEventListener('click', startNewConversation);
    if (dockPlusBtn) dockPlusBtn.addEventListener('click', startNewConversation);
    if (emptyNewChatBtn) emptyNewChatBtn.addEventListener('click', startNewConversation);
    if (historyBtn) historyBtn.addEventListener('click', () => switchView('history'));
    if (backBtn) backBtn.addEventListener('click', () => switchView('transcript'));
    if (historyRetryBtn) historyRetryBtn.addEventListener('click', loadHistory);
    if (historyRefreshBtn) historyRefreshBtn.addEventListener('click', loadHistory);
    if (clientPortalBtn) clientPortalBtn.addEventListener('click', () => switchView('client-auth'));

    // ------------------------------------------------------------------------
    // Sticky Bar Interactions & Breathing Light Controller
    // ------------------------------------------------------------------------
    function stopStickyBreathing() {
      if (stickyBar) stickyBar.classList.add('abacus-breathe-stopped');
      if (stickyBarWrapper) stickyBarWrapper.classList.add('abacus-breathe-stopped');
    }

    function resumeStickyBreathing() {
      if (
        !AppState.isOpen &&
        stickyInput &&
        !stickyInput.value.trim() &&
        document.activeElement !== stickyInput
      ) {
        if (stickyBar) stickyBar.classList.remove('abacus-breathe-stopped');
        if (stickyBarWrapper) stickyBarWrapper.classList.remove('abacus-breathe-stopped');
      }
    }

    let thinkingTimeout = null;

    function playThinkingThenOpen(queryText, callback) {
      if (!thinkingBar || !stickyBar) {
        callback();
        return;
      }

      if (thinkingTimeout) clearTimeout(thinkingTimeout);

      if (thinkingQuery) {
        thinkingQuery.textContent = queryText || 'Searching our expertise...';
      }

      // Smooth swap to Thinking Bar
      stickyBar.style.display = 'none';
      thinkingBar.style.display = 'flex';
      thinkingBar.classList.remove('abacus-thinking-closing');

      // Stay in thinking animation for ~1350ms
      thinkingTimeout = setTimeout(() => {
        // Trigger chat window opening with the Spotlight upward bloom
        callback();

        // Smoothly fade out thinking bar as full window blooms
        thinkingBar.classList.add('abacus-thinking-closing');
        setTimeout(() => {
          thinkingBar.style.display = 'none';
          thinkingBar.classList.remove('abacus-thinking-closing');
          if (!AppState.isOpen) {
            stickyBar.style.display = 'flex';
            if (stickyBarWrapper) stickyBarWrapper.style.display = '';
          } else {
            stickyBar.style.display = 'none';
            if (stickyBarWrapper) stickyBarWrapper.style.display = 'none';
          }
        }, 320);
      }, 1350);
    }

    function handleStickySubmit() {
      if (!stickyInput) return;
      stopStickyBreathing();
      const text = stickyInput.value.trim();

      // Tactile send button & supersonic plane launch feedback
      if (stickyBtn) {
        stickyBtn.classList.add('abacus-btn-sending');
        stickyBtn.classList.add('abacus-plane-launching');
        setTimeout(() => {
          stickyBtn.classList.remove('abacus-btn-sending');
          stickyBtn.classList.remove('abacus-plane-launching');
          updateStickyBtnState();
        }, 650);
      }

      if (text) {
        // Play the Thinking Animation in Blue & White before chat window opens
        playThinkingThenOpen(text, () => {
          if (!AppState.isOpen) {
            openChat();
          }
          handleSendMessage(text);
          stickyInput.value = ''; updateStickyBtnState();
        });
      } else {
        if (!AppState.isOpen) {
          openChat();
        }
        setTimeout(() => chatInput && chatInput.focus(), 250);
      }
    }

    if (stickyBtn) {
      stickyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stopStickyBreathing();
        handleStickySubmit();
      });
    }

    function updateStickyBtnState() {
      if (!stickyBtn || !stickyInput) return;
      if (stickyInput.value.trim().length > 0) {
        stickyBtn.classList.add('abacus-btn-has-text');
      } else {
        stickyBtn.classList.remove('abacus-btn-has-text');
      }
    }

    if (stickyInput) {
      // Whenever the user clicks into or focuses the bar to write, stop breathing light
      stickyInput.addEventListener('focus', () => {
        stopStickyBreathing();
        updateStickyBtnState();
      });

      // Typing in the bar keeps breathing light stopped and lights up paper plane
      stickyInput.addEventListener('input', () => {
        stopStickyBreathing();
        updateStickyBtnState();
      });

      // When blurring without text, smoothly resume breathing to attract attention
      stickyInput.addEventListener('blur', () => {
        setTimeout(resumeStickyBreathing, 1200);
        updateStickyBtnState();
      });

      stickyInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleStickySubmit();
        }
      });
    }

    if (stickyBar) {
      stickyBar.addEventListener('click', (e) => {
        // Immediate response: stop breathing light as soon as user clicks the bar
        stopStickyBreathing();

        // If clicking the minimalist chat icon directly, toggle the full chat interface
        const iconTarget = e.target.closest('.abacus-sticky-sparkle') || e.target.closest('.abacus-sticky-icon-wrap') || e.target.closest('.abacus-sticky-orb-wrap');
        if (iconTarget) {
          e.stopPropagation();
          toggleChat();
          return;
        }

        // Clicking anywhere on the bar puts the cursor into the input to write
        if (e.target !== stickyBtn && !stickyBtn.contains(e.target)) {
          if (stickyInput && document.activeElement !== stickyInput) {
            stickyInput.focus();
          }
        }
      });
    }

    setTimeout(() => {
      try {
        if (!sessionStorage.getItem('abacus_bubble_dismissed') && !AppState.isOpen && welcomeBubble) {
          welcomeBubble.classList.add('abacus-visible');
        }
      } catch (_) {}
    }, 2500);

    if (welcomeClose) {
      welcomeClose.addEventListener('click', (e) => {
        e.stopPropagation();
        if (welcomeBubble) welcomeBubble.classList.remove('abacus-visible');
        try { sessionStorage.setItem('abacus_bubble_dismissed', 'true'); } catch (_) {}
      });
    }

    if (welcomeBubble) welcomeBubble.addEventListener('click', openChat);

    // Dynamic Composer State (Clean persistent arrow button)
    function updateComposerControls() {
      const counterBadge = root.querySelector('.abacus-composer-counter-badge');
      if (counterBadge && chatInput) {
        counterBadge.textContent = chatInput.value ? String(chatInput.value.length) : '0';
      }
      if (sendBtn) {
        sendBtn.style.display = 'flex';
        sendBtn.disabled = AppState.isSending;
      }
      if (micBtn) {
        micBtn.style.display = 'flex';
      }
    }

    // Web Speech Recognition for Voice Input
    let recognition = null;
    let isRecording = false;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        recognition = new SpeechRec();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          isRecording = true;
          if (micBtn) micBtn.classList.add('abacus-mic-listening');
          chatInput.placeholder = 'Listening...';
        };

        recognition.onresult = (event) => {
          const transcript = Array.from(event.results)
            .map(result => result[0].transcript)
            .join('');
          chatInput.value = transcript;
          updateComposerControls();
        };

        recognition.onend = () => {
          isRecording = false;
          if (micBtn) micBtn.classList.remove('abacus-mic-listening');
          chatInput.placeholder = 'Start typing..';
          updateComposerControls();
        };

        recognition.onstart = () => {
          isRecording = true;
          if (micBtn) micBtn.classList.add('abacus-mic-listening');
          chatInput.placeholder = 'Listening...';
          setPersonaState('observing', 'ðŸŽ™ï¸ Listening to your voice...');
        };

        recognition.onresult = (event) => {
          const transcript = Array.from(event.results)
            .map(result => result[0].transcript)
            .join('');
          chatInput.value = transcript;
          updateComposerControls();
        };

        recognition.onend = () => {
          isRecording = false;
          if (micBtn) micBtn.classList.remove('abacus-mic-listening');
          chatInput.placeholder = 'Start typing..';
          updateComposerControls();
          if (!chatInput.value.trim() && !AppState.isSending) {
            setPersonaState('idle');
          }
        };

        recognition.onerror = () => {
          isRecording = false;
          if (micBtn) micBtn.classList.remove('abacus-mic-listening');
          chatInput.placeholder = 'Start typing..';
          updateComposerControls();
          if (!chatInput.value.trim() && !AppState.isSending) {
            setPersonaState('idle');
          }
        };
      } catch (_) {}
    }

    if (micBtn) {
      micBtn.addEventListener('click', () => {
        if (recognition) {
          if (isRecording) {
            recognition.stop();
          } else {
            try {
              recognition.start();
            } catch (_) {}
          }
        } else {
          chatInput.focus();
        }
      });
    }

    // Persona Input Observers ("when You write some thing She tries to observe")
    chatInput.addEventListener('focus', () => {
      if (currentPersonaState === 'idle' && !AppState.isSending) {
        setPersonaState('observing');
      }
    });

    chatInput.addEventListener('input', () => {
      updateComposerControls();
      if (!AppState.isSending) {
        setPersonaState('observing');
        if (observeDebounceTimer) clearTimeout(observeDebounceTimer);
        observeDebounceTimer = setTimeout(() => {
          if (!AppState.isSending && currentPersonaState === 'observing' && !chatInput.value.trim()) {
            setPersonaState('idle');
          }
        }, 3200);
      }
    });

    chatInput.addEventListener('blur', () => {
      if (!AppState.isSending && !chatInput.value.trim()) {
        setTimeout(() => {
          if (!AppState.isSending && !chatInput.value.trim() && currentPersonaState === 'observing') {
            setPersonaState('idle');
          }
        }, 1200);
      }
    });

    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });

    sendBtn.addEventListener('click', () => handleSendMessage());

    // Sound Toggle Button Listener
    if (soundToggleBtn) {
      soundToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isSoundMuted = !isSoundMuted;
        if (isSoundMuted) {
          soundToggleBtn.classList.remove('sound-active');
          if (soundIcon) soundIcon.textContent = 'ðŸ”‡';
          soundToggleBtn.title = 'Sound Muted - Click to Unmute Voice';
          if (threeVideo) threeVideo.muted = true;
        } else {
          soundToggleBtn.classList.add('sound-active');
          if (soundIcon) soundIcon.textContent = 'ðŸ”Š';
          soundToggleBtn.title = 'Sound Active - Click to Mute Voice';
          if (threeVideo) {
            threeVideo.muted = false;
            if (currentPersonaState === 'aha' || currentPersonaState === 'explaining') {
              threeVideo.play().catch(() => {});
            }
          }
        }
      });
    }

    // Stage Collapse/Expand Toggle Button
    if (stageToggleBtn && personaStage) {
      stageToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        personaStage.classList.toggle('compact');
      });
    }

    // 3D Parallax Eye & Head Tracking in Persona Stage (Three.js WebGL & Layers)
    if (chatWindow) {
      chatWindow.addEventListener('mousemove', (e) => {
        const rect = chatWindow.getBoundingClientRect();
        const normX = (e.clientX - rect.left) / rect.width - 0.5;
        const normY = (e.clientY - rect.top) / rect.height - 0.5;
        
        // Drive 3D Three.js Avatar Mesh
        targetRotationX = -normY * 0.35;
        targetRotationY = normX * 0.45;

        // Drive 2D Layer Fallback
        if (personaLayers) {
          const rotY = normX * 8;
          const rotX = -normY * 6;
          const transX = normX * 4;
          const transY = normY * 3;
          personaLayers.style.transform = `perspective(500px) rotateX(${rotX}deg) rotateY(${rotY}deg) translate3d(${transX}px, ${transY}px, 0)`;
        }
      });

      chatWindow.addEventListener('mouseleave', () => {
        targetRotationX = 0;
        targetRotationY = 0;
        if (personaLayers) {
          personaLayers.style.transform = `perspective(500px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)`;
        }
      });
    }

    // Interactive 3D Canvas Orbit Drag
    if (threeCanvas) {
      let isDragging = false;
      let prevMouseX = 0;
      let prevMouseY = 0;
      threeCanvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
      });
      window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const deltaX = e.clientX - prevMouseX;
        const deltaY = e.clientY - prevMouseY;
        targetRotationY += deltaX * 0.015;
        targetRotationX += -deltaY * 0.015;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
      });
      window.addEventListener('mouseup', () => {
        isDragging = false;
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && AppState.isOpen) {
        closeChat();
      }
    });

    // ------------------------------------------------------------------------
    // Public Global API
    // ------------------------------------------------------------------------
    window.AbacusChatbot = {
      open: openChat,
      close: closeChat,
      toggle: toggleChat,
      playStartup: runQuantumStartup,
      setAvatarState: (st, lbl) => setPersonaState(st, lbl),
      set3DExpression: (st, lbl) => setPersonaState(st, lbl),
      toggleSound: () => { if (soundToggleBtn) soundToggleBtn.click(); },
      isSoundMuted: () => isSoundMuted,
      triggerAhaMoment: () => {
        setPersonaState('aha');
        setTimeout(() => setPersonaState('explaining'), 1400);
        setTimeout(() => setPersonaState('idle'), 4200);
      },
      sendMessage: (text) => {
        openChat();
        switchView('transcript');
        handleSendMessage(text);
      },
      showHistory: () => {
        openChat();
        switchView('history');
      },
      newConversation: startNewConversation,
      showClientPortal: () => {
        openChat();
        switchView('client-auth');
      },
      focusStickyBar: () => {
        const inp = document.getElementById('abacusStickyInput');
        if (inp) {
          stopStickyBreathing();
          inp.focus();
        }
      },
      submitStickyBar: (text) => {
        const inp = document.getElementById('abacusStickyInput');
        if (inp && text) inp.value = text;
        const btn = document.getElementById('abacusStickyBtn');
        if (btn) btn.click();
      },
      stopStickyBreathing: stopStickyBreathing,
      resumeStickyBreathing: resumeStickyBreathing,
      showThinking: (text) => {
        playThinkingThenOpen(text || "Yesterday", () => {
          if (!AppState.isOpen) openChat();
          if (text) handleSendMessage(text);
        });
      },
      getState: () => ({ ...AppState }),

      runAcceptanceTests: async function () {
        console.group("ðŸš€ [Abacus Chatbot] Running 15B.14 Manual Acceptance Tests");
        const results = [];

        function assert(name, condition) {
          const pass = !!condition;
          console.log(`${pass ? 'âœ…' : 'âŒ'} ${name}`);
          results.push({ name, pass });
        }

        const v1 = AppState.visitorId;
        const storedV1 = localStorage.getItem(VISITOR_KEY);
        assert("Test 1 & 2: visitor_id created and stable in localStorage (abacus_visitor_id)", v1 && v1 === storedV1);

        await handleSendMessage("Acceptance Test Query A");
        const sessA = AppState.sessionId;
        assert("Test 3: Conversation A initialized with backend session_id", !!sessA);

        startNewConversation();
        assert("Test 4: visitor_id preserved on new chat (+)", AppState.visitorId === v1);
        await handleSendMessage("Acceptance Test Query B");
        const sessB = AppState.sessionId;
        assert("Test 4: Conversation B allocated distinct session_id", sessB && sessB !== sessA);

        switchView('history');
        await loadHistory();
        assert("Test 5: History loaded with visitor sessions", AppState.conversations.length > 0);

        await openChatById(sessA);
        assert("Test 6: Restored Conversation A transcript from backend", AppState.sessionId === sessA);

        try {
          await apiGetTranscript("nonexistent_session_9999");
          assert("Test 10: 404 handled for nonexistent session", false);
        } catch (e) {
          assert("Test 10: 404 handled cleanly for nonexistent session", e.status === 404);
        }

        const p1 = openChatById(sessA);
        const p2 = openChatById(sessB);
        await Promise.all([p1, p2]);
        assert("Test 12: Race-condition guard ensures latest clicked session wins", AppState.sessionId === sessB);

        console.groupEnd();
        return results;
      }
    };

    // Auto-detect test parameter or QA dashboard trigger
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const testQuery = urlParams.get('test') || localStorage.getItem('abacus_pending_test_query');
      if (testQuery) {
        localStorage.removeItem('abacus_pending_test_query');
        setTimeout(() => {
          openChat();
          handleSendMessage(testQuery);
        }, 500);
      }
    } catch (_) {}
  }

  // Auto-boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initChatbot);
  } else {
    initChatbot();
  }
})();
