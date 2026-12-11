import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import HTTPException


def hash_password(password):
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()
    return f'{salt}:{digest}'


def verify_password(password, stored):
    salt, expected = stored.split(':')
    actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()
    return hmac.compare_digest(actual, expected)


def issue_token(user_id, secret):
    now = datetime.now(timezone.utc)
    return jwt.encode({'sub': str(user_id), 'iat': now, 'exp': now+timedelta(hours=8)}, secret, algorithm='HS256')


def token_user_id(token, secret):
    try:
        return int(jwt.decode(token, secret, algorithms=['HS256'], options={'require':['sub','exp','iat']})['sub'])
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(401, 'Invalid or expired token')
