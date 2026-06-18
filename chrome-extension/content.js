// Content script injected into every page.
// Shows a floating "Gerar currículo" button when the user selects ≥50 chars of text,
// and a fixed toast in the bottom-right corner to relay generation progress.
'use strict';

let floatingBtn = null;
let toastEl = null;

// ── Floating button ────────────────────────────────────────────────────────

document.addEventListener('mouseup', () => {
  const sel = window.getSelection();
  const text = sel ? sel.toString().trim() : '';

  if (text.length < 50) {
    removeBtn();
    return;
  }

  try {
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    showBtn(rect, text);
  } catch (_) {
    removeBtn();
  }
});

// Hide the button when the user clicks elsewhere
document.addEventListener('mousedown', (e) => {
  if (floatingBtn && !floatingBtn.contains(e.target)) removeBtn();
});

function showBtn(rect, selectedText) {
  removeBtn();

  floatingBtn = document.createElement('button');
  floatingBtn.className = 'rb-floating-btn';
  floatingBtn.textContent = '📄 Gerar currículo';

  // Position below the selection, accounting for page scroll
  floatingBtn.style.top = `${rect.bottom + window.scrollY + 8}px`;
  floatingBtn.style.left = `${Math.max(rect.left + window.scrollX, 8)}px`;

  floatingBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    removeBtn();

    showToast('Gerando… (isso roda no seu Claude Code local)', 'progress');

    chrome.runtime.sendMessage(
      { type: 'GENERATE', jobText: selectedText, sourceUrl: location.href },
      () => {
        // Ignore chrome.runtime.lastError — background may not be awake yet;
        // the toast will update when messages arrive.
        void chrome.runtime.lastError;
      }
    );
  });

  document.body.appendChild(floatingBtn);
}

function removeBtn() {
  if (floatingBtn) {
    floatingBtn.remove();
    floatingBtn = null;
  }
}

// ── Toast notifications ────────────────────────────────────────────────────

function showToast(message, state) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'rb-toast';
    // Dismiss on click
    toastEl.addEventListener('click', () => {
      toastEl.remove();
      toastEl = null;
    });
    document.body.appendChild(toastEl);
  }

  // Reset any pending auto-dismiss timer
  if (toastEl._dismissTimer) {
    clearTimeout(toastEl._dismissTimer);
    toastEl._dismissTimer = null;
  }

  toastEl.className = `rb-toast rb-toast--${state}`;
  toastEl.textContent = message;

  if (state === 'success') {
    toastEl._dismissTimer = setTimeout(() => {
      if (toastEl) { toastEl.remove(); toastEl = null; }
    }, 6000);
  }
}

// ── Messages from background ───────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'TOAST_PROGRESS') {
    showToast(msg.message, 'progress');
  } else if (msg.type === 'TOAST_SUCCESS') {
    showToast(msg.message, 'success');
  } else if (msg.type === 'TOAST_ERROR') {
    showToast(`❌ ${msg.message}`, 'error');
  }
});
