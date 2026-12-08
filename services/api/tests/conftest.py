import pytest

from app.db import get_connection
from app.main import app


@pytest.fixture(autouse=True)
def use_database_free_dependency_for_unit_tests():
    app.dependency_overrides[get_connection] = lambda: None
    yield
    app.dependency_overrides.clear()
