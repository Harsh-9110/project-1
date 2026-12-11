def test_registration_and_login(client, user):
    assert client.get('/api/auth/me', headers=user).json()['role'] == 'user'
    assert client.get('/api/auth/me', headers=user).json()['email'] == 'user@example.com'

def test_duplicate_email(client, user):
    assert client.post('/api/auth/register', json={'email':'USER@example.com','password':'password-123'}).status_code == 409

def test_invalid_login_and_token(client, user):
    assert client.post('/api/auth/login', json={'email':'user@example.com','password':'wrong'}).status_code == 401
    assert client.get('/api/auth/me').status_code == 401
    assert client.get('/api/auth/me', headers={'Authorization':'Bearer fake'}).status_code == 401

def test_invalid_registration(client):
    assert client.post('/api/auth/register', json={'email':'not-an-email','password':'short'}).status_code == 422

def test_admin_not_self_assigned(client, admin):
    assert client.get('/api/auth/me',headers=admin).json()['role'] == 'admin'
    r=client.post('/api/auth/register',json={'email':'evil@example.com','password':'password-123','role':'admin'})
    assert r.status_code == 422
