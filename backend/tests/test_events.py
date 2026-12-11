from datetime import datetime,timedelta,timezone
import pytest

def payload(**overrides):
    return dict(code='EV-100',name='Design Summit',venue='Chandigarh',category='conference',starts_at=(datetime.now(timezone.utc)+timedelta(days=7)).isoformat(),price_cents=12500,available=5)|overrides

def create(client,admin,**overrides):
    r=client.post('/api/events',headers=admin,json=payload(**overrides)); assert r.status_code==201,r.text; return r.json()

def test_admin_only_and_protected(client,admin,user):
    assert client.get('/api/events').status_code==401
    assert client.post('/api/events',headers=user,json=payload()).status_code==403
    event=create(client,admin)
    assert client.put(f"/api/events/{event['id']}",headers=user,json=payload()).status_code==403
    assert client.delete(f"/api/events/{event['id']}",headers=user).status_code==403
    assert client.post(f"/api/events/{event['id']}/add-seats",headers=user,json={'seats':1}).status_code==403

def test_event_crud_and_unique_code(client,admin,user):
    first=create(client,admin)
    assert client.post('/api/events',headers=admin,json=payload(code='ev-100')).status_code==409
    second=create(client,admin,code='EV-200')
    assert client.put(f"/api/events/{second['id']}",headers=admin,json=payload()).status_code==409
    r=client.put(f"/api/events/{first['id']}",headers=admin,json=payload(name='Updated',available=7)); assert r.status_code==200
    assert r.json()['name']=='Updated'
    assert client.delete(f"/api/events/{first['id']}",headers=admin).status_code==204
    assert [x['id'] for x in client.get('/api/events',headers=user).json()]==[second['id']]

def test_search_filters_and_past_exclusion(client,admin,user):
    expected=create(client,admin)
    create(client,admin,code='EV-200',name='Jazz Night',category='concert',venue='Delhi',price_cents=999)
    create(client,admin,code='EV-300',starts_at=(datetime.now(timezone.utc)-timedelta(days=1)).isoformat())
    assert len(client.get('/api/events',headers=user).json())==2
    filters={'name':'design','venue':'chandi','category':'conference','min_price_cents':10000,'max_price_cents':15000,'date_from':datetime.now(timezone.utc).isoformat(),'date_to':(datetime.now(timezone.utc)+timedelta(days=8)).isoformat()}
    r=client.get('/api/events/search',headers=user,params=filters); assert r.status_code==200,r.text
    assert [x['id'] for x in r.json()]==[expected['id']]
    assert client.get('/api/events/search',headers=user,params={'min_price_cents':10,'max_price_cents':1}).status_code==422

@pytest.mark.parametrize('bad',[0,-1,1.5,'2',True])
def test_invalid_seat_addition(client,admin,bad):
    event=create(client,admin)
    assert client.post(f"/api/events/{event['id']}/add-seats",headers=admin,json={'seats':bad}).status_code==422

def test_add_seats_and_unknown_event(client,admin):
    event=create(client,admin)
    r=client.post(f"/api/events/{event['id']}/add-seats",headers=admin,json={'seats':50}); assert r.json()['available']==55
    assert client.post('/api/events/999/add-seats',headers=admin,json={'seats':1}).status_code==404

def test_event_requires_time_zone_and_nonnegative_price(client,admin):
    assert client.post('/api/events',headers=admin,json=payload(starts_at='2030-01-01T10:00:00')).status_code==422
    assert client.post('/api/events',headers=admin,json=payload(price_cents=-1)).status_code==422
