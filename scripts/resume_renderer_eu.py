"""
resume_renderer_eu.py
Renders EU/Spanish resume content to a styled A4 PDF using WeasyPrint.
Zero AI — pure layout engine. Claude Code prepares the content JSON.

Usage:
    python scripts/resume_renderer_eu.py --content output/eu_content.json --output output/resume_eu_es.pdf
    python scripts/resume_renderer_eu.py --content output/eu_content.json --output output/resume_eu_es.pdf --photo /path/to/photo.jpg
    python scripts/resume_renderer_eu.py --content output/eu_content.json --output output/resume_eu_es.pdf --no-photo
"""
import argparse
import base64
import io
import json
import sys
from pathlib import Path

from jinja2 import Template
from PIL import Image
from weasyprint import HTML


# ─────────────────────────────────────────────────────────────────────────────
# PHOTO HANDLING
# ─────────────────────────────────────────────────────────────────────────────

def load_photo_as_base64(photo_path: str, width: int = 80, height: int = 95) -> str | None:
    """
    Load a user photo, crop to portrait ratio, return base64 data URI.
    Returns None if loading fails (falls back to placeholder).
    """
    try:
        img = Image.open(photo_path).convert("RGB")

        # Smart crop to portrait ratio (center crop)
        target_ratio = width / height
        img_ratio = img.width / img.height

        if img_ratio > target_ratio:
            # Image is wider than needed — crop sides
            new_width = int(img.height * target_ratio)
            left = (img.width - new_width) // 2
            img = img.crop((left, 0, left + new_width, img.height))
        else:
            # Image is taller than needed — crop top/bottom
            new_height = int(img.width / target_ratio)
            top = (img.height - new_height) // 2
            img = img.crop((0, top, img.width, top + new_height))

        img = img.resize((width * 3, height * 3), Image.LANCZOS)  # 3× for print quality

        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=92)
        b64 = base64.b64encode(buf.getvalue()).decode()
        return f"data:image/jpeg;base64,{b64}"

    except Exception as e:
        print(f"  ⚠️  Could not load photo ({e}) — using placeholder instead.")
        return None


# ─────────────────────────────────────────────────────────────────────────────
# HTML TEMPLATE
# ─────────────────────────────────────────────────────────────────────────────

