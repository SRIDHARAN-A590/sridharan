import csv
import io
import re

def find_col(header_map, *candidates):
    """Return the first matching original header name."""
    for c in candidates:
        if c in header_map:
            return header_map[c]
    # Partial match – header *contains* one of the candidates
    for c in candidates:
        for key, original in header_map.items():
            if c in key:
                return original
    return None

def parse_csv_subjects(text: str) -> list[dict]:
    try:
        # Remove BOM if present
        if text.startswith("\ufeff"):
            text = text[1:]

        reader = csv.DictReader(io.StringIO(text))
        headers = reader.fieldnames
        print(f"Headers: {headers}")
        if not headers:
            return []

        # Normalised lookup: lowercase-stripped → original header
        header_map = {h.strip().lower().replace("_", " "): h for h in headers}
        print(f"Header Map: {header_map}")

        subject_col  = find_col(header_map, "subject", "subject name", "name", "course", "paper", "topic")
        obtained_col = find_col(header_map, "marks obtained", "obtained", "marks", "score", "scored",
                                "marks scored", "your score", "student marks", "student score")
        total_col    = find_col(header_map, "total marks", "total", "max marks", "maximum", "max",
                                "out of", "full marks", "maximum marks")
        topics_col   = find_col(header_map, "topics attempted", "topics", "questions attempted", "attempted")

        print(f"Subject Col: {subject_col}")
        print(f"Obtained Col: {obtained_col}")
        print(f"Total Col: {total_col}")

        if not subject_col:
            return []
        
        if not obtained_col:
            for key, original in header_map.items():
                if key not in (subject_col.strip().lower(),):
                    obtained_col = original
                    break
            if not obtained_col:
                return []

        subjects = []
        for row in reader:
            name = (row.get(subject_col) or "").strip()
            obtained_raw = (row.get(obtained_col) or "").strip()
            total_raw = (row.get(total_col) or "100").strip() if total_col else "100"
            topics_raw = (row.get(topics_col) or "0").strip() if topics_col else "0"

            if not name or not obtained_raw:
                continue
            try:
                obtained_val = float(obtained_raw)
                total_val = float(total_raw) if total_raw else 100
                topics_val = int(float(topics_raw)) if topics_raw else 0
                if total_val <= 0:
                    total_val = 100
                subjects.append({
                    "name": name,
                    "obtained": obtained_val,
                    "total": total_val,
                    "topics": topics_val
                })
            except ValueError:
                continue

        return subjects

    except Exception as e:
        print(f"[CSV Parse] Could not parse CSV: {e}")
        return []

sample_csv = """Subject,Marks Obtained,Total Marks,Topics Attempted
Physics,58,100,6
Chemistry,72,100,5
Biology,88,100,8
Mathematics,45,100,4
English,82,100,7"""

results = parse_csv_subjects(sample_csv)
print(f"Results: {results}")
