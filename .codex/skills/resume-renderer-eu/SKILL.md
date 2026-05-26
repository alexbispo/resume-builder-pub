---
name: resume-renderer-eu
description: >
  Render the EU/Spanish optimized resume content to a styled A4 PDF using WeasyPrint.
  Optionally accepts a user photo to embed in the resume header. Run after resume-optimizer
  has saved eu_content.json. Calls resume_renderer_eu.py — no AI reasoning in the script.
---

# SKILL: resume-renderer-eu

## What You Are Doing
You prepare the render call and handle the optional photo.
The Python script only does PDF layout — no AI, no API key needed.

## Step 1 — Set Up Python Environment

```bash
# Reuse existing environment or create one
if [ -d ".venv" ]; then
  source .venv/bin/activate
elif [ -d "venv" ]; then
  source venv/bin/activate
else
  python3 -m venv .venv
  source .venv/bin/activate
fi

pip install weasyprint Jinja2 Pillow --quiet
```

## Step 2 — Check for User Photo (Optional)

Ask the user (or check if they already provided a path):

> "Do you have a professional photo to include in the EU resume?
> If yes, provide the path (JPG or PNG). If not, a placeholder box will appear."

**If photo provided:**
- Validate it exists and is `.jpg`, `.jpeg`, or `.png`
- The script will embed it automatically
- Pass it via `--photo <path>` flag

**If no photo:**
- Pass `--no-photo` flag — a styled placeholder box renders instead
- The placeholder says *"Foto Profesional (opcional)"*

## Step 3 — Read eu_content.json

Read `output/eu_content.json` using the Read tool to confirm it exists and is valid.
If missing, tell the user to run `resume-optimizer` first.

## Step 4 — Run the Renderer

```bash
# With photo
python scripts/resume_renderer_eu.py \
  --content output/eu_content.json \
  --output output/resume_eu_es.pdf \
  --photo /path/to/photo.jpg

# Without photo
python scripts/resume_renderer_eu.py \
  --content output/eu_content.json \
  --output output/resume_eu_es.pdf \
  --no-photo
```

## Step 5 — Verify Output

Check that `output/resume_eu_es.pdf` was created and is non-empty.

Print:
```
✅ EU/Spanish resume rendered → output/resume_eu_es.pdf
   Format : A4, WeasyPrint
   Photo  : <embedded | placeholder>
   Debug  : output/resume_eu_es_debug.html (open in browser to tweak styles)
```

## Photo Handling Rules (inside the script)

- Photo is resized and cropped to **80×95px** portrait ratio automatically
- Accepted formats: JPG, PNG (converted to JPEG internally for embedding)
- If photo file is corrupt or unreadable, fall back to placeholder and warn the user
- Photo is embedded as base64 inside the HTML — the PDF is fully self-contained

## ATS Note
WeasyPrint produces text-selectable PDFs — every word is readable by ATS scanners.
Never place critical content inside the photo area or CSS `background-image`.
