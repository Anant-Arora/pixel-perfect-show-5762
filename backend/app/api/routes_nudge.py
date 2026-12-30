"""Compatibility endpoint requires an explicit account and ledger revision."""
from uuid import UUID
from fastapi import APIRouter
from app.api.behaviour import reflect
from app.api.ledger import Owner
from app.behaviour.workspace import Purchase

router = APIRouter(prefix="/nudge", tags=["Reflection"])


@router.post("")
def create_nudge(owner: Owner, account_id: UUID, body: Purchase):
    return reflect(owner, account_id, body)
