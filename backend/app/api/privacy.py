from enum import Enum

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, SecretStr, StrictBool

from app.api.deps import Identity, authenticate
from app.core.supabase_client import get_supabase_public_client, get_supabase_service_client

router = APIRouter(prefix="/privacy", tags=["Privacy"])
VERSION = "2026-12-26"


class Purpose(str, Enum):
    financial = "financial"
    external_ai = "external_ai"
    behavioural = "behavioural"
    adaptive = "adaptive"
    journal = "journal"
    recommendations = "recommendations"
    memory = "memory"
    research = "research"
    notifications = "notifications"


class Choice(BaseModel):
    model_config = ConfigDict(extra="forbid")
    purpose: Purpose
    granted: StrictBool
    policy_version: str = Field(max_length=32)


class Removal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    password: SecretStr = Field(min_length=1, max_length=1024)


def allowed(db, purpose):
    rows = (db.table("consent_records").select("granted,policy_version")
            .eq("purpose", purpose).order("id", desc=True).limit(1).execute().data)
    return bool(rows and rows[0]["policy_version"] == VERSION and rows[0]["granted"] is True)


def require(db, *purposes):
    if not all(allowed(db, p) for p in purposes):
        raise HTTPException(403, "Review permissions in Settings before continuing.")


@router.get("/consent")
def choices(identity: Identity = Depends(authenticate), include_adaptive: bool = False):
    return {"policy_version": VERSION, "permissions": {p.value: allowed(identity.db, p.value) for p in Purpose if include_adaptive or p != Purpose.adaptive}}


@router.put("/consent")
def decide(choice: Choice, identity: Identity = Depends(authenticate)):
    if choice.policy_version != VERSION:
        raise HTTPException(409, "Refresh the privacy notice.")
    identity.db.rpc("record_consent", {"scope": choice.purpose.value, "allowed": choice.granted,
                                       "version": VERSION}).execute()
    return choice


RESOURCES = ("profiles", "profile_answers", "uploads", "transactions", "processed_statement_summaries",
             "chat_messages", "nudges", "nudge_feedback", "consent_records", "spending_profiles",
             "ledger_accounts", "ledger_imports", "ledger_corrections", "ledger_keys", "ledger_aliases", "twin_events", "twin_days", "account_plans")


@router.get("/export")
def export_data(identity: Identity = Depends(authenticate)):
    result = {}
    for resource in RESOURCES:
        owner = "id" if resource == "profiles" else "user_id"
        order = "user_id" if resource in ("profile_answers", "spending_profiles") else "id"
        rows = result[resource] = []
        while True:
            page = (identity.db.table(resource).select("*").eq(owner, identity.id)
                    .order(order).range(len(rows), len(rows)+499).execute().data)
            if not page:
                break
            rows.extend(page)
    return result


@router.delete("/account", status_code=204)
def delete_account(request: Removal, identity: Identity = Depends(authenticate)):
    # Reauthenticate on an isolated client. The original session also passed the MFA gate.
    public = get_supabase_public_client()
    try:
        proof = public.auth.sign_in_with_password(
            {"email": identity.email, "password": request.password.get_secret_value()})
        if str(proof.user.id) != identity.id:
            raise ValueError()
    except Exception:
        raise HTTPException(401, "Authentication required.") from None
    get_supabase_service_client().auth.admin.delete_user(identity.id)
