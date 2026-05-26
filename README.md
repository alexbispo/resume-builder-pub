# AI Resume Builder

Build an ATS-focused resume from two inputs:

- a job posting (`.txt`, `.md`, or screenshot/image)
- a LinkedIn profile PDF

This repository is not a traditional standalone app. It is a small workflow for agent-driven resume generation:

- Codex or Claude Code performs the reasoning, extraction, optimization, and translation
- Python scripts handle deterministic tasks such as PDF text extraction and PDF rendering

The result is a tailored EU/Spanish resume PDF and an English version with the same layout.

## What this repo contains

- `.codex/skills/`
  Agent skills that define the workflow:
  - `job-extractor`
  - `profile-parser`
  - `resume-optimizer`
  - `resume-renderer-eu`
  - `resume-renderer-us`
- `scripts/pdf_extractor.py`
  Extracts selectable text from a LinkedIn PDF using `pdfplumber`
- `scripts/resume_renderer_eu.py`
  Renders both the Spanish and English resume PDFs from JSON content using WeasyPrint
- `jobs_desc/`
  Sample job description inputs
- `prompts.md`
  Example prompt for running the full workflow

## How it works

```text
Job posting + LinkedIn PDF
        |
        v
job-extractor        -> output/job_data.json
profile-parser       -> output/raw_profile_text.txt
                     -> output/profile_data.json
resume-optimizer     -> output/eu_content.json
resume-renderer-eu   -> output/resume_eu_es.pdf
resume-renderer-us   -> output/us_content.json
                     -> output/resume_us_en.pdf
```

The agent does the content work:

- reads the job posting
- parses the profile
- scores experience relevance
- rewrites bullets for ATS alignment
- translates the EU version to English

The scripts do not call any LLM APIs.

## Current output files

Typical generated files:

- `output/job_data.json`
- `output/raw_profile_text.txt`
- `output/profile_data.json`
- `output/eu_content.json`
- `output/us_content.json`
- `output/resume_eu_es.pdf`
- `output/resume_eu_es_debug.html`
- `output/resume_us_en.pdf`

Some skill instructions also support moving final PDFs into `resumes/` and archiving old versions into `history/`, depending on how you run the workflow.

## Requirements

You need:

- a coding agent environment that can read local files and run shell commands
  - Codex works with the included `.codex/skills`
  - Claude Code can follow the same workflow with equivalent instructions
- Python 3.10+
- system libraries required by WeasyPrint on your OS

Python packages used by the scripts:

- `pdfplumber`
- `weasyprint`
- `Jinja2`
- `Pillow`

The skills are written to reuse an existing `.venv` or create one if needed.

## Quick start

### 1. Open the repo in your coding agent

Use this repository as the working directory.

### 2. Provide your inputs

You need:

- a job posting as `.txt`, `.md`, `.png`, `.jpg`, `.jpeg`, or `.webp`
- a LinkedIn profile PDF export
- optionally, a professional photo for the EU resume

### 3. Ask the agent to run the workflow

Example prompt:

```text
Use the job-extractor, profile-parser, resume-optimizer, resume-renderer-eu, and resume-renderer-us skills to build my resume.

Inputs:
- Job description: jobs_desc/01.txt
- LinkedIn PDF: linkedin_profile.pdf
- User photo: MinhaFoto.jpeg
- Output folder: output/
```

If you do not want a photo:

```text
Use the same workflow, but render the EU resume without a photo.
```

## Input expectations

### Job posting

Supported formats:

- text or markdown
- screenshots or images

The extractor pulls:

- title, company, location, seniority, remote policy
- required and preferred skills
- ATS keywords
- responsibilities
- language requirements

### LinkedIn PDF

The parser expects a text-based PDF export, not a scanned image PDF.

If the PDF has no selectable text, `scripts/pdf_extractor.py` exits with a `SCANNED_PDF` signal and you should re-export the profile or OCR it first.

## Rendering details

`scripts/resume_renderer_eu.py` renders both language variants from JSON content:

- Spanish EU version: A4 PDF
- English version: same visual template, English content

It also writes a debug HTML file:

- `output/resume_eu_es_debug.html`

That file is useful if you want to tune spacing or typography before regenerating the PDF.

## Repository structure

```text
.
├── .codex/skills/
├── .claude/
├── jobs_desc/
├── scripts/
│   ├── pdf_extractor.py
│   └── resume_renderer_eu.py
├── prompts.md
└── README.md
```

## Known limitations

- This repo does not include a single end-user CLI that runs the full pipeline by itself
- Resume quality depends on the reasoning quality of the agent driving the workflow
- WeasyPrint may require additional OS packages depending on your environment
- The LinkedIn parser works best with clean exports that preserve text layout

## Development notes

- Generated files are ignored via `.gitignore`:
  - `.venv/`
  - `output/`
  - `resumes/`
  - `history/`
- The renderer script is deterministic and contains no AI logic
- The English resume currently reuses the same renderer/template as the EU version

## Status

This repository is best understood as a reusable agent workflow plus rendering utilities, not a polished consumer application. If you publish it, keep the positioning explicit so users know they are adopting a skill-based pipeline.
