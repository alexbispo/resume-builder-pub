"""
pdf_extractor.py
Extracts raw text from a LinkedIn PDF export.
Zero AI — pure text extraction using pdfplumber.
Claude Code handles all reasoning after this runs.

Usage:
    python scripts/pdf_extractor.py <input.pdf> <output.txt>
"""
import sys
from pathlib import Path

import pdfplumber


def extract_text(pdf_path: str, output_path: str) -> None:
    path = Path(pdf_path)
    if not path.exists():
        print(f"ERROR: File not found: {pdf_path}", file=sys.stderr)
        sys.exit(1)
    if path.suffix.lower() != ".pdf":
        print(f"ERROR: Expected a .pdf file, got: {path.suffix}", file=sys.stderr)
        sys.exit(1)

    pages = []
    with pdfplumber.open(pdf_path) as pdf:
        for i, page in enumerate(pdf.pages):
            text = page.extract_text(layout=True)
            if text and text.strip():
                pages.append(f"[PAGE {i + 1}]\n{text}")

    if not pages:
        # Signal to Claude Code that OCR is needed
        print("SCANNED_PDF")
        sys.exit(2)

    raw_text = "\n\n--- PAGE BREAK ---\n\n".join(pages)

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(raw_text)

    char_count = len(raw_text)
    page_count = len(pages)
    print(f"OK: {page_count} pages, {char_count} characters → {output_path}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python pdf_extractor.py <input.pdf> <output.txt>")
        sys.exit(1)
    extract_text(sys.argv[1], sys.argv[2])
