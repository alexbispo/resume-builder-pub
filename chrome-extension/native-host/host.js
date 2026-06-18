#!/usr/bin/env node
// Native Messaging host for Resume Builder Chrome Extension.
// Chrome communicates via stdin/stdout using a 4-byte little-endian length prefix
// followed by a UTF-8 JSON payload. All debug output MUST go to stderr — any stray
// bytes on stdout corrupt the protocol and crash the extension.
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

// Resolve claude binary: Chrome launches the host with a minimal PATH that
// typically does not include ~/.local/bin. Allow override via env var.
const CLAUDE_PATH = process.env.CLAUDE_PATH || '/Users/alexbispo/.local/bin/claude';

// ── Native Messaging protocol ──────────────────────────────────────────────

// Accumulate stdin bytes and dispatch complete messages.
let inputBuffer = Buffer.alloc(0);

process.stdin.resume();
process.stdin.on('data', (chunk) => {
  inputBuffer = Buffer.concat([inputBuffer, chunk]);
  while (true) {
    if (inputBuffer.length < 4) break;
    const msgLen = inputBuffer.readUInt32LE(0);
    if (inputBuffer.length < 4 + msgLen) break;
    const msgBytes = inputBuffer.slice(4, 4 + msgLen);
    inputBuffer = inputBuffer.slice(4 + msgLen);
    let msg;
    try {
      msg = JSON.parse(msgBytes.toString('utf8'));
    } catch (e) {
      process.stderr.write(`[host] Failed to parse message: ${e.message}\n`);
      continue;
    }
    handleMessage(msg);
  }
});

process.stdin.on('end', () => process.exit(0));

function sendMessage(obj) {
  const json = JSON.stringify(obj);
  const len = Buffer.byteLength(json, 'utf8');
  const header = Buffer.allocUnsafe(4);
  header.writeUInt32LE(len, 0);
  process.stdout.write(Buffer.concat([header, Buffer.from(json, 'utf8')]));
}

// ── Message dispatcher ─────────────────────────────────────────────────────

function handleMessage(msg) {
  process.stderr.write(`[host] action=${msg.action}\n`);
  if (msg.action === 'ping') {
    handlePing();
  } else if (msg.action === 'generate') {
    handleGenerate(msg).catch((err) => {
      process.stderr.write(`[host] Unhandled error: ${err.stack}\n`);
      sendMessage({ type: 'error', message: err.message });
    });
  } else {
    sendMessage({ type: 'error', message: `Unknown action: ${msg.action}` });
  }
}

// ── Ping handler (used by Options "Testar conexão") ────────────────────────

function handlePing() {
  sendMessage({ type: 'pong', nodeVersion: process.version, claudePath: CLAUDE_PATH });
  // One-shot: exit so Chrome releases the connection.
  process.exit(0);
}

// ── Generate handler ───────────────────────────────────────────────────────

