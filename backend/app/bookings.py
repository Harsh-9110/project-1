from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field,ConfigDict
from .db import connection
from .events import get_event,utc_now

class BookingInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    tickets:int=Field(strict=True,ge=1,le=1_000_000)

BOOKING_QUERY='''SELECT b.id,b.event_id,b.user_id,b.tickets,b.total_cents,b.booked_at,b.status,e.name AS event_name,e.venue,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id'''

def get_booking(db,booking_id):
    row=db.execute(BOOKING_QUERY+' WHERE b.id=?',(booking_id,)).fetchone()
    if not row: raise HTTPException(404,'Booking not found')
    return dict(row)

def adjust_inventory(db, event_id: int, delta: int) -> None:
    """Adjust inventory inside the caller’s write transaction."""
    db.execute('UPDATE events SET available=available+? WHERE id=?',(delta,event_id))

def router(path,current_user):
    api=APIRouter(prefix='/api',tags=['bookings'])
    @api.post('/events/{event_id}/book',status_code=201)
    def book(event_id:int,data:BookingInput,user=Depends(current_user)):
        # BEGIN IMMEDIATE serializes competing writers. The read, decrement,
        # and booking insert are atomic and rollback together on failure.
        with connection(path,True) as db:
            event=get_event(db,event_id)
            now=utc_now()
            if event['starts_at']<=now: raise HTTPException(409,'This event has already started')
            if event['available']<data.tickets: raise HTTPException(409,'Not enough seats available')
            adjust_inventory(db,event_id,-data.tickets)
            result=db.execute('INSERT INTO bookings(user_id,event_id,tickets,total_cents,booked_at,status) VALUES(?,?,?,?,?,?)',(user['id'],event_id,data.tickets,data.tickets*event['price_cents'],now,'confirmed'))
            return get_booking(db,result.lastrowid)
    @api.get('/bookings/me')
    def mine(user=Depends(current_user)):
        with connection(path) as db:
            return [dict(r) for r in db.execute(BOOKING_QUERY+' WHERE b.user_id=? ORDER BY b.booked_at DESC,b.id DESC',(user['id'],))]
    @api.post('/bookings/{booking_id}/cancel')
    def cancel(booking_id:int,user=Depends(current_user)):
        with connection(path,True) as db:
            booking=get_booking(db,booking_id)
            if booking['user_id']!=user['id']: raise HTTPException(403,'Only the booking owner can cancel')
            if booking['status']!='confirmed': raise HTTPException(409,'Booking already cancelled')
            if booking['starts_at']<=utc_now(): raise HTTPException(409,'Cannot cancel after the event starts')
            db.execute("UPDATE bookings SET status='cancelled' WHERE id=?",(booking_id,))
            adjust_inventory(db,booking['event_id'],booking['tickets'])
            return get_booking(db,booking_id)
    return api
