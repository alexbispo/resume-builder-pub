# Resume Builder — Chrome Extension

Generates ATS-optimized resumes (EU/Spanish + English) directly from job postings on any website.  
Everything runs **locally on your machine** via Claude Code — no cloud API calls, no servers.

## Architecture

```
Browser selection
  → content.js floating button / context menu
    → background.js (service worker)
      → Native Messaging → native-host/host.js (Node.js)
        → claude -p ... --cwd resume-builder/
          → job-extractor → profile-parser → resume-optimizer
          → resume-renderer-eu → resume-renderer-us
          → output/resume_eu_es.pdf + output/resume_us_en.pdf
        → copy PDFs to ~/Downloads/
      ← progress toasts in the page
```

## Prerequisites

| Tool | Purpose | Install |
|------|---------|---------|
| **Claude Code** | Runs the resume pipeline | `npm install -g @anthropic-ai/claude-code` or https://claude.ai/code |
| **Node.js 18+** | Runs the native host | https://nodejs.org |
| **Python 3.10+** | Renders PDFs (WeasyPrint) | https://python.org |
| **Pango / Cairo** | WeasyPrint system deps (macOS) | `brew install pango` |

For Claude provider: run `claude login` or set `ANTHROPIC_API_KEY`.  
For Ollama: have Ollama running with your chosen model pulled.  
For LM Studio: have LM Studio running with a model loaded on a local port.

## Installation

### Step 1 — Load the extension

1. Open Chrome → `chrome://extensions`
2. Enable **Developer Mode** (top-right toggle)
3. Click **Load unpacked** → select the `chrome-extension/` folder
4. Note the **Extension ID** shown under the extension name (e.g. `abcdefghijklmnopqrstuvwxyz123456`)

### Step 2 — Register the native host

```bash
cd chrome-extension/
./install.sh <your-extension-id>
```

This copies the native host manifest to  
`~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.resumebuilder.host.json`.

### Step 3 — Configure the extension

1. Click the 📄 icon in the Chrome toolbar → **⚙️ Configurações**
2. Fill in:
   - **Caminho do projeto** — absolute path to the `resume-builder/` directory  
     (e.g. `/Users/you/Projetos/resume-builder`)
   - **Caminho do PDF do LinkedIn** — absolute path to your LinkedIn export PDF
   - **Foto** (optional) — absolute path to a portrait photo (JPG/PNG)
   - **Provedor** — Claude / Ollama / LM Studio
   - **Modelo** — leave blank for default, or specify (e.g. `claude-sonnet-4-5`, `llama3`)
3. Click **Salvar configurações**
4. Click **🔌 Testar conexão** — you should see `✅ Host OK`

## Usage

1. Go to any job posting page
2. **Select the job description text** (≥ 50 characters)
3. A **"📄 Gerar currículo"** button appears below the selection — click it  
   *(or right-click → "Gerar currículo para esta vaga")*
4. A blue toast appears: _"Gerando… (isso roda no seu Claude Code local)"_
5. The pipeline runs (5–15 min depending on model). Progress updates appear in the toast.
6. When done: _"✅ Pronto — salvo em Downloads: resume_eu_es.pdf, resume_us_en.pdf"_
7. Find your PDFs in `~/Downloads/`

## Provider Configuration

### Claude (default)

Uses your existing `claude login` session or `ANTHROPIC_API_KEY`.  
No extra configuration needed.

### Ollama

1. Start Ollama: `ollama serve`
2. Pull a model: `ollama pull llama3`
3. In Options: select **Ollama**, set model to `llama3`

The host sets `ANTHROPIC_BASE_URL=http://localhost:11434` and dummy auth tokens automatically.

### LM Studio

1. Start LM Studio and load a model
2. Enable the local API server (Settings → Local Server)
3. In Options: select **LM Studio**, set port (default 1234), set model name

## Troubleshooting

### "Host nativo não instalado"

Run `./install.sh <extension-id>` from the `chrome-extension/` directory.  
Make sure the Extension ID matches the one in `chrome://extensions`.

### "claude não encontrado"

Verify Claude Code is installed:
```bash
which claude
claude --version
```
If not found, install it and re-open Chrome (Chrome inherits the PATH at launch time,  
not when the host is invoked).  
You can also hard-code the path in `native-host/host.js` via the `CLAUDE_PATH` env var  
or by editing the `CLAUDE_PATH` constant at the top of the file.

### "claude encerrou com código 1"

Check your authentication:
```bash
claude auth status
# or
echo $ANTHROPIC_API_KEY
```
Then run the pipeline manually to see the full error:
```bash
cd /path/to/resume-builder
claude -p "Use the job-extractor skill on jobs_desc/01.txt"
```

### Button not appearing

- Make sure you selected **at least 50 characters** of text
- Check that the extension is enabled in `chrome://extensions`
- Reload the page after installing the extension for the first time

### PDFs not found in Downloads

- Check that `output/resume_eu_es.pdf` exists in the resume-builder project after a run
- Verify the **project path** in Options points to the directory containing `.claude/skills/`
- Look at the extension's service worker logs:  
  `chrome://extensions` → Resume Builder → **Service Worker** (Inspect)

### WeasyPrint / PDF rendering errors

Install system dependencies on macOS:
```bash
brew install pango
```
On first run, the pipeline auto-creates a `.venv` and installs Python deps  
(`pdfplumber`, `weasyprint`, `Jinja2`, `Pillow`) — this takes a minute.

## File Structure

```
chrome-extension/
├── manifest.json          # MV3 extension manifest
├── background.js          # Service worker — owns native messaging port
├── content.js             # Floating button + toast notifications
├── content.css            # Styles for button and toast
├── options.html/js        # Settings page
├── popup.html/js          # Toolbar popup (shortcut to settings)
├── generate-icons.js      # One-time script to generate PNG icons
├── icons/                 # Extension icons (16/48/128 px)
├── native-host/
│   ├── host.js            # Node.js native messaging host
│   ├── com.resumebuilder.host.json  # Host manifest template
│   └── package.json
├── install.sh             # Registers native host on macOS
└── uninstall.sh           # Removes native host registration
```
