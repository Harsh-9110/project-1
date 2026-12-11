"""Optional local demonstration data. Run against your configured API."""
import os
from datetime import datetime, timedelta, timezone
import httpx


def main():
    email = os.environ['ADMIN_EMAIL']
    password = os.environ['ADMIN_PASSWORD']
    events = [
        ('G-101', 'The Sound of Sunday', 'The Courtyard, Delhi', 'concert', 149900, 84),
        ('G-102', 'Design Forward', 'Convention Centre, Chandigarh', 'conference', 249900, 120),
        ('G-103', 'City Run Club', 'Sukhna Lake, Chandigarh', 'sports', 49900, 36),
        ('G-104', 'A Night at the Theatre', 'Prithvi Theatre, Mumbai', 'theatre', 89900, 0),
        ('G-105', 'Make Something Together', 'Studio 12, Bengaluru', 'workshop', 119900, 24),
        ('G-106', 'Indie After Hours', 'The Terrace, Pune', 'concert', 79900, 65),
    ]
    with httpx.Client(base_url=os.getenv('API_URL', 'http://localhost:8000/api')) as client:
        auth = client.post('/auth/login', json={'email': email, 'password': password})
        auth.raise_for_status()
        headers = {'Authorization': 'Bearer ' + auth.json()['access_token']}
        for i, (code, name, venue, category, price, seats) in enumerate(events):
            starts_at = datetime.now(timezone.utc) + timedelta(days=10 + 3*i)
            response = client.post('/events', headers=headers, json=dict(code=code, name=name, venue=venue, category=category, starts_at=starts_at.isoformat(), price_cents=price, available=seats))
            if response.status_code == 409:
                print(f'{code} already exists; skipped')
            else:
                response.raise_for_status()
                print(f'{code}: created')


if __name__ == '__main__':
    main()