EU_TEMPLATE = """<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
  @page { size: A4; margin: 1.8cm 1.5cm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: 9.5pt;
    color: #2d2d2d;
    line-height: 1.45;
  }

  /* ── HEADER ─────────────────────────────────────── */
  .header {
    display: flex;
    align-items: center;
    margin-bottom: 18px;
    padding-bottom: 14px;
    border-bottom: 2.5px solid #1a5276;
  }
  .photo-area {
    width: 80px;
    height: 95px;
    border-radius: 4px;
    flex-shrink: 0;
    margin-right: 18px;
    overflow: hidden;
  }
  .photo-area img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 4px;
  }
  .photo-placeholder {
    width: 80px;
    height: 95px;
    border-radius: 4px;
    background: #d6eaf8;
    border: 1px dashed #7fb3d3;
    flex-shrink: 0;
    margin-right: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 7pt;
    color: #7fb3d3;
    text-align: center;
    line-height: 1.4;
  }
  .header-info { flex: 1; }
  .name { font-size: 18pt; font-weight: 700; color: #1a5276; letter-spacing: -0.3px; }
  .job-title-header { font-size: 10.5pt; color: #2980b9; margin-top: 3px; font-weight: 500; }
  .contacts { margin-top: 8px; font-size: 8.5pt; color: #555; }
  .contact-item { margin-right: 14px; }

  /* ── SECTION ─────────────────────────────────────── */
  .section { margin-bottom: 16px; }
  .section-title {
    font-size: 8.5pt;
    font-weight: 700;
    color: white;
    background: #1a5276;
    padding: 3px 8px;
    text-transform: uppercase;
    letter-spacing: 0.9px;
    margin-bottom: 8px;
  }

  /* ── SUMMARY ──────────────────────────────────────── */
  .summary-text { font-size: 9.5pt; color: #333; font-style: italic; line-height: 1.5; }

  /* ── EXPERIENCE ───────────────────────────────────── */
  .exp-entry { margin-bottom: 12px; }
  .exp-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px; }
  .exp-title { font-weight: 700; font-size: 9.5pt; }
  .exp-company { font-weight: 500; color: #2980b9; }
  .exp-period { font-size: 8.5pt; color: #777; white-space: nowrap; }
  .exp-location { font-size: 8.5pt; color: #888; }
  .exp-bullets { margin-top: 4px; padding-left: 14px; list-style: disc; }
  .exp-bullets li { margin-bottom: 2px; font-size: 9pt; }
  .tech-tags { margin-top: 5px; }
  .tech-tag {
    display: inline-block;
    background: #eaf4fb;
    border: 1px solid #aed6f1;
    border-radius: 3px;
    padding: 1px 5px;
    font-size: 7.5pt;
    color: #1a5276;
    margin-right: 4px;
    margin-top: 2px;
  }

  /* ── TWO COLUMN ───────────────────────────────────── */
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }

  /* ── EDUCATION ────────────────────────────────────── */
  .edu-entry { margin-bottom: 9px; }
  .edu-degree { font-weight: 700; font-size: 9.5pt; }
  .edu-institution { color: #2980b9; font-size: 9pt; }
  .edu-period { font-size: 8.5pt; color: #777; }
  .edu-highlights { font-size: 8.5pt; color: #555; margin-top: 1px; }

  /* ── SKILLS ───────────────────────────────────────── */
  .skill-group { margin-bottom: 8px; }
  .skill-label { font-size: 8pt; font-weight: 700; color: #555; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 2px; }
  .skill-items { font-size: 9pt; color: #333; }

  /* ── LANGUAGES ────────────────────────────────────── */
  .lang-entry {
    display: flex;
    justify-content: space-between;
    font-size: 9pt;
    margin-bottom: 3px;
    padding-bottom: 2px;
    border-bottom: 1px dotted #ddd;
  }
  .lang-name { font-weight: 500; }
  .lang-level { color: #2980b9; font-weight: 600; font-size: 8.5pt; }

  /* ── CERTIFICATIONS ───────────────────────────────── */
  .cert-entry { font-size: 9pt; margin-bottom: 4px; }
</style>
</head>
<body>

<!-- HEADER -->
<div class="header">
  {% if photo_data_uri %}
  <div class="photo-area">
    <img src="{{ photo_data_uri }}" alt="{{ photo_alt_text }}">
  </div>
  {% elif include_photo %}
  <div class="photo-placeholder">
    {{ photo_placeholder_title }}<br>{{ photo_placeholder_subtitle }}<br><span style="font-size:6.5pt;">({{ photo_placeholder_optional }})</span>
  </div>
  {% endif %}
  <div class="header-info">
    <div class="name">{{ personal.full_name }}</div>
    <div class="job-title-header">{{ job_title }}</div>
    <div class="contacts">
      {% if personal.email %}<span class="contact-item">&#9993; {{ personal.email }}</span>{% endif %}
      {% if personal.phone %}<span class="contact-item">&#9742; {{ personal.phone }}</span>{% endif %}
      {% if personal.location %}<span class="contact-item">&#128205; {{ personal.location }}</span>{% endif %}
      {% if personal.github_url %}<span class="contact-item">&#9729; {{ personal.github_url }}</span>{% endif %}
      {% if personal.linkedin_url %}<span class="contact-item">in {{ personal.linkedin_url }}</span>{% endif %}
      {% if personal.nationality %}<span class="contact-item">&#127760; {{ personal.nationality }}</span>{% endif %}
    </div>
  </div>
</div>

<!-- RESUMEN PROFESIONAL -->
{% if summary %}
<div class="section">
  <div class="section-title">{{ section_profile }}</div>
  <div class="summary-text">{{ summary }}</div>
</div>
{% endif %}

<!-- EXPERIENCIA -->
{% if experience %}
<div class="section">
  <div class="section-title">{{ section_experience }}</div>
  {% for exp in experience %}
  <div class="exp-entry">
    <div class="exp-header">
      <div>
        <span class="exp-title">{{ exp.title }}</span>
        &mdash;
        <span class="exp-company">{{ exp.company }}</span>
        {% if exp.location %}
          <span style="color:#aaa"> · </span>
          <span class="exp-location">{{ exp.location }}</span>
        {% endif %}
      </div>
      <span class="exp-period">{{ exp.period }}</span>
    </div>
    {% if exp.bullets %}
    <ul class="exp-bullets">
      {% for bullet in exp.bullets %}<li>{{ bullet }}</li>{% endfor %}
    </ul>
    {% endif %}
    {% if exp.technologies %}
    <div class="tech-tags">
      {% for tech in exp.technologies %}<span class="tech-tag">{{ tech }}</span>{% endfor %}
    </div>
    {% endif %}
  </div>
  {% endfor %}
</div>
{% endif %}

<!-- TWO-COLUMN: Educación + Competencias -->
<div class="two-col">
  <div>
    {% if education %}
    <div class="section">
      <div class="section-title">{{ section_education }}</div>
      {% for edu in education %}
      <div class="edu-entry">
        <div class="edu-degree">{{ edu.degree }} {{ education_connector }} {{ edu.field }}</div>
        <div class="edu-institution">{{ edu.institution }}</div>
        <div class="edu-period">{{ edu.period }}</div>
        {% if edu.highlights %}<div class="edu-highlights">{{ edu.highlights }}</div>{% endif %}
      </div>
      {% endfor %}
    </div>
    {% endif %}

    {% if skills.certifications %}
    <div class="section">
      <div class="section-title">{{ section_certifications }}</div>
      {% for cert in skills.certifications %}
      <div class="cert-entry">&#9658; {{ cert }}</div>
      {% endfor %}
    </div>
    {% endif %}
  </div>

  <div>
    <div class="section">
      <div class="section-title">{{ section_skills }}</div>
      {% if skills.technical %}
      <div class="skill-group">
        <div class="skill-label">{{ section_technical_skills }}</div>
        <div class="skill-items">{{ skills.technical | join(', ') }}</div>
      </div>
      {% endif %}
      {% if skills.soft %}
      <div class="skill-group">
        <div class="skill-label">{{ section_soft_skills }}</div>
        <div class="skill-items">{{ skills.soft | join(', ') }}</div>
      </div>
      {% endif %}
    </div>

    {% if skills.languages %}
    <div class="section">
      <div class="section-title">{{ section_languages }}</div>
      {% for lang in skills.languages %}
      <div class="lang-entry">
        <span class="lang-name">{{ lang.language }}</span>
        <span class="lang-level">{{ lang.level }}</span>
      </div>
      {% endfor %}
    </div>
    {% endif %}
  </div>
</div>

</body>
</html>"""


