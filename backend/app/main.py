import os
import re
import secrets
import sqlite3
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, Field, field_validator
from .db import connection, initialize
from .auth import hash_password, verify_password, issue_token, token_user_id

def canonical_email(value: str) -> str:
    """Use one canonical representation for registration and login."""
    return value.strip().lower()


class Credentials(BaseModel):
    model_config = ConfigDict(extra='forbid')
    email: str = Field(max_length=254)
    password: str = Field(min_length=8,max_length=128)
    @field_validator('email')
    @classmethod
    def normalize_email(cls, value):
        value = canonical_email(value)
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',value):
            raise ValueError('Enter a valid email address')
        return value

class Login(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


def create_app(db_path=None, secret=None, admin_email=None, admin_password=None):
    path = db_path or os.getenv('DATABASE_PATH','events.db')
    signing_key = secret or os.getenv('JWT_SECRET') or secrets.token_urlsafe(48)
    email = admin_email or os.getenv('ADMIN_EMAIL')
    password = admin_password or os.getenv('ADMIN_PASSWORD')
    @asynccontextmanager
    async def lifespan(app):
        initialize(path)
        if email and password:
            if len(password)<8: raise RuntimeError('Admin password must have at least 8 characters')
            with connection(path, True) as db:
                db.execute('INSERT OR IGNORE INTO users(email,password_hash,role) VALUES (?,?,?)',(canonical_email(email),hash_password(password),'admin'))
        yield
    app = FastAPI(title='Event Ticket Booking API', lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=os.getenv('CORS_ORIGINS','http://localhost:5173,http://127.0.0.1:5173').split(','), allow_methods=['GET','POST','PUT','DELETE'],allow_headers=['Authorization','Content-Type'])
    bearer = HTTPBearer(auto_error=False)
    def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
        if credentials is None: raise HTTPException(401,'Authentication required')
        uid=token_user_id(credentials.credentials,signing_key)
        with connection(path) as db:
            row=db.execute('SELECT id,email,role FROM users WHERE id=?',(uid,)).fetchone()
        if not row: raise HTTPException(401,'Unknown user')
        return dict(row)
    def admin_user(user=Depends(current_user)):
        if user['role']!='admin': raise HTTPException(403,'Admin access required')
        return user
    @app.post('/api/auth/register',status_code=201)
    def register(data:Credentials):
        try:
            with connection(path,True) as db:
                result=db.execute('INSERT INTO users(email,password_hash,role) VALUES (?,?,?)',(data.email,hash_password(data.password),'user'))
                return {'id':result.lastrowid,'email':data.email,'role':'user'}
        except sqlite3.IntegrityError:
            raise HTTPException(409,'Email already registered')
    @app.post('/api/auth/login')
    def login(data:Login):
        with connection(path) as db:
            user=db.execute('SELECT * FROM users WHERE email=?',(canonical_email(data.email),)).fetchone()
        if not user or not verify_password(data.password,user['password_hash']): raise HTTPException(401,'Invalid email or password')
        return {'access_token':issue_token(user['id'],signing_key),'token_type':'bearer','role':user['role']}
    @app.get('/api/auth/me')
    def me(user=Depends(current_user)): return user
    from .events import router as events_router
    app.include_router(events_router(path,current_user,admin_user))
    from .bookings import router as bookings_router
    app.include_router(bookings_router(path,current_user))
    return app

app=create_app()
