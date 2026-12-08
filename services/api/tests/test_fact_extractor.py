from app.fact_extractor import extract_candidate_facts


def test_extracts_labelled_property_facts_with_exact_page_quote():
    pages = [{
        "page_number": 3,
        "text": "Survey No.: 123/4A\nRegistration No. 456/2024\n"
                "Consideration Amount: Rs. 75,00,000\nArea: 1200 sq ft"
    }]
    facts = extract_candidate_facts(pages)
    by_key = {fact.fact_key: (page, fact) for page, fact in facts}
    assert set(by_key) == {
        "survey_or_gat_number", "registration_number",
        "consideration_amount", "area"
    }
    assert by_key["survey_or_gat_number"][0] == 3
    assert by_key["survey_or_gat_number"][1].raw_value == "123/4A"
    assert by_key["survey_or_gat_number"][1].source_quote == "Survey No.: 123/4A"


def test_does_not_infer_owner_from_unlabelled_names():
    pages = [{"page_number": 1, "text": "John Smith\nJane Smith\n"}]
    assert extract_candidate_facts(pages) == []


def test_duplicate_lines_are_deduplicated():
    pages = [{"page_number": 1, "text": "Survey No. 12\nSurvey No. 12\n"}]
    assert len(extract_candidate_facts(pages)) == 1
