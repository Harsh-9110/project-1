import sqlite3
from datetime import datetime,timezone
from fastapi import APIRouter,Depends,HTTPException,Query,Response
from pydantic import BaseModel,ConfigDict,Field,field_validator
from .db import connection


def utc_now() -> str:
    """Return a sortable UTC timestamp for database comparisons."""
    return datetime.now(timezone.utc).isoformat()


def utc_iso(value):
    if value.tzinfo is None: raise ValueError('Date and time must include a timezone')
    return value.astimezone(timezone.utc).isoformat()


class EventInput(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    code: str=Field(min_length=1,max_length=40)
    name: str=Field(min_length=1,max_length=150)
    venue: str=Field(min_length=1,max_length=150)
    category: str=Field(min_length=1,max_length=60)
    starts_at: datetime
    price_cents: int=Field(strict=True,ge=0,le=100_000_000)
    available: int=Field(strict=True,ge=0,le=1_000_000)
    @field_validator('starts_at')
    @classmethod
    def require_timezone(cls,value):
        utc_iso(value); return value


class SeatInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    seats: int=Field(strict=True,ge=1,le=1_000_000)


EVENT_FIELDS = "id,code,name,venue,category,starts_at,price_cents,available"


def get_event(db,event_id):
    row=db.execute(f'SELECT {EVENT_FIELDS} FROM events WHERE id=? AND deleted=0',(event_id,)).fetchone()
    if not row: raise HTTPException(404,'Event not found')
    return dict(row)


def router(path,current_user,admin_user):
    api=APIRouter(prefix='/api/events',tags=['events'])
    @api.post('',status_code=201)
    def create(data:EventInput,admin=Depends(admin_user)):
        try:
            with connection(path,True) as db:
                result=db.execute('INSERT INTO events(code,name,venue,category,starts_at,price_cents,available) VALUES(?,?,?,?,?,?,?)',(data.code,data.name,data.venue,data.category,utc_iso(data.starts_at),data.price_cents,data.available))
                return get_event(db,result.lastrowid)
        except sqlite3.IntegrityError: raise HTTPException(409,'Event code already exists')
    @api.get('')
    def upcoming(user=Depends(current_user)):
        with connection(path) as db:
            return [dict(r) for r in db.execute(f'SELECT {EVENT_FIELDS} FROM events WHERE deleted=0 AND starts_at>? ORDER BY starts_at,id',(utc_now(),))]
    @api.get('/search')
    def search(name:str='',venue:str='',category:str='',date_from:datetime|None=None,date_to:datetime|None=None,min_price_cents:int|None=Query(None,ge=0),max_price_cents:int|None=Query(None,ge=0),user=Depends(current_user)):
        clauses=['deleted=0','starts_at>?']; values=[utc_now()]
        for field,term in [('name',name),('venue',venue),('category',category)]:
            if term: clauses.append(f'instr(lower({field}),lower(?))>0'); values.append(term)
        if min_price_cents is not None and max_price_cents is not None and min_price_cents>max_price_cents: raise HTTPException(422,'Invalid price range')
        try:
            lower=utc_iso(date_from) if date_from else None; upper=utc_iso(date_to) if date_to else None
        except ValueError as e: raise HTTPException(422,str(e))
        if lower and upper and lower>upper: raise HTTPException(422,'Invalid date range')
        for field,op,value in [('starts_at','>=',lower),('starts_at','<=',upper),('price_cents','>=',min_price_cents),('price_cents','<=',max_price_cents)]:
            if value is not None: clauses.append(f'{field}{op}?'); values.append(value)
        with connection(path) as db:
            return [dict(r) for r in db.execute(f'SELECT {EVENT_FIELDS} FROM events WHERE '+' AND '.join(clauses)+' ORDER BY starts_at,id',values)]
    @api.put('/{event_id}')
    def update(event_id:int,data:EventInput,admin=Depends(admin_user)):
        try:
            with connection(path,True) as db:
                get_event(db,event_id)
                db.execute('UPDATE events SET code=?,name=?,venue=?,category=?,starts_at=?,price_cents=?,available=? WHERE id=?',(data.code,data.name,data.venue,data.category,utc_iso(data.starts_at),data.price_cents,data.available,event_id))
                return get_event(db,event_id)
        except sqlite3.IntegrityError: raise HTTPException(409,'Event code already exists')
    @api.delete('/{event_id}',status_code=204)
    def delete(event_id:int,admin=Depends(admin_user)):
        with connection(path,True) as db:
            get_event(db,event_id)
            if db.execute("SELECT 1 FROM bookings WHERE event_id=? AND status='confirmed'",(event_id,)).fetchone(): raise HTTPException(409,'Cannot delete an event with confirmed bookings')
            db.execute('UPDATE events SET deleted=1 WHERE id=?',(event_id,))
        return Response(status_code=204)
    @api.post('/{event_id}/add-seats')
    def add_seats(event_id:int,data:SeatInput,admin=Depends(admin_user)):
        with connection(path,True) as db:
            event=get_event(db,event_id)
            if event['available']+data.seats>1_000_000: raise HTTPException(422,'Seat limit exceeded')
            db.execute('UPDATE events SET available=available+? WHERE id=?',(data.seats,event_id))
            return get_event(db,event_id)
    return api