# ─────────────────────────────────────────────────────────────────────────────
# MAIN RENDER FUNCTION
# ─────────────────────────────────────────────────────────────────────────────

def render(content: dict, output_path: str, photo_path: str | None = None) -> None:
    # Inject job_title fallback
    if not content.get("job_title"):
        exp = content.get("experience", [])
        content["job_title"] = exp[0]["title"] if exp else "Profesional"

    language = content.get("language", "es")
    if language == "en":
        content.update({
            "section_profile": "Professional Profile",
            "section_experience": "Professional Experience",
            "section_education": "Education",
            "section_certifications": "Certifications",
            "section_skills": "Skills",
            "section_technical_skills": "Technical Skills",
            "section_soft_skills": "Soft Skills",
            "section_languages": "Languages",
            "education_connector": "in",
            "photo_alt_text": "Professional photo",
            "photo_placeholder_title": "Professional",
            "photo_placeholder_subtitle": "Photo",
            "photo_placeholder_optional": "optional",
        })
    else:
        content.update({
            "section_profile": "Perfil Profesional",
            "section_experience": "Experiencia Profesional",
            "section_education": "Formación Académica",
            "section_certifications": "Certificaciones",
            "section_skills": "Competencias",
            "section_technical_skills": "Habilidades Técnicas",
            "section_soft_skills": "Competencias Personales",
            "section_languages": "Idiomas",
            "education_connector": "en",
            "photo_alt_text": "Foto profesional",
            "photo_placeholder_title": "Foto",
            "photo_placeholder_subtitle": "Profesional",
            "photo_placeholder_optional": "opcional",
        })

    # Handle photo
    photo_data_uri = None
    if photo_path:
        photo_data_uri = load_photo_as_base64(photo_path)

    content["photo_data_uri"] = photo_data_uri

    template = Template(EU_TEMPLATE)
    html = template.render(**content)

    # Save debug HTML
    debug_path = output_path.replace(".pdf", "_debug.html")
    Path(debug_path).write_text(html, encoding="utf-8")

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    HTML(string=html).write_pdf(output_path)

    photo_status = "embedded" if photo_data_uri else ("placeholder" if content.get("include_photo") else "none")
    label = "English resume" if language == "en" else "EU/Spanish resume"
    print(f"✅ {label} → {output_path}")
    print(f"   Photo  : {photo_status}")
    print(f"   Debug  : {debug_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Render EU/Spanish resume to A4 PDF")
    parser.add_argument("--content", required=True, help="Path to eu_content.json")
    parser.add_argument("--output", required=True, help="Output PDF path")
    photo_group = parser.add_mutually_exclusive_group()
    photo_group.add_argument("--photo", help="Path to user photo (JPG or PNG)")
    photo_group.add_argument("--no-photo", action="store_true", help="Skip photo (show placeholder)")
    args = parser.parse_args()

    with open(args.content, encoding="utf-8") as f:
        content = json.load(f)

    photo_path = args.photo if not args.no_photo else None
    render(content, args.output, photo_path)


if __name__ == "__main__":
    main()
