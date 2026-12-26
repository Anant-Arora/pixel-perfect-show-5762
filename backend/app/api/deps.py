from dataclasses import dataclass
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import Client

from app.core.supabase_client import get_supabase_public_client

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class Identity:
    id: str
    email: str
    db: Client


def authenticate(credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)) -> Identity:
    denied = HTTPException(401, "Authentication required.", headers={"WWW-Authenticate": "Bearer"})
    if not credentials or credentials.scheme.lower() != "bearer":
        raise denied
    try:
        client = get_supabase_public_client()
        token = credentials.credentials
        user = client.auth.get_user(token).user
        subject = str(UUID(str(user.id)))
        client.postgrest.auth(token)
        if not user.email_confirmed_at or client.rpc("active_session").execute().data is not True:
            raise denied
        return Identity(subject, user.email, client)
    except Exception:
        raise denied from None


def get_current_user_id(identity: Identity = Depends(authenticate)) -> str:
    return identity.id


def user_db(identity: Identity = Depends(authenticate)) -> Client:
    return identity.db
