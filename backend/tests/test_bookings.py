from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timedelta,timezone
import pytest
from test_events import create,payload
from conftest import register

def book(client,user,event,tickets=2):
    return client.post(f"/api/events/{event['id']}/book",headers=user,json={'tickets':tickets})

def cancel(client,user,booking):
    return client.post(f"/api/bookings/{booking['id']}/cancel",headers=user)

def available(client,user,event):
    return next(x['available'] for x in client.get('/api/events',headers=user).json() if x['id']==event['id'])

def test_booking_snapshot_and_history(client,admin,user):
    event=create(client,admin)
    r=book(client,user,event); assert r.status_code==201,r.text
    b=r.json(); assert b['tickets']==2 and b['total_cents']==25000 and b['status']=='confirmed' and b['booked_at']
    assert available(client,user,event)==3
    client.put(f"/api/events/{event['id']}",headers=admin,json=payload(price_cents=50000,available=3))
    assert client.get('/api/bookings/me',headers=user).json()[0]['total_cents']==25000
    other=register(client,'other@example.com')
    assert client.get('/api/bookings/me',headers=other).json()==[]

@pytest.mark.parametrize('bad',[0,-1,1.5,'2',True,6])
def test_invalid_tickets_no_inventory_change(client,admin,user,bad):
    event=create(client,admin); r=book(client,user,event,bad)
    assert r.status_code in (409,422)
    assert available(client,user,event)==5
    assert client.get('/api/bookings/me',headers=user).json()==[]

def test_past_event_not_bookable(client,admin,user):
    event=create(client,admin,starts_at=(datetime.now(timezone.utc)-timedelta(hours=1)).isoformat())
    assert book(client,user,event).status_code==409

def test_cancel_ownership_restoration_and_no_double_cancel(client,admin,user):
    event=create(client,admin); b=book(client,user,event).json(); other=register(client,'other@example.com')
    assert cancel(client,other,b).status_code==403
    assert cancel(client,user,b).status_code==200
    assert available(client,user,event)==5
    assert cancel(client,user,b).status_code==409
    assert available(client,user,event)==5
    assert client.get('/api/bookings/me',headers=user).json()[0]['status']=='cancelled'

def test_no_cancellation_after_event_starts(client,admin,user):
    event=create(client,admin); b=book(client,user,event).json()
    client.put(f"/api/events/{event['id']}",headers=admin,json=payload(available=3,starts_at=(datetime.now(timezone.utc)-timedelta(hours=1)).isoformat()))
    assert cancel(client,user,b).status_code==409

def test_concurrent_booking_cannot_oversell(client,admin,user):
    event=create(client,admin,available=3); other=register(client,'other@example.com')
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses=list(pool.map(lambda auth:book(client,auth,event,2),[user,other]))
    assert sorted(r.status_code for r in responses)==[201,409]
    assert available(client,user,event)==1

def test_concurrent_cancellation_restores_only_once(client,admin,user):
    event=create(client,admin); b=book(client,user,event).json()
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses=list(pool.map(lambda _:cancel(client,user,b),range(2)))
    assert sorted(r.status_code for r in responses)==[200,409]
    assert available(client,user,event)==5

def test_missing_booking_and_event_and_protected(client,admin,user):
    assert client.get('/api/bookings/me').status_code==401
    assert client.post('/api/events/999/book',headers=user,json={'tickets':1}).status_code==404
    assert client.post('/api/bookings/999/cancel',headers=user).status_code==404

def test_admin_cannot_delete_confirmed_event(client,admin,user):
    event=create(client,admin); assert book(client,user,event).status_code==201
    assert client.delete(f"/api/events/{event['id']}",headers=admin).status_code==409
