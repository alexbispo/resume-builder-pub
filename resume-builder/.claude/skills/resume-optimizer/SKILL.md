---
name: resume-optimizer
description: >
  Optimize a candidate's profile for a specific job posting. Produces ATS-optimized
  resume content tailored for the EU/Spanish market. Use after job-extractor and
  profile-parser have saved their JSON outputs. Run BEFORE resume-renderer-eu.
---

# SKILL: resume-optimizer

## What You Are Doing
You are Claude Code. You do all the reasoning — keyword matching, content rewriting,
relevance scoring, ATS optimization. No scripts, no API calls.

## Rule — Always Include Current Position

Before applying the relevance filter, identify the experience entry where
`end_date` is "Present". This entry is ALWAYS included in the final resume,
regardless of its relevance score. It can never be dropped by the top-5 filter.

If the current position scores low in relevance, still include it — but place it
first (chronological order takes priority over relevance score for the current role).
Rewrite its bullets to surface any overlap with the job requirements, even indirect ones.

## Rule — Merge Consecutive Experiences at the Same Company

Before scoring relevance, scan the experience list for consecutive entries at the
same company that represent a progression (promotion, role change, title upgrade).

If merging makes the combined entry a better fit for the target job than the
individual entries separately, merge them into a single experience block:

- Use the title that best matches the job description
  (e.g. if job is for "Software Engineer", use "Senior Software Engineer" not "Tech Lead")
- Set `start_date` from the earliest entry and `end_date` from the most recent
- Recalculate `duration_months` as the sum of both
- Merge the bullets from both entries, keeping the most relevant ones
- Merge the technologies lists, deduplicating
- Add a subtle scope note in one bullet if the progression adds credibility
  (e.g. "Promovido a Tech Lead tras X meses por...")

Only merge when ALL of these are true:
- Both entries are at the exact same company
- The merged title is genuinely a better match for the job description than the higher title

## Step 1 — Load Inputs

Read both files using the Read tool:
- `output/job_data.json`
- `output/profile_data.json`

If either is missing, tell the user to run `job-extractor` and `profile-parser` first.

## Step 2 — Score Experience Relevance

For each experience entry, compute a relevance score (0–100):
- +15 per required skill found in that entry's technologies or description
- +5 per ATS keyword found in description text
- +20 bonus if `end_date` is "Present"

Sort experience entries by score descending. Keep the top 5 most relevant.

## Step 3 — Produce EU/Spanish Optimized Content

Write ALL content in **Spanish (Spain)**, formal register, impersonal forms.
Apply these ATS rules strictly:

**Must-have rules:**
1. Every `required_skill` from job_data must appear at least once in the resume
2. Mirror ATS keywords with exact same wording as the job posting
   (keep technical terms in English even in a Spanish resume — e.g. "Python", "Docker")
3. Start every bullet with an action infinitive: *Desarrollar, Implementar, Liderar,
   Diseñar, Optimizar, Automatizar, Gestionar, Reducir, Incrementar, Coordinar*
4. Quantify achievements — add estimated numbers if not present, flagged with `~`
   (e.g. "Reducir el tiempo de despliegue en ~40%")
5. Summary: 3–4 sentences tailored to THIS specific job, in Spanish

**European format rules:**
- Include nationality and location (work permit clarity for EU employers)
- Include language levels in CEFR scale (A1–C2)
- Photo placeholder flag: `"include_photo": true` (user may optionally provide a photo)
- Bullets reference job keywords naturally in context

Produce this exact JSON structure:

```json
{
  "language": "es",
  "format": "eu",
  "job_title": "most recent relevant title translated to Spanish",
  "personal": {
    "full_name": "string",
    "email": "string or null",
    "phone": "string or null",
    "location": "string",
    "linkedin_url": "string or null",
    "github_url": "string or null",
    "nationality": "string or null"
  },
  "summary": "3-4 sentences in Spanish tailored to this role",
  "experience": [
    {
      "title": "string in Spanish",
      "company": "string",
      "location": "string",
      "period": "MM/YYYY – MM/YYYY or Actualidad",
      "bullets": ["infinitive verb bullet in Spanish, quantified"],
      "technologies": ["tech list"]
    }
  ],
  "education": [
    {
      "degree": "string in Spanish",
      "field": "string in Spanish",
      "institution": "string",
      "period": "YYYY – YYYY",
      "highlights": "string or null"
    }
  ],
  "skills": {
    "technical": ["skill1", "skill2"],
    "soft": ["competencia1"],
    "languages": [{"language": "string", "level": "CEFR label"}],
    "certifications": ["Nombre — Emisor (YYYY)"]
  },
  "include_photo": true,
  "ats_keywords_used": ["job ATS keywords successfully embedded"],
  "missing_keywords": ["job keywords NOT found anywhere in candidate profile"]
}
```

## Step 4 — ATS Gap Report

After producing the content, check `missing_keywords`.
If any exist, print:

```
⚠️  ATS Gap Report — keywords from the job NOT found in your profile:
   • <keyword 1>
   • <keyword 2>
💡 Consider adding these to your LinkedIn profile before applying.
```

## Step 5 — Inject Missing ATS Keywords Into Experience

Take every keyword from `missing_keywords` and find the experience entry where
it fits most naturally — based on industry, seniority, or technology domain.

For each missing keyword:
1. Identify the best-fit experience entry (most related context)
2. Add or rewrite ONE bullet in that entry to incorporate the keyword organically
   — never as a list dump, always woven into a real achievement sentence
3. If no experience entry is a plausible fit, move the keyword to the `skills.technical`
   list instead — never fabricate experience that isn't there
4. Remove the keyword from `missing_keywords` once embedded and add it to `ats_keywords_used`

After this step, `missing_keywords` should only contain keywords that genuinely
have zero connection to anything in the candidate's profile.

## Step 6 — ATS Exact String Match Audit

ATS systems often match keywords literally — "Project Management" and "project management"
may score differently depending on the parser. Before finalising the content:

1. Take each keyword in `ats_keywords` from job_data
2. Search the full resume content (summary + all bullets + skills) for that exact string
3. If only a paraphrase or synonym exists (e.g. "managed projects" instead of
   "Project Management"), rewrite the nearest bullet or skills entry to include
   the exact phrasing from the job description — keep both if the sentence reads naturally
4. Pay special attention to:
   - Abbreviations vs full forms: if job says "ML", make sure "ML" appears, not just "Machine Learning"
   - Hyphenation: "full-stack" vs "full stack" — mirror exactly what the job posting uses
   - Compound terms: "CI/CD", "REST API", "Node.js" — casing and punctuation must match exactly

## Step 7 — Save Output

Write the JSON to `output/eu_content.json`.

Print a summary:
```
✅ Resume optimized (EU/Spanish)
   ATS keywords embedded : <count of ats_keywords_used>
   Missing keywords      : <count> (see gap report above)
   Experience entries    : <count kept>
   Top skill matches     : <top 3 required_skills found>
```