async function handleGenerate(msg) {
  const { jobText, provider, model, lmstudioPort, linkedinPdfPath, photoPath, projectPath } = msg;

  if (!projectPath || !linkedinPdfPath) {
    sendMessage({ type: 'error', message: 'Configuração incompleta. Defina o caminho do projeto e do PDF do LinkedIn nas Opções.' });
    return;
  }

  // Write job text to a file to avoid shell-escaping issues when passing as -p argument.
  // Multi-KB strings with quotes, dollar signs, backticks all break inline arg passing.
  const outputDir = path.join(projectPath, 'output');
  try {
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(path.join(outputDir, 'job_input.txt'), jobText, 'utf8');
  } catch (err) {
    sendMessage({ type: 'error', message: `Não foi possível escrever job_input.txt: ${err.message}` });
    return;
  }

  const prompt = buildPrompt(linkedinPdfPath, photoPath);
  const env = buildEnv(provider, model, lmstudioPort);

  process.stderr.write(`[host] Spawning claude at ${CLAUDE_PATH}\n`);
  process.stderr.write(`[host] cwd=${projectPath}\n`);
  process.stderr.write(`[host] provider=${provider} model=${model}\n`);

  let proc;
  try {
    proc = spawn(
      CLAUDE_PATH,
      [
        '-p', prompt,
        '--output-format', 'stream-json',
        '--allowedTools', 'Read,Write,Bash',
        '--permission-mode', 'acceptEdits',
        '--cwd', projectPath,
      ],
      { env, cwd: projectPath }
    );
  } catch (err) {
    if (err.code === 'ENOENT') {
      sendMessage({ type: 'error', message: `claude não encontrado em ${CLAUDE_PATH}. Instale em https://claude.ai/code e tente novamente.` });
    } else {
      sendMessage({ type: 'error', message: `Erro ao iniciar claude: ${err.message}` });
    }
    return;
  }

  // stream-json emits one JSON object per line. Parse each line and relay assistant
  // text events as progress toasts so the user sees what Claude is doing in real time.
  let lineBuffer = '';
  proc.stdout.on('data', (chunk) => {
    lineBuffer += chunk.toString('utf8');
    const lines = lineBuffer.split('\n');
    lineBuffer = lines.pop(); // keep the incomplete trailing line

    for (const line of lines) {
      if (!line.trim()) continue;
      let event;
      try {
        event = JSON.parse(line);
      } catch {
        continue; // skip malformed lines
      }

      if (event.type === 'assistant' && Array.isArray(event.message?.content)) {
        const text = event.message.content
          .filter((b) => b.type === 'text')
          .map((b) => b.text)
          .join('');
        if (text.trim()) {
          // Send only the last 200 chars to keep the toast readable
          const snippet = text.length > 200 ? '…' + text.slice(-200) : text;
          sendMessage({ type: 'progress', text: snippet });
        }
      }

      if (event.type === 'system' && event.subtype === 'init') {
        sendMessage({ type: 'progress', text: 'Claude Code iniciado — executando pipeline de currículo…' });
      }
    }
  });

  proc.stderr.on('data', (chunk) => {
    process.stderr.write('[claude] ' + chunk.toString());
  });

  proc.on('error', (err) => {
    if (err.code === 'ENOENT') {
      sendMessage({ type: 'error', message: `claude não encontrado em ${CLAUDE_PATH}. Instale em https://claude.ai/code` });
    } else {
      sendMessage({ type: 'error', message: `Erro ao executar claude: ${err.message}` });
    }
  });

  proc.on('close', (code) => {
    process.stderr.write(`[host] claude exited with code ${code}\n`);
    if (code !== 0) {
      sendMessage({ type: 'error', message: `claude encerrou com código ${code}. Verifique se está autenticado com 'claude auth status'.` });
      return;
    }

    // Copy the two PDFs from output/ to ~/Downloads/
    const downloads = path.join(os.homedir(), 'Downloads');
    const pdfNames = ['resume_eu_es.pdf', 'resume_us_en.pdf'];
    const copiedFiles = [];
    const missing = [];

    for (const name of pdfNames) {
      const src = path.join(projectPath, 'output', name);
      if (fs.existsSync(src)) {
        const dst = path.join(downloads, name);
        try {
          fs.copyFileSync(src, dst);
          copiedFiles.push(dst);
          process.stderr.write(`[host] Copied ${src} → ${dst}\n`);
        } catch (err) {
          process.stderr.write(`[host] Failed to copy ${src}: ${err.message}\n`);
          missing.push(name);
        }
      } else {
        process.stderr.write(`[host] PDF not found: ${src}\n`);
        missing.push(name);
      }
    }

    if (copiedFiles.length === 0) {
      sendMessage({ type: 'error', message: `PDFs não encontrados em ${outputDir}. Verifique os logs do Claude Code.` });
    } else {
      const msg = missing.length > 0
        ? `Parcialmente concluído — ${copiedFiles.length}/${pdfNames.length} PDFs salvos em Downloads. Faltou: ${missing.join(', ')}`
        : undefined;
      sendMessage({ type: 'done', files: copiedFiles, warning: msg });
    }
  });
}

// ── Prompt builder ─────────────────────────────────────────────────────────

function buildPrompt(linkedinPdfPath, photoPath) {
  // This prompt mirrors the format in resume-builder/prompts.md exactly, so that
  // Claude Code correctly dispatches to the five skills in sequence.
  const photoLine = photoPath && photoPath.trim()
    ? `- User photo: ${photoPath.trim()}`
    : '';

  return `Use the job-extractor, profile-parser, resume-optimizer, resume-renderer-eu and resume-renderer-us skills to build my resume.

Inputs:
- Job description: output/job_input.txt
- LinkedIn PDF: ${linkedinPdfPath}${photoLine ? '\n' + photoLine : ''}
- Output folder: output/`;
}

// ── Environment builder ────────────────────────────────────────────────────

function buildEnv(provider, model, lmstudioPort) {
  // Always start from the host's own environment so PATH, HOME, etc. are inherited.
  const base = { ...process.env };

  if (provider === 'ollama') {
    // Ollama exposes an OpenAI-compatible endpoint. Claude Code picks it up via
    // ANTHROPIC_BASE_URL and accepts any non-empty string as the auth token.
    return {
      ...base,
      ANTHROPIC_BASE_URL: 'http://localhost:11434',
      ANTHROPIC_AUTH_TOKEN: 'ollama',
      ANTHROPIC_API_KEY: 'ollama',
      ANTHROPIC_DEFAULT_SONNET_MODEL: model || 'llama3',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: model || 'llama3',
      ANTHROPIC_DEFAULT_OPUS_MODEL: model || 'llama3',
    };
  }

  if (provider === 'lmstudio') {
    const port = lmstudioPort || '1234';
    return {
      ...base,
      ANTHROPIC_BASE_URL: `http://localhost:${port}`,
      ANTHROPIC_AUTH_TOKEN: 'lmstudio',
      ANTHROPIC_API_KEY: 'lmstudio',
      ANTHROPIC_DEFAULT_SONNET_MODEL: model || 'local-model',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: model || 'local-model',
      ANTHROPIC_DEFAULT_OPUS_MODEL: model || 'local-model',
    };
  }

  // Default: claude provider — use the existing login session (claude login / API key).
  return base;
}
