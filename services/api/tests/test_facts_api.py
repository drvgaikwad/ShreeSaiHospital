from uuid import uuid4

from fastapi.testclient import TestClient
from app.main import app


def test_fact_routes_are_feature_flagged(monkeypatch):
    monkeypatch.setenv("ENABLE_DOCUMENT_EXTRACTION", "false")
    client = TestClient(app)
    response = client.get(f"/v1/documents/{uuid4()}/facts")
    assert response.status_code == 503
