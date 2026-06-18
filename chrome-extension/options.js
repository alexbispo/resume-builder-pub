// Options page controller.
// MV3 CSP forbids inline event handlers — all wiring is done here via addEventListener.
'use strict';

const $ = (id) => document.getElementById(id);

const projectPathInput  = $('projectPath');
const linkedinPdfInput  = $('linkedinPdfPath');
const photoPathInput    = $('photoPath');
const providerSelect    = $('provider');
const modelInput        = $('model');
const lmstudioPortInput = $('lmstudioPort');
const portRow           = $('portRow');
const saveBtn           = $('saveBtn');
const testBtn           = $('testBtn');
const statusEl          = $('status');

const STORAGE_KEYS = ['projectPath', 'linkedinPdfPath', 'photoPath', 'provider', 'model', 'lmstudioPort'];

// ── Load saved values on page open ────────────────────────────────────────

chrome.storage.local.get(STORAGE_KEYS, (data) => {
  projectPathInput.value  = data.projectPath    || '';
  linkedinPdfInput.value  = data.linkedinPdfPath || '';
  photoPathInput.value    = data.photoPath       || '';
  providerSelect.value    = data.provider        || 'claude';
  modelInput.value        = data.model           || '';
  lmstudioPortInput.value = data.lmstudioPort    || '1234';
  updatePortRowVisibility();
});

// ── Show/hide LM Studio port field ────────────────────────────────────────

providerSelect.addEventListener('change', updatePortRowVisibility);

function updatePortRowVisibility() {
  portRow.classList.toggle('hidden', providerSelect.value !== 'lmstudio');
}

// ── Save ──────────────────────────────────────────────────────────────────

saveBtn.addEventListener('click', () => {
  const values = {
    projectPath:    projectPathInput.value.trim(),
    linkedinPdfPath: linkedinPdfInput.value.trim(),
    photoPath:      photoPathInput.value.trim(),
    provider:       providerSelect.value,
    model:          modelInput.value.trim(),
    lmstudioPort:   lmstudioPortInput.value.trim() || '1234',
  };

  if (!values.projectPath) {
    showStatus('⚠️ Informe o caminho do projeto resume-builder.', 'err');
    return;
  }
  if (!values.linkedinPdfPath) {
    showStatus('⚠️ Informe o caminho do PDF do LinkedIn.', 'err');
    return;
  }

  chrome.storage.local.set(values, () => {
    showStatus('✅ Configurações salvas.', 'ok');
  });
});

// ── Test connection ───────────────────────────────────────────────────────

testBtn.addEventListener('click', () => {
  showStatus('Conectando ao host nativo…', 'info');

  // sendNativeMessage is one-shot (no port). It wakes the service worker internally.
  chrome.runtime.sendNativeMessage(
    'com.resumebuilder.host',
    { action: 'ping' },
    (response) => {
      if (chrome.runtime.lastError) {
        const err = chrome.runtime.lastError.message || 'erro desconhecido';
        showStatus(`❌ Host não encontrado: ${err}\n\nExecute: ./install.sh <extension-id>`, 'err');
        return;
      }
      showStatus(
        `✅ Host OK — Node ${response.nodeVersion} | claude em: ${response.claudePath}`,
        'ok'
      );
    }
  );
});

// ── Status helper ─────────────────────────────────────────────────────────

function showStatus(msg, type) {
  statusEl.textContent = msg;
  statusEl.className = type; // 'ok' | 'err' | 'info'
}
