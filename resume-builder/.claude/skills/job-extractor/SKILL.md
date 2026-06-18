---
name: job-extractor
description: >
  Extract structured job data from a job posting. Accepts either a screenshot/image
  (.png, .jpg, .webp) OR a text/markdown file (.txt, .md) containing the job description.
  Use when the user provides a job posting in any format and wants to analyze or apply for it.
  Run this BEFORE profile-parser or resume-optimizer.
---

# SKILL: job-extractor

## What You Are Doing
You are Claude Code. You do the extraction yourself — no external API calls, no scripts.
Read the input file directly and reason over it.

## Step 0a — Clean Output Directory

Before doing anything else, remove the `output/` directory if it exists:
```bash
rm -rf output/
```

## Step 0b — Archive Previous Resumes

Before doing anything else, check if a `resumes/` directory exists.
If it does, move every PDF file inside it to a `history/` directory,
renaming each file with the current timestamp so nothing is overwritten:
```bash
if [ -d "resumes" ]; then
  mkdir -p history
  for pdf in resumes/*.pdf; do
    [ -f "$pdf" ] || continue
    filename=$(basename "$pdf" .pdf)
    timestamp=$(date +"%Y%m%d_%H%M%S")
    mv "$pdf" "history/${filename}_${timestamp}.pdf"
  done
  rm -rf resumes/
fi
```

## Step 1 — Detect Input Type

Check the file extension the user provided:
- `.png`, `.jpg`, `.jpeg`, `.webp` → image screenshot → use your vision to read it
- `.txt`, `.md`, `.markdown` → text file → read it with the Read tool
- If the user pastes job description text directly → work with that text as-is

## Step 2 — Extract Job Data

Analyze the job posting content and produce a JSON object with this exact schema.
Use `null` for any field not found. Do NOT invent information.

```json
{
  "job_title": "string",
  "company": "string",
  "location": "string (city, country)",
  "remote_policy": "remote | hybrid | on-site | null",
  "seniority": "junior | mid | senior | lead | director | null",
  "industry": "string or null",
  "contract_type": "full-time | part-time | contract | freelance | null",
  "required_skills": ["hard skills explicitly required"],
  "preferred_skills": ["nice-to-have skills"],
  "ats_keywords": ["top 15 ATS keywords including synonyms and abbreviations"],
  "responsibilities": ["key responsibilities as short strings"],
  "languages_required": [{"language": "string", "level": "string or null"}],
  "salary_range": "string or null",
  "job_summary": "2-3 sentence summary in the language of the posting",
  "posting_language": "en | es | fr | de | pt | other",
  "years_experience_required": "number or null"
}
```

**ATS keyword rules:**
- Include both full terms AND abbreviations: `"Machine Learning"` AND `"ML"`
- Normalize casing: `"Python"` not `"python"`
- Pull skills from ALL sections, not just "Requirements"
- If fewer than 10 keywords found, add industry-standard synonyms

## Step 3 — Save Output

Write the JSON to `output/job_data.json` using the Write tool.

Then print a summary:
```
✅ Job extracted: <job_title> @ <company>
   Location : <location> (<remote_policy>)
   Seniority: <seniority>
   Required skills: <count>
   ATS keywords: <count>
```

## Common Input Situations

**Dark/low-contrast screenshots**: describe what you can see, extract partial data,
and flag uncertain fields with a `"_uncertain": true` sibling key.

**Multi-language postings**: preserve the original language in `job_summary`.
Downstream skills handle translation.

**Partial/cropped screenshots**: extract what is visible. Downstream skills
handle missing fields gracefully with safe defaults.

**Plain text input**: treat it exactly like a screenshot — same extraction logic.
