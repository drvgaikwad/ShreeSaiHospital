from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_capabilities_disclose_connector_status():
    response = client.get("/v1/capabilities")
    assert response.status_code == 200
    capabilities = {item["name"]: item for item in response.json()}
    assert capabilities["property_search"]["status"] == "available_when_database_configured"
    assert "no live land-record connector" in capabilities["property_search"]["note"]

def test_property_search_requires_a_search_term():
    response = client.get("/v1/properties")
    assert response.status_code == 422

def test_identifier_search_requires_both_fields():
    response = client.get("/v1/properties?identifier_scheme=CTS")
    assert response.status_code == 422

def test_search_limit_is_bounded():
    response = client.get("/v1/properties?q=Thane&limit=1000")
    assert response.status_code == 422
