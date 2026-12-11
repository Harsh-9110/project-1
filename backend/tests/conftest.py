import pytest
from fastapi.testclient import TestClient
from app.main import create_app

@pytest.fixture
def client(tmp_path):
    app = create_app(str(tmp_path / 'test.db'), 'test-secret-at-least-thirty-two-characters', 'admin@example.com', 'admin-password-123')
    with TestClient(app) as c:
        yield c

@pytest.fixture
def user(client):
    return register(client, 'user@example.com')

@pytest.fixture
def admin(client):
    return login(client, 'admin@example.com', 'admin-password-123')

def register(client, email):
    response = client.post('/api/auth/register', json={'email': email, 'password': 'password-123'})
    assert response.status_code == 201, response.text
    return login(client, email)

def login(client, email, password='password-123'):
    response = client.post('/api/auth/login', json={'email': email, 'password': password})
    assert response.status_code == 200, response.text
    return {'Authorization': 'Bearer ' + response.json()['access_token']}
