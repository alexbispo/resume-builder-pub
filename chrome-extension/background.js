// Service worker for Resume Builder extension.
// Owns the Native Messaging port lifetime — keeping a module-scope reference to the
// port prevents garbage collection and keeps the service worker alive while claude runs
// (MV3 workers are otherwise killed after ~30 s of inactivity).
'use strict';

let activePort = null;
let activeTabId = null;

// ── Context menu setup ─────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'generate-resume',
    title: 'Gerar currículo para esta vaga',
    contexts: ['selection'],
  });
});

// ── Entry points ───────────────────────────────────────────────────────────

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'generate-resume') {
    triggerGeneration(info.selectionText, tab.url, tab.id);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GENERATE') {
    triggerGeneration(msg.jobText, msg.sourceUrl, sender.tab.id);
    sendResponse({ ok: true });
  }
  // Return false — we do not need an async response channel here.
  return false;
});

// ── Core orchestration ─────────────────────────────────────────────────────

async function triggerGeneration(jobText, sourceUrl, tabId) {
  activeTabId = tabId;

  const settings = await chrome.storage.local.get([
    'projectPath',
    'linkedinPdfPath',
    'photoPath',
    'provider',
    'model',
    'lmstudioPort',
  ]);

  if (!settings.projectPath || !settings.linkedinPdfPath) {
    sendToTab(tabId, {
      type: 'TOAST_ERROR',
      message: '⚙️ Configure o caminho do projeto e do LinkedIn PDF nas Opções antes de gerar.',
    });
    return;
  }

  sendToTab(tabId, {
    type: 'TOAST_PROGRESS',
    message: 'Gerando… (isso roda no seu Claude Code local)',
  });

  // Disconnect any previous port before opening a new one.
  if (activePort) {
    try { activePort.disconnect(); } catch (_) {}
    activePort = null;
  }

  // connectNative keeps the service worker alive for the duration of the pipeline.
  // Any synchronous errors (e.g. permission denied) surface in onDisconnect, not here.
  activePort = chrome.runtime.connectNative('com.resumebuilder.host');

  activePort.onMessage.addListener((msg) => {
    if (msg.type === 'progress') {
      sendToTab(tabId, { type: 'TOAST_PROGRESS', message: msg.text });
    } else if (msg.type === 'done') {
      const fileList = (msg.files || []).map((f) => f.split('/').pop()).join(', ');
      const warning = msg.warning ? `\n⚠️ ${msg.warning}` : '';
      sendToTab(tabId, {
        type: 'TOAST_SUCCESS',
        message: `✅ Pronto — salvo em Downloads: ${fileList}${warning}`,
        files: msg.files,
      });
      activePort.disconnect();
      activePort = null;
    } else if (msg.type === 'error') {
      sendToTab(tabId, { type: 'TOAST_ERROR', message: msg.message });
      activePort.disconnect();
      activePort = null;
    }
  });

  activePort.onDisconnect.addListener(() => {
    // chrome.runtime.lastError is ONLY readable inside this listener — not in try/catch.
    if (chrome.runtime.lastError) {
      const raw = chrome.runtime.lastError.message || '';
      const isNotInstalled =
        raw.includes('not found') ||
        raw.includes('Specified native messaging host not found') ||
        raw.includes('com.resumebuilder.host');

      const human = isNotInstalled
        ? 'Host nativo não instalado. Execute: ./install.sh <extension-id>  (veja o README)'
        : `Erro de conexão com o host: ${raw}`;

      sendToTab(tabId, { type: 'TOAST_ERROR', message: human });
    }
    activePort = null;
  });

  activePort.postMessage({
    action: 'generate',
    jobText,
    sourceUrl,
    provider: settings.provider || 'claude',
    model: settings.model || '',
    lmstudioPort: settings.lmstudioPort || '1234',
    linkedinPdfPath: settings.linkedinPdfPath,
    photoPath: settings.photoPath || '',
    projectPath: settings.projectPath,
  });
}

// ── Helpers ────────────────────────────────────────────────────────────────

function sendToTab(tabId, msg) {
  if (!tabId) return;
  chrome.tabs.sendMessage(tabId, msg).catch(() => {
    // Tab may have navigated away — silently ignore.
  });
}
