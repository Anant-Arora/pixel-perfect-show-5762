from datetime import datetime
from time import monotonic
from uuid import UUID
from typing import get_args
from zoneinfo import ZoneInfo
from fastapi import HTTPException
from pydantic import BaseModel
from app.api.privacy import require
from app.ai.safety import validate_ai_payload
from app.ledger.ingest import SCALES
from app.ledger.service import account
from .contracts import Query, Intent, Answer
from .language import parse
from .render import KB, LABELS, display, local, result, fact
from .ledger import snapshot, ledger
from .services import integrated, TWIN
from .provider import related, Gemini


class Tool(BaseModel):
    name: Intent
    adapter: str
    permissions: tuple[str,...]
    method: str
    scope: str
    dependencies: str
    currencies: tuple[str,...]
    input_schema: str="Plan"
    output_schema: str="Answer"
    evidence: str="Revision and source references"
    errors: str="clarify, incomplete, unavailable, 403, 404, 409, 422, 503"
    max_days: int=366
    deadline_seconds: int=12


def register(k):
    dep=("P05" if k in TWIN else {"delay":"P07","forecast":"P06","goals":"P07","purchase":"P07/P08","habits":"P08",
        "education":"KB1","scenario":"P03/input"}.get(k,"P03"))
    return Tool(name=k,adapter="services" if dep in ("P05","P06","P07","P07/P08","P08") else "ledger",
        permissions=("financial","behavioural") if k=="habits" else ("financial",),
        method=dep+"/"+k,scope="currency portfolio with opt-in" if k in TWIN else "single account",
        dependencies=dep,currencies=("INR",) if k=="forecast" else tuple(SCALES))


REGISTRY={k:register(k) for k in get_args(Intent) if k not in ("clarify","unsupported")}


def run(owner,body:Query,clock=None):
    begin=monotonic()
    db=owner.db
    require(db,"financial")
    a=account(db,body.account_id)
    if a["id"]!=str(body.account_id) or a["user_id"]!=owner.id:
        raise HTTPException(404,"Account unavailable.")
    if SCALES.get(a["currency"])!=a["scale"]:
        raise HTTPException(409,"Unsupported scale.")
    today=(clock or datetime.now(ZoneInfo(a["zone"]))).astimezone(ZoneInfo(a["zone"])).date()
    try:
        validate_ai_payload({"question":body.question})
        p=parse(body,a,today)
    except (ValueError,OverflowError):
        raise HTTPException(422,"Check dates, amounts and sensitive identifiers.") from None
    tool=REGISTRY.get(p.intent)
    if not tool:
        return result(p,a,p.intent)
    require(db,*tool.permissions)
    start=monotonic()
    try:
        if p.intent=="education":
            if p.topic not in KB:
                return result(p,a,"clarify")
            refs=["glossary/v1/"+p.topic]
            if body.suggest_related:
                tag=related(db,p.topic,Gemini())
                if tag:
                    refs.append("related/"+tag)
            out=result(p,a,message=local(p,KB[p.topic]),method="Reviewed glossary",source="KB1",coverage="education",refs=refs)
        elif p.intent=="scenario" and p.amount and p.months and not p.pct:
            out=result(p,a,facts=[fact("added",p.amount*p.months,source="input"),fact("amount",p.amount,source="input"),
                fact("months",p.months,"count",source="input")],method="Monthly input × months, no interest or affordability assumption.",
                source="Scenario",coverage="hypothetical",refs=["input/monthly"])
        elif tool.adapter=="services":
            out=integrated(owner,p,a,today,body.portfolio)
        else:
            out=ledger(p,a,*snapshot(db,p,begin+tool.deadline_seconds))
    except HTTPException as exc:
        if exc.status_code!=422:
            raise
        return result(p,a,"unavailable")
    except (ValueError,ArithmeticError):
        return result(p,a,"unavailable")
    out.tool_ms=round((monotonic()-start)*1000,3)
    if (out.plan.account_id!=body.account_id or out.plan.revision!=a["revision"]
        or out.currency!=a["currency"] or out.scale!=a["scale"] or out.plan.ends>today
        or out.status=="ok" and not out.evidence):
        raise HTTPException(409,"Evidence mismatch.")
    if out.status=="ok" and p.intent!="education":
        if not out.facts or out.plan.intent!=p.intent or out.plan.ends!=p.ends or (
            not p.salary and out.plan.starts!=p.starts):
            raise HTTPException(409,"Unverified scope.")
        # The adapter cannot introduce a claim outside the structured evidence.
        out.answer=" · ".join(local(p,LABELS[f.label])+" · "+display(f,a) for f in out.facts[:2])
    if account(db,p.account_id)["revision"]!=p.revision:
        raise HTTPException(409,"Ledger changed. Refresh.")
    require(db,*tool.permissions)
    if monotonic()-begin>tool.deadline_seconds:
        raise HTTPException(503,"Request exceeded time limit.")
    if body.remember and p.intent!="delay" and out.status=="ok" and p.intent!="habits":
        require(db,"memory")
        out.thread=UUID(str(db.rpc("remember_topic",{"conversation":str(body.thread) if body.thread else None,
            "topic":p.intent,"lang":p.language}).execute().data))
        require(db,"memory")
    out.elapsed_ms=round((monotonic()-begin)*1000,3)
    return Answer.model_validate(out.model_dump(mode="json"))
