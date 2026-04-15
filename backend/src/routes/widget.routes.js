import express from 'express';

const router = express.Router();

const DEFAULT_TAILA_AVATAR = 'https://www.taskdun.com.br/taila-ccm-avatar.png';
const DEFAULT_TAILA_API_BASE = 'https://api.taskdun.com.br';

function inferRequestOrigin(req) {
  const host = String(req.get('host') || '').trim();
  if (!host) return DEFAULT_TAILA_API_BASE;

  const forwardedProto = String(req.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim();
  const protocol = forwardedProto || req.protocol || 'https';
  return `${protocol}://${host}`;
}

function buildGenericLoaderScript() {
  return `(function(){
    try {
      if (window.__TASKDUN_WIDGET_LOADED__) return;
      window.__TASKDUN_WIDGET_LOADED__ = true;

      var config = window.TaskdunBot || {};
      var assistantId = config.assistantId || config.apiKey || '';

      var currentScript = document.currentScript;
      if (!currentScript) {
        var scripts = document.getElementsByTagName('script');
        currentScript = scripts[scripts.length - 1];
      }

      var scriptSrc = currentScript && currentScript.src ? currentScript.src : '';
      var inferredOrigin = '';
      try { inferredOrigin = scriptSrc ? new URL(scriptSrc).origin : ''; } catch(e) { inferredOrigin = ''; }

      var apiBaseUrl = config.apiBaseUrl || config.backendBaseUrl || inferredOrigin || '';
      var theme = config.theme || '#03bffe';
      var company = config.company || 'Taskdun';

      if (!assistantId) {
        console.error('[TaskdunBot] assistantId missing.');
        return;
      }
      if (!apiBaseUrl) {
        console.error('[TaskdunBot] apiBaseUrl missing.');
        return;
      }

      var rootId = 'taskdun-bot-root';
      if (document.getElementById(rootId)) return;

      var root = document.createElement('div');
      root.id = rootId;
      document.body.appendChild(root);

      var style = document.createElement('style');
      style.textContent =
        '#' + rootId + '{position:fixed;right:16px;bottom:16px;z-index:2147483647;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}\\n' +
        '#' + rootId + ' *{box-sizing:border-box}\\n' +
        '#' + rootId + ' .td-btn{width:56px;height:56px;border-radius:999px;background:' + theme + ';border:none;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#000;font-weight:800}\\n' +
        '#' + rootId + ' .td-panel{width:360px;max-width:calc(100vw - 32px);height:520px;max-height:calc(100vh - 120px);background:#0b0e14;border:1px solid rgba(255,255,255,.12);border-radius:16px;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.55);display:none;flex-direction:column;margin-bottom:12px}\\n' +
        '#' + rootId + ' .td-panel.open{display:flex}\\n' +
        '#' + rootId + ' .td-head{padding:12px 14px;background:#0f1320;border-bottom:1px solid rgba(255,255,255,.10);display:flex;align-items:center;justify-content:space-between}\\n' +
        '#' + rootId + ' .td-title{color:#fff;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}\\n' +
        '#' + rootId + ' .td-close{background:transparent;border:none;color:rgba(255,255,255,.7);cursor:pointer;font-size:18px;line-height:1}\\n' +
        '#' + rootId + ' .td-messages{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}\\n' +
        '#' + rootId + ' .td-msg{max-width:84%;padding:10px 12px;border-radius:14px;font-size:13px;line-height:1.35;white-space:pre-wrap;word-break:break-word}\\n' +
        '#' + rootId + ' .td-msg.assistant{align-self:flex-start;background:rgba(3,191,254,.10);border:1px solid rgba(3,191,254,.25);color:#fff;border-top-left-radius:6px}\\n' +
        '#' + rootId + ' .td-msg.user{align-self:flex-end;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.16);color:#fff;border-top-right-radius:6px}\\n' +
        '#' + rootId + ' .td-foot{padding:10px;background:#0f1320;border-top:1px solid rgba(255,255,255,.10);display:flex;gap:8px}\\n' +
        '#' + rootId + ' .td-input{flex:1;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:10px 12px;color:#fff;font-size:13px;outline:none}\\n' +
        '#' + rootId + ' .td-send{background:' + theme + ';border:none;border-radius:999px;padding:10px 12px;font-weight:800;cursor:pointer;color:#000}\\n' +
        '#' + rootId + ' .td-hint{padding:10px 14px;color:rgba(255,255,255,.55);font-size:11px}';
      document.head.appendChild(style);

      var panel = document.createElement('div');
      panel.className = 'td-panel';

      var head = document.createElement('div');
      head.className = 'td-head';
      var title = document.createElement('div');
      title.className = 'td-title';
      title.textContent = company;
      var closeBtn = document.createElement('button');
      closeBtn.className = 'td-close';
      closeBtn.textContent = 'x';
      closeBtn.addEventListener('click', function(){ panel.classList.remove('open'); });
      head.appendChild(title);
      head.appendChild(closeBtn);

      var messages = document.createElement('div');
      messages.className = 'td-messages';

      var hint = document.createElement('div');
      hint.className = 'td-hint';
      hint.textContent = 'Powered by Taskdun';

      var foot = document.createElement('div');
      foot.className = 'td-foot';
      var input = document.createElement('input');
      input.className = 'td-input';
      input.type = 'text';
      input.placeholder = 'Digite sua mensagem...';
      var send = document.createElement('button');
      send.className = 'td-send';
      send.textContent = 'Enviar';
      foot.appendChild(input);
      foot.appendChild(send);

      panel.appendChild(head);
      panel.appendChild(messages);
      panel.appendChild(hint);
      panel.appendChild(foot);

      var btn = document.createElement('button');
      btn.className = 'td-btn';
      btn.setAttribute('aria-label','Abrir chat');
      btn.textContent = 'IA';
      btn.addEventListener('click', function(){
        panel.classList.toggle('open');
        if (panel.classList.contains('open')) input.focus();
      });

      root.appendChild(panel);
      root.appendChild(btn);

      function appendMessage(role, text) {
        var el = document.createElement('div');
        el.className = 'td-msg ' + (role === 'user' ? 'user' : 'assistant');
        el.textContent = text;
        messages.appendChild(el);
        messages.scrollTop = messages.scrollHeight;
      }

      var threadKey = 'taskdun_thread_' + assistantId;
      var threadId = '';
      try { threadId = localStorage.getItem(threadKey) || ''; } catch(e) { threadId = ''; }

      appendMessage('assistant', 'Olá! Como posso ajudar você hoje?');

      var isSending = false;

      async function sendMessage() {
        if (isSending) return;
        var text = (input.value || '').trim();
        if (!text) return;
        input.value = '';
        appendMessage('user', text);
        isSending = true;
        try {
          var resp = await fetch(apiBaseUrl.replace(/\\/$/,'') + '/api/chat/message', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ assistantId: assistantId, threadId: threadId || undefined, message: text })
          });
          var data = await resp.json();
          if (data && data.success) {
            if (data.threadId) {
              threadId = data.threadId;
              try { localStorage.setItem(threadKey, threadId); } catch(e) {}
            }
            appendMessage('assistant', data.response || '');
          } else {
            appendMessage('assistant', (data && data.error) ? ('Erro: ' + data.error) : 'Erro ao obter resposta.');
          }
        } catch (e) {
          appendMessage('assistant', 'Erro de conexão.');
        } finally {
          isSending = false;
        }
      }

      send.addEventListener('click', sendMessage);
      input.addEventListener('keydown', function(ev){
        if (ev.key === 'Enter') {
          ev.preventDefault();
          sendMessage();
        }
      });

    } catch (e) {
      console.error('[TaskdunBot] Loader error', e);
    }
  })();`;
}

function buildTailaLoaderScript() {
  return `(function(){
    try {
      if (window.__TASKDUN_TAILA_WIDGET_LOADED__) return;
      window.__TASKDUN_TAILA_WIDGET_LOADED__ = true;

      var config = window.TaskdunTaila || {};

      var currentScript = document.currentScript;
      if (!currentScript) {
        var scripts = document.getElementsByTagName('script');
        currentScript = scripts[scripts.length - 1];
      }

      var scriptSrc = currentScript && currentScript.src ? currentScript.src : '';
      var inferredOrigin = '';
      try { inferredOrigin = scriptSrc ? new URL(scriptSrc).origin : ''; } catch (e) { inferredOrigin = ''; }

      var apiBaseUrl = config.apiBaseUrl || config.backendBaseUrl || inferredOrigin || '${DEFAULT_TAILA_API_BASE}';
      var avatarUrl = config.avatarUrl || '${DEFAULT_TAILA_AVATAR}';
      var label = config.label || 'TAILA';
      var channel = config.channel || 'blog_wordpress_widget';
      var buttonSelector = config.buttonSelector || '[data-taila-open], .taskdun-taila-open';
      var showLauncher = config.showLauncher !== false;
      var rootId = 'taskdun-taila-root';
      var fontId = 'taskdun-taila-fonts';
      var launcherOpen = false;
      var lastTriggerSource = 'launcher';
      var lastTriggerLabel = 'bubble';

      if (document.getElementById(rootId)) return;

      if (!document.getElementById(fontId)) {
        var fontLink = document.createElement('link');
        fontLink.id = fontId;
        fontLink.rel = 'stylesheet';
        fontLink.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;700;900&display=swap';
        document.head.appendChild(fontLink);
      }

      var root = document.createElement('div');
      root.id = rootId;
      document.body.appendChild(root);

      var style = document.createElement('style');
      style.textContent =
        '#' + rootId + '{position:fixed;right:24px;bottom:24px;z-index:2147483647;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#fff}\\n' +
        '#' + rootId + ' *{box-sizing:border-box}\\n' +
        '#' + rootId + ' .tt-launcher{border:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:6px 16px 6px 6px;border-radius:999px;background:#fff;color:#111827;box-shadow:0 24px 50px rgba(0,0,0,.35);transition:transform .2s ease,box-shadow .2s ease;font-family:"Orbitron",sans-serif}\\n' +
        '#' + rootId + ' .tt-launcher:hover{transform:translateY(-1px) scale(1.02);box-shadow:0 28px 60px rgba(0,0,0,.4)}\\n' +
        '#' + rootId + ' .tt-launcher:focus-visible{outline:2px solid #03bffe;outline-offset:3px}\\n' +
        '#' + rootId + ' .tt-launcher-avatar{width:38px;height:38px;border-radius:999px;object-fit:cover;border:2px solid rgba(3,191,254,.35);background:#0f172a}\\n' +
        '#' + rootId + ' .tt-launcher-label{font-size:14px;font-weight:800;letter-spacing:.12em}\\n' +
        '#' + rootId + ' .tt-overlay{display:none;position:fixed;inset:0}\\n' +
        '#' + rootId + ' .tt-overlay.open{display:block}\\n' +
        '#' + rootId + ' .tt-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.6)}\\n' +
        '#' + rootId + ' .tt-panel{position:absolute;right:24px;bottom:24px;width:min(92vw,420px);height:min(78vh,640px);border-radius:24px;overflow:hidden;box-shadow:0 32px 90px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.1);background:#0a0f1c}\\n' +
        '#' + rootId + ' .tt-frame{display:block;width:100%;height:100%;border:none;background:#0a0f1c}\\n' +
        '@media (max-width: 640px){#' + rootId + '{right:16px;bottom:16px}#' + rootId + ' .tt-panel{right:0;bottom:0;width:min(100vw - 16px,420px);height:min(82vh,640px)}#' + rootId + ' .tt-launcher{padding-right:14px}}';
      document.head.appendChild(style);

      var overlay = document.createElement('div');
      overlay.className = 'tt-overlay';

      var backdrop = document.createElement('div');
      backdrop.className = 'tt-backdrop';

      var panel = document.createElement('div');
      panel.className = 'tt-panel';

      var frame = document.createElement('iframe');
      frame.className = 'tt-frame';
      frame.setAttribute('title', 'Chat com a Taila');
      frame.setAttribute('loading', 'lazy');
      frame.setAttribute('allow', 'clipboard-write');

      panel.appendChild(frame);
      overlay.appendChild(backdrop);
      overlay.appendChild(panel);

      var launcher = document.createElement('button');
      launcher.type = 'button';
      launcher.className = 'tt-launcher';
      launcher.setAttribute('aria-label', 'Abrir chat com a Taila');

      var avatar = document.createElement('img');
      avatar.className = 'tt-launcher-avatar';
      avatar.src = avatarUrl;
      avatar.alt = 'Taila';
      avatar.onerror = function(){ avatar.style.display = 'none'; };

      var labelEl = document.createElement('span');
      labelEl.className = 'tt-launcher-label';
      labelEl.textContent = label;

      launcher.appendChild(avatar);
      launcher.appendChild(labelEl);

      root.appendChild(overlay);

      if (showLauncher) {
        root.appendChild(launcher);
      }

      function pushDataLayer(eventName, extra) {
        var payload = Object.assign({
          event: eventName,
          taila_channel: channel,
          taila_page_location: window.location.href || '',
          taila_page_title: document.title || '',
          taila_widget_label: label
        }, extra || {});

        try {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push(payload);
        } catch (error) {}

        try {
          window.dispatchEvent(new CustomEvent('taskdun:' + eventName, { detail: payload }));
        } catch (error) {}
      }

      function getTriggerLabel(triggerSource, explicitLabel, triggerElement) {
        if (explicitLabel && String(explicitLabel).trim()) return String(explicitLabel).trim();
        if (triggerElement) {
          var datasetLabel = triggerElement.getAttribute('data-taila-open-label');
          if (datasetLabel && datasetLabel.trim()) return datasetLabel.trim();
          var text = triggerElement.textContent || triggerElement.getAttribute('aria-label') || triggerElement.getAttribute('title') || '';
          if (text && String(text).trim()) return String(text).trim().slice(0, 80);
        }
        return triggerSource === 'launcher' ? 'bubble' : 'cta';
      }

      function trackTriggerClick(triggerSource, triggerLabel) {
        pushDataLayer('taskdun_taila_cta_click', {
          taila_trigger_source: triggerSource,
          taila_trigger_label: triggerLabel
        });
      }

      function buildFrameUrl() {
        var url = new URL(apiBaseUrl.replace(/\\/$/, '') + '/widget/v1/taila-frame');
        url.searchParams.set('apiBaseUrl', apiBaseUrl);
        url.searchParams.set('avatarUrl', avatarUrl);
        url.searchParams.set('channel', channel);
        url.searchParams.set('origin', window.location.origin || '');
        url.searchParams.set('parentUrl', window.location.href || '');
        url.searchParams.set('parentTitle', document.title || '');
        return url.toString();
      }

      function openWidget(triggerSource, triggerLabel) {
        lastTriggerSource = triggerSource || 'launcher';
        lastTriggerLabel = getTriggerLabel(lastTriggerSource, triggerLabel, null);
        if (!frame.src) {
          frame.src = buildFrameUrl();
        }
        if (launcherOpen) return;
        launcherOpen = true;
        overlay.classList.add('open');
        pushDataLayer('taskdun_taila_widget_open', {
          taila_trigger_source: lastTriggerSource,
          taila_trigger_label: lastTriggerLabel
        });
      }

      function closeWidget(reason) {
        if (!launcherOpen) return;
        launcherOpen = false;
        overlay.classList.remove('open');
        pushDataLayer('taskdun_taila_widget_close', {
          taila_trigger_source: lastTriggerSource,
          taila_trigger_label: lastTriggerLabel,
          taila_close_reason: reason || 'manual'
        });
      }

      launcher.addEventListener('click', function() {
        var triggerLabel = getTriggerLabel('launcher', 'bubble', launcher);
        trackTriggerClick('launcher', triggerLabel);
        openWidget('launcher', triggerLabel);
      });
      backdrop.addEventListener('click', function() {
        closeWidget('backdrop');
      });

      function handleExternalTrigger(event) {
        if (!buttonSelector || !event.target || !event.target.closest) return;

        var triggerElement = null;
        try {
          triggerElement = event.target.closest(buttonSelector);
        } catch (error) {
          return;
        }

        if (!triggerElement || root.contains(triggerElement)) return;

        var preventDefaultAttr = triggerElement.getAttribute('data-taila-prevent-default');
        if (preventDefaultAttr !== 'false') {
          event.preventDefault();
        }

        var triggerSource = triggerElement.getAttribute('data-taila-open-source') || 'external_button';
        var triggerLabel = getTriggerLabel(triggerSource, null, triggerElement);

        trackTriggerClick(triggerSource, triggerLabel);
        openWidget(triggerSource, triggerLabel);
      }

      document.addEventListener('click', handleExternalTrigger, true);

      window.TaskdunTailaAPI = {
        open: function(triggerLabel) {
          trackTriggerClick('api', getTriggerLabel('api', triggerLabel, null));
          openWidget('api', triggerLabel || 'api');
        },
        close: function() {
          closeWidget('api');
        },
        toggle: function(triggerLabel) {
          if (launcherOpen) {
            closeWidget('api_toggle');
            return;
          }
          trackTriggerClick('api_toggle', getTriggerLabel('api_toggle', triggerLabel, null));
          openWidget('api_toggle', triggerLabel || 'api_toggle');
        }
      };

      window.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') closeWidget('escape');
      });

      window.addEventListener('message', function(event) {
        if (!event || !event.data || event.data.type !== 'taskdun:taila:close') return;
        closeWidget('iframe');
      });

    } catch (error) {
      console.error('[TaskdunTaila] Loader error', error);
    }
  })();`;
}

function buildTailaFrameHtml(requestOrigin) {
  const defaultApiBaseUrl = requestOrigin || DEFAULT_TAILA_API_BASE;

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Taila CCM</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #08101d;
        --bg-2: #0f1728;
        --line: rgba(255, 255, 255, 0.1);
        --text: #f8fafc;
        --muted: rgba(255, 255, 255, 0.7);
        --cyan: #03bffe;
        --cyan-soft: rgba(3, 191, 254, 0.14);
        --white-soft: rgba(255, 255, 255, 0.08);
        --danger: #fca5a5;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        width: 100%;
        height: 100%;
        margin: 0;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background:
          radial-gradient(circle at top right, rgba(3, 191, 254, 0.2), transparent 34%),
          radial-gradient(circle at bottom left, rgba(243, 113, 24, 0.12), transparent 28%),
          var(--bg);
        color: var(--text);
      }

      body {
        overflow: hidden;
      }

      .shell {
        height: 100%;
        border: 1px solid var(--line);
        background: linear-gradient(180deg, rgba(8, 16, 29, 0.98), rgba(10, 15, 28, 0.98));
        display: flex;
        flex-direction: column;
      }

      .header {
        padding: 14px 16px;
        border-bottom: 1px solid var(--line);
        background: rgba(12, 18, 33, 0.78);
        backdrop-filter: blur(12px);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .brand img {
        width: 40px;
        height: 40px;
        border-radius: 999px;
        object-fit: cover;
        border: 2px solid rgba(3, 191, 254, 0.32);
        background: var(--bg-2);
      }

      .brand-title {
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .brand-subtitle {
        font-size: 11px;
        color: rgba(3, 191, 254, 0.82);
      }

      .header button {
        border: none;
        background: transparent;
        color: var(--text);
        width: 36px;
        height: 36px;
        border-radius: 10px;
        cursor: pointer;
        font-size: 22px;
        line-height: 1;
      }

      .header button:hover {
        background: rgba(255, 255, 255, 0.06);
      }

      .messages {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .row {
        display: flex;
        gap: 8px;
      }

      .row.assistant {
        justify-content: flex-start;
      }

      .row.user {
        justify-content: flex-end;
      }

      .msg-avatar {
        width: 28px;
        height: 28px;
        border-radius: 999px;
        object-fit: cover;
        flex-shrink: 0;
        margin-top: 6px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: var(--bg-2);
      }

      .bubble {
        max-width: 80%;
        border-radius: 18px;
        padding: 12px 14px;
        font-size: 14px;
        line-height: 1.45;
        border: 1px solid var(--line);
        white-space: pre-wrap;
        word-break: break-word;
      }

      .row.assistant .bubble {
        background: rgba(15, 23, 40, 0.9);
      }

      .row.user .bubble {
        background: rgba(255, 255, 255, 0.96);
        color: #111827;
      }

      .typing {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--muted);
      }

      .typing-dots {
        display: inline-flex;
        gap: 4px;
      }

      .typing-dots span {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: rgba(3, 191, 254, 0.75);
        animation: blink 1.1s infinite ease-in-out;
      }

      .typing-dots span:nth-child(2) {
        animation-delay: 0.15s;
      }

      .typing-dots span:nth-child(3) {
        animation-delay: 0.3s;
      }

      @keyframes blink {
        0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
        40% { opacity: 1; transform: translateY(-1px); }
      }

      .footer {
        border-top: 1px solid var(--line);
        background: rgba(15, 23, 40, 0.72);
        padding: 12px;
      }

      .error {
        min-height: 18px;
        margin-bottom: 8px;
        color: var(--danger);
        font-size: 12px;
      }

      .composer {
        display: flex;
        gap: 8px;
        align-items: flex-end;
      }

      .composer textarea {
        flex: 1;
        resize: none;
        min-height: 44px;
        max-height: 120px;
        border-radius: 14px;
        border: 1px solid var(--line);
        background: rgba(8, 16, 29, 0.86);
        color: var(--text);
        padding: 11px 12px;
        outline: none;
        font: inherit;
      }

      .composer textarea::placeholder {
        color: rgba(255, 255, 255, 0.46);
      }

      .composer textarea:focus {
        border-color: rgba(3, 191, 254, 0.5);
      }

      .composer button {
        border: none;
        cursor: pointer;
        border-radius: 14px;
        padding: 11px 16px;
        background: var(--cyan);
        color: #08101d;
        font-weight: 800;
        min-width: 78px;
      }

      .composer button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
    </style>
  </head>
  <body>
    <div class="shell">
      <div class="header">
        <div class="brand">
          <img id="tailaAvatar" alt="Taila" />
          <div>
            <div class="brand-title">Taila CCM</div>
            <div class="brand-subtitle">Concierge de Mentes Criativas</div>
          </div>
        </div>
        <button id="closeButton" type="button" aria-label="Fechar chat">x</button>
      </div>

      <div id="messages" class="messages"></div>

      <div class="footer">
        <div id="error" class="error"></div>
        <div class="composer">
          <textarea id="input" rows="2" placeholder="Digite sua mensagem..."></textarea>
          <button id="sendButton" type="button">Enviar</button>
        </div>
      </div>
    </div>

    <script>
      (function () {
        var params = new URLSearchParams(window.location.search);
        var apiBaseUrl = (params.get('apiBaseUrl') || ${JSON.stringify(defaultApiBaseUrl)}).replace(/\\/$/, '');
        var avatarUrl = params.get('avatarUrl') || ${JSON.stringify(DEFAULT_TAILA_AVATAR)};
        var channel = params.get('channel') || 'blog_wordpress_widget';
        var pageOrigin = params.get('origin') || '';
        var parentPageUrl = params.get('parentUrl') || '';
        var parentPageTitle = params.get('parentTitle') || '';
        var sessionKey = 'taskdun_taila_session_id';
        var conversationId = '';
        var isSending = false;
        var messagesState = [];

        var messagesEl = document.getElementById('messages');
        var inputEl = document.getElementById('input');
        var sendButtonEl = document.getElementById('sendButton');
        var errorEl = document.getElementById('error');
        var avatarEl = document.getElementById('tailaAvatar');
        var closeButtonEl = document.getElementById('closeButton');

        avatarEl.src = avatarUrl;
        avatarEl.onerror = function () {
          avatarEl.style.display = 'none';
        };

        function requestClose() {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'taskdun:taila:close' }, '*');
          }
        }

        function getOrCreateSessionId() {
          try {
            var existing = window.localStorage.getItem(sessionKey);
            if (existing) return existing;
            var created = Date.now() + '-' + Math.random().toString(36).slice(2, 10);
            window.localStorage.setItem(sessionKey, created);
            return created;
          } catch (error) {
            return 'fallback-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
          }
        }

        function scrollToBottom() {
          messagesEl.scrollTop = messagesEl.scrollHeight;
        }

        function createBubble(role, content, isTyping) {
          var row = document.createElement('div');
          row.className = 'row ' + role;

          if (role === 'assistant') {
            var avatar = document.createElement('img');
            avatar.className = 'msg-avatar';
            avatar.src = avatarUrl;
            avatar.alt = '';
            avatar.onerror = function () {
              avatar.style.display = 'none';
            };
            row.appendChild(avatar);
          }

          var bubble = document.createElement('div');
          bubble.className = 'bubble';

          if (isTyping) {
            var typing = document.createElement('div');
            typing.className = 'typing';
            typing.appendChild(document.createTextNode('Taila esta digitando'));

            var dots = document.createElement('div');
            dots.className = 'typing-dots';
            dots.innerHTML = '<span></span><span></span><span></span>';
            typing.appendChild(dots);
            bubble.appendChild(typing);
          } else {
            bubble.textContent = content;
          }

          row.appendChild(bubble);
          return row;
        }

        function appendMessage(role, content) {
          messagesState.push({ role: role, content: content });
          messagesEl.appendChild(createBubble(role, content, false));
          scrollToBottom();
        }

        function showTyping() {
          hideTyping();
          var typingRow = createBubble('assistant', '', true);
          typingRow.id = 'tailaTyping';
          messagesEl.appendChild(typingRow);
          scrollToBottom();
        }

        function hideTyping() {
          var existing = document.getElementById('tailaTyping');
          if (existing) existing.remove();
        }

        function setError(message) {
          errorEl.textContent = message || '';
        }

        function sleep(ms) {
          return new Promise(function (resolve) {
            window.setTimeout(resolve, ms);
          });
        }

        function extractReplyText(data) {
          return (
            (typeof data.reply === 'string' && data.reply) ||
            (data.message && typeof data.message.content === 'string' && data.message.content) ||
            (data.choices && data.choices[0] && data.choices[0].message && typeof data.choices[0].message.content === 'string' && data.choices[0].message.content) ||
            ''
          );
        }

        async function sendMessage() {
          var content = String(inputEl.value || '').trim();
          if (!content || isSending) return;

          isSending = true;
          setError('');
          inputEl.value = '';
          sendButtonEl.disabled = true;
          inputEl.disabled = true;

          appendMessage('user', content);
          showTyping();

          try {
            var sessionId = getOrCreateSessionId();
            var response = await fetch(apiBaseUrl + '/api/taila/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                messages: messagesState.map(function (message) {
                  return { role: message.role, content: message.content };
                }),
                conversationId: conversationId || undefined,
                context: {
                  sessionId: sessionId,
                  channel: channel,
                  pageUrl: parentPageUrl || document.referrer || pageOrigin || window.location.href,
                  pageTitle: parentPageTitle || document.title,
                  referrer: document.referrer || pageOrigin || ''
                }
              })
            });

            if (!response.ok) {
              var text = await response.text().catch(function () { return ''; });
              throw new Error(text || 'Falha ao enviar mensagem.');
            }

            var data = await response.json().catch(function () { return {}; });
            var replyText = extractReplyText(data);

            if (typeof data.conversationId === 'string' && data.conversationId.trim()) {
              conversationId = data.conversationId.trim();
            }

            if (!replyText) {
              throw new Error('Resposta vazia do servidor.');
            }

            hideTyping();

            var bubbles = replyText
              .split('|||')
              .map(function (part) { return part.trim(); })
              .filter(function (part) { return part.length > 0; });

            if (!bubbles.length) {
              bubbles = [replyText.trim()];
            }

            for (var index = 0; index < bubbles.length; index += 1) {
              if (index > 0) {
                await sleep(600 + Math.random() * 400);
              }
              appendMessage('assistant', bubbles[index]);
            }
          } catch (error) {
            hideTyping();
            var message = error && error.message ? error.message : 'Erro inesperado ao enviar mensagem.';
            setError(message);
            appendMessage('assistant', 'Nao consegui responder agora. Se preferir, me chame pelo contato@taskdun.com.br e eu te retorno.');
          } finally {
            isSending = false;
            sendButtonEl.disabled = false;
            inputEl.disabled = false;
            inputEl.focus();
          }
        }

        closeButtonEl.addEventListener('click', requestClose);

        sendButtonEl.addEventListener('click', function () {
          sendMessage();
        });

        inputEl.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
          }
        });

        window.addEventListener('keydown', function (event) {
          if (event.key === 'Escape') requestClose();
        });

        appendMessage('assistant', 'Oi! Eu sou a Taila, Concierge de Mentes Criativas da Taskdun. Como posso te chamar?');
        inputEl.focus();
      })();
    </script>
  </body>
</html>`;
}

router.get('/loader.js', async (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.status(200).send(buildGenericLoaderScript());
});

router.get('/taila.js', async (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.status(200).send(buildTailaLoaderScript());
});

router.get('/taila-frame', async (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(buildTailaFrameHtml(inferRequestOrigin(req)));
});

export default router;
