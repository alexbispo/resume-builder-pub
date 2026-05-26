---
name: resume-renderer-us
description: >
  Translate the EU/Spanish resume to English while keeping the exact same visual
  format and layout. Reads eu_content.json, translates all text to English,
  then renders using the same WeasyPrint template as the EU version.
  Run after resume-renderer-eu. No API key needed — Claude Code does the translation.
---

# SKILL: resume-renderer-us

## What You Are Doing
You translate the EU resume content to English yourself, preserving the exact same
structure, layout, and design. The Python script is identical to the EU renderer —
only the content language changes.

## Step 1 — Set Up Python Environment
```bash
if [ -d ".venv" ]; then
  source .venv/bin/activate
elif [ -d "venv" ]; then
  source venv/bin/activate
else
  python3 -m venv .venv
  source .venv/bin/activate
fi

# Same dependencies as EU renderer — no new installs needed if EU already ran
pip install weasyprint Jinja2 Pillow --quiet
```

## Step 2 — Read eu_content.json

Read `output/eu_content.json` using the Read tool.
This is your only source — translate it, do not restructure it.

## Step 3 — Translate Content to English

Translate ALL Spanish text to English. Apply these rules strictly:

**What to translate:**
- `summary` → English, same length, same tone
- `job_title` → English equivalent (e.g. "Ingeniero de Software Senior" → "Senior Software Engineer")
- Every `experience[].title` → English job title
- Every `experience[].period` → keep dates as-is, translate only "Actualidad" → "Present"
- Every `experience[].bullets[]` → English, keep the same action verb style
- Every `education[].degree` and `education[].field` → English
- `education[].period` → keep as-is
- `education[].highlights` → English if present
- `skills.soft[]` → English (e.g. "Trabajo en equipo" → "Teamwork")
- `skills.certifications[]` → translate only Spanish words, keep proper nouns as-is
- Section label translations (used by the renderer):
  - "Perfil Profesional" → "Professional Profile"
  - "Experiencia Profesional" → "Professional Experience"
  - "Formación Académica" → "Education"
  - "Competencias" → "Skills"
  - "Habilidades Técnicas" → "Technical Skills"
  - "Competencias Personales" → "Soft Skills"
  - "Idiomas" → "Languages"
  - "Certificaciones" → "Certifications"

**What NOT to change:**
- Technical skills and tool names: Python, Docker, AWS, React, CI/CD — never translate these
- Company names, institution names, URLs
- `personal` fields: name, email, phone, location, URLs, nationality
- `languages[]` entries — language names and CEFR levels stay as-is
- `include_photo` flag — keep same value as EU version
- `ats_keywords_used` and `missing_keywords` — keep as-is
- The JSON structure — identical shape to eu_content.json

Produce a JSON with the exact same schema as eu_content.json, all text in English.

## Step 4 — Save Translated Content

Write the JSON to `output/us_content.json`.

## Step 5 — Run the Renderer

Use the same renderer script as the EU version, passing the translated content.
```bash
python scripts/resume_renderer_eu.py \
  --content output/us_content.json \
  --output output/resume_us_en.pdf \
  --photo /path/to/photo.jpg
```

## Step 6 — Verify Output

Check that `output/resume_us_en.pdf` was created and is non-empty.

Print:
```
✅ English resume rendered → output/resume_us_en.pdf
   Format  : A4, WeasyPrint (same layout as EU version)
   Language: English
   Photo   : <embedded | placeholder | none>
```