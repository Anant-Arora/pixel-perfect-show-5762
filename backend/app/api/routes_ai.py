"""Verified routes and a non-financial compatibility reply for old clients."""
from datetime import date
from uuid import UUID
from fastapi import APIRouter, HTTPException
from app.ai.safety import validate_ai_payload
from app.api.ledger import Owner
from app.api.privacy import require
from app.assistant.contracts import Answer, Query
from app.assistant.engine import run
from app.assistant.render import KB
from app.schemas.api import AskRequest
from app.schemas.ai import ChatAnswer
# Public imports retained for legacy extensions. No summary or service key is used.
from app.api.user_context import get_latest_summary, get_profile_context
from app.core.supabase_client import get_supabase_service_client

router=APIRouter(tags=["AI"])


def create_chat_answer():
    return ChatAnswer(answer="Choose a ledger account in the updated assistant.",
        needs_clarification=True,clarification_question="Which account?")


@router.post("/ask")
def compatibility(body:Query|AskRequest,owner:Owner):
    if isinstance(body,Query):
        return run(owner,body)
    require(owner.db,"external_ai")
    try:
        validate_ai_payload({"question":body.question})
    except ValueError:
        raise HTTPException(422,"Remove sensitive identifiers.") from None
    return create_chat_answer().model_dump()


@router.post("/v1/ask")
def ask(body:Query,owner:Owner)->Answer:
    return run(owner,body)


@router.get("/insights")
@router.get("/v1/insights")
def insights(owner:Owner,account_id:UUID,starts:date|None=None,ends:date|None=None)->Answer:
    return run(owner,Query(account_id=account_id,question="summary",starts=starts,ends=ends))


@router.get("/v1/assistant/glossary/{topic}")
def article(topic:str,owner:Owner):
    if topic not in KB:
        raise HTTPException(404)
    return dict(topic=topic,version="KB1",translations=KB[topic].split("|"))


@router.get("/v1/assistant/history")
def history(owner:Owner,offset:int=0):
    require(owner.db,"memory")
    if not 0<=offset<=100000:
        raise HTTPException(422)
    rows=(owner.db.table("chat_messages").select("thread_id,content,created_at")
        .eq("user_id",owner.id).eq("role","topic").order("created_at",desc=True)
        .range(offset,offset+49).execute().data)
    require(owner.db,"memory")
    return rows


@router.delete("/v1/assistant/history")
def erase(owner:Owner,thread:UUID|None=None):
    q=owner.db.table("chat_messages").delete().eq("user_id",owner.id)
    if thread:
        q=q.eq("thread_id",str(thread))
    q.execute()
    return {"cleared":True}

