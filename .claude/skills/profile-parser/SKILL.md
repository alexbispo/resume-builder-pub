---
name: profile-parser
description: >
  Parse a LinkedIn PDF export (or any professional profile PDF) into structured
  profile data. Use when the user provides a LinkedIn PDF or CV PDF and wants to
  extract their career history for resume generation. Run BEFORE resume-optimizer.
---

# SKILL: profile-parser

## What You Are Doing
You are Claude Code. You do the parsing and structuring yourself.
A helper script extracts raw text from the PDF — you do all the reasoning.

## Step 1 — Set Up Python Environment

Before running any script, check for an existing environment:

```bash
# Check for existing venv in current directory
if [ -d ".venv" ]; then
  echo "Using existing .venv"
  source .venv/bin/activate
elif [ -d "venv" ]; then
  echo "Using existing venv"
  source venv/bin/activate
else
  echo "Creating new .venv"
  python3 -m venv .venv
  source .venv/bin/activate
fi

# Install only what the extraction script needs
pip install pdfplumber --quiet
```

## Step 2 — Extract Raw Text from PDF

Run the extraction helper (no AI inside — pure text extraction):

```bash
python scripts/pdf_extractor.py <path_to_linkedin_pdf> output/raw_profile_text.txt
```

If the script reports `SCANNED_PDF`, the PDF has no selectable text.
In that case, tell the user: *"This appears to be a scanned PDF. Please export
your LinkedIn profile again via Settings → Data privacy → Get a copy of your data,
or use Adobe Acrobat to run OCR first."*

## Step 3 — Read and Parse the Extracted Text

Read `output/raw_profile_text.txt` using the Read tool.
Then structure it into this JSON schema. Use `null` for missing fields, `[]` for missing arrays.
Do NOT invent any information — only use what is present in the text.

```json
{
  "personal": {
    "full_name": "string",
    "email": "string or null",
    "phone": "string or null",
    "location": "string (city, country)",
    "linkedin_url": "string or null",
    "github_url": "string or null",
    "portfolio_url": "string or null",
    "nationality": "string or null"
  },
  "summary": "string or null",
  "experience": [
    {
      "title": "string",
      "company": "string",
      "location": "string or null",
      "start_date": "YYYY-MM or Present",
      "end_date": "YYYY-MM or Present",
      "duration_months": "integer or null",
      "description": ["bullet strings as written"],
      "technologies": ["tech stack extracted from bullets"]
    }
  ],
  "education": [
    {
      "degree": "string",
      "field": "string",
      "institution": "string",
      "location": "string or null",
      "start_year": "integer or null",
      "end_year": "integer or null",
      "grade": "string or null",
      "highlights": ["thesis, awards, notable projects"]
    }
  ],
  "skills": {
    "technical": ["technical skills"],
    "soft": ["soft skills"],
    "tools": ["software, platforms, frameworks"],
    "methodologies": ["Agile, Scrum, TDD, etc."]
  },
  "languages": [
    {"language": "string", "level": "Native | C2 | C1 | B2 | B1 | A2 | A1"}
  ],
  "certifications": [
    {"name": "string", "issuer": "string", "year": "integer or null", "url": "string or null"}
  ],
  "publications": [{"title": "string", "venue": "string", "year": "integer or null"}],
  "volunteer": [{"role": "string", "organization": "string", "period": "string"}],
  "awards": ["string"],
  "interests": ["string"]
}
```

**Parsing rules:**
- Sort experience newest first (most recent `end_date` first)
- For `duration_months`: calculate from start/end dates if not explicit
- For `technologies`: scan bullet text for tech keywords and list separately
- Normalize dates to `YYYY-MM` format

## Step 4 — Save Output

Write the JSON to `output/profile_data.json`.

Print a summary:
```
✅ Profile parsed: <full_name>
   Experience entries : <count>
   Technical skills   : <count>
   Languages          : <list>
   Certifications     : <count>
```

## Quality Checks
Before saving, verify:
- At least 1 experience entry exists
- `personal.full_name` is not null

If either fails, tell the user what was not found and ask them to check the PDF export.
