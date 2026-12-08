import re
from dataclasses import dataclass
from decimal import Decimal

FACT_EXTRACTOR_VERSION = "rules-0.1.0"


@dataclass(frozen=True)
class CandidateFact:
    fact_key: str
    fact_type: str
    raw_value: str
    normalized_value: dict
    source_quote: str
    confidence: Decimal


def _candidate(key, kind, value, quote, normalized=None, confidence="0.70"):
    raw = value.strip(" \t:;,.")
    if not raw:
        return None
    return CandidateFact(
        fact_key=key,
        fact_type=kind,
        raw_value=raw,
        normalized_value=normalized or {"value": raw},
        source_quote=quote.strip(),
        confidence=Decimal(confidence),
    )


RULES = [
    ("registration_number", "registration_reference",
     re.compile(r"\b(?:registration\s*(?:no\.?|number)|document\s*no\.?|regn\.?\s*no\.?)\s*[:#-]?\s*([A-Z0-9./-]{3,})", re.I)),
    ("registration_date", "date",
     re.compile(r"\b(?:date\s*of\s*registration|registered\s*on|registration\s*date)\s*[:#-]?\s*([0-3]?\d[./-][01]?\d[./-](?:19|20)?\d{2})", re.I)),
    ("survey_or_gat_number", "property_identifier",
     re.compile(r"\b(?:survey\s*(?:no\.?|number)|gat\s*(?:no\.?|number)|cts\s*(?:no\.?|number)|c\.?t\.?s\.?\s*(?:no\.?|number)|plot\s*(?:no\.?|number))\s*[:#-]?\s*([A-Z0-9./-]{1,30})", re.I)),
    ("area", "area",
     re.compile(r"\b(?:area|admeasuring|admeasur(?:e|ed)|carpet\s*area|built[- ]up\s*area)\s*[:#-]?\s*([0-9,]+(?:\.\d+)?\s*(?:sq\.?\s*ft\.?|sq\.?\s*m\.?|square\s*(?:feet|metres?|meters?)|\bR\b|\bhectares?\b|\bacres?\b))", re.I)),
    ("consideration_amount", "monetary_amount",
     re.compile(r"\b(?:consideration(?:\s*amount)?|sale\s*price|purchase\s*price)\s*[:#-]?\s*(?:INR|Rs\.?|₹)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)", re.I)),
]


def extract_candidate_facts(pages):
    """Conservative labelled-field extraction; never infers owner/title."""
    found = []
    seen = set()
    for page in pages:
        for line in page["text"].splitlines():
            quote = line.strip()
            if not quote:
                continue
            for key, kind, pattern in RULES:
                match = pattern.search(quote)
                if not match:
                    continue
                value = match.group(1)
                identity = (page["page_number"], key, value.casefold(), quote)
                if identity in seen:
                    continue
                seen.add(identity)
                fact = _candidate(key, kind, value, quote)
                if fact:
                    found.append((page["page_number"], fact))
    return found
