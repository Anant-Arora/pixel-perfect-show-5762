"""Account-scoped, request-local reads. The journal never enters feature construction."""
from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, HTTPException
from app.api.deps import authenticate, Identity
from app.api.ledger import Owner
from app.api.planning import load, snapshot
from app.api.privacy import require
from app.behaviour.features import analyse, purchases, candidate, budget_left, DAY
from app.behaviour.policy import Preferences, decide, feedback, replay
from app.behaviour.workspace import Label, Journal, Experiment, Purchase, progress, reflection
from app.core.supabase_client import get_supabase_service_client
from app.ledger.service import account, pages
from app.planning.model import Record, Plan, Branch

router=APIRouter(prefix="/v1/accounts/{account_id}/behaviour",tags=["Habits"])
H,J,N="behavioural","journal","recommendations"
Subject=Annotated[Identity,Depends(authenticate)]


class Store:
    def __init__(self,owner,aid,scope,erase=False):
        self.owner=owner
        self.args=dict(subject=owner.id,aid=str(aid),scope=scope,expected=None,epoch=None,
                       ledger=None,twin=None,planning=None)
        if erase:
            self.call("erase")
            return
        require(owner.db,"financial",scope,*([H] if scope==N else []))
        doc=self.call("read")
        self.args.update(expected=doc["version"],epoch=doc["epoch"],ledger=doc["ledger"])
        self.body=doc["body"]
        self.permissions=doc["permissions"]

    def call(self,op):
        if self.owner.db.rpc("active_session", {}).execute().data is not True:
            raise HTTPException(401,"Session expired.")
        result=get_supabase_service_client().rpc("habit_access",dict(self.args,op=op,
            payload=self.body if op=="write" else None)).execute().data
        if "error" in result:
            raise HTTPException(result["error"],"Check permissions or refresh this account.")
        return result

    def bind(self,ctx):
        a,s,_,row=ctx
        if s.ledger_revisions[a["id"]]!=self.args["ledger"]:
            raise HTTPException(409,"Ledger changed.")
        self.args.update(twin=s.revision,planning=row["revision"])


def ledger(owner,aid,revision,today):
    rows=list(pages(owner.db,"transactions",aid,"id,txn_date,minor,direction,merchant,category,transaction_type"))
    imports=list(pages(owner.db,"ledger_imports",aid,"id,starts,ends,declared,receipt",True))
    if account(owner.db,aid)["revision"]!=revision:
        raise HTTPException(409,"Refresh account.")
    return [r for r in rows if r["txn_date"]<=str(today)],imports


@router.post("/reflection")
def reflect(owner:Owner,account_id:UUID,body:Purchase):
    ctx=load(owner,account_id)
    a,s,_,plan=ctx
    if s.ledger_revisions[a["id"]]!=body.revision:
        raise HTTPException(409,"Refresh account.")
    rows,imports=ledger(owner,account_id,body.revision,s.ends)
    try:
        result=reflection(body,ctx,rows,imports)
    except ValueError:
        raise HTTPException(422,"Check dates and financial assumptions.") from None
    require(owner.db,"financial")
    return dict(account=a["id"],revision=body.revision,twin=s.revision,planning=plan["revision"],
                as_of=s.ends,currency=s.currency,scale=s.scale,**result)


@router.get("/preferences")
def preferences(owner:Owner,account_id:UUID):
    store=Store(owner,account_id,N)
    return store.body.get("preferences",Preferences(zone=account(owner.db,account_id)["zone"]))


@router.put("/preferences")
def configure(owner:Owner,account_id:UUID,body:Preferences):
    store=Store(owner,account_id,N)
    store.body["preferences"]=body.model_dump(mode="json")
    return store.call("write")


@router.get("/purchases")
def choices(owner:Owner,account_id:UUID,scope:Literal["journal","behavioural"],offset:int=0):
    store=Store(owner,account_id,scope)
    today=datetime.now(ZoneInfo(account(owner.db,account_id)["zone"])).date()
    rows=purchases(ledger(owner,account_id,store.args["ledger"],today)[0])
    rows.sort(key=lambda r:(r["txn_date"],r["id"]),reverse=True)
    store.call("check")
    return rows[max(0,offset):max(0,offset)+50]


def save_entry(owner,aid,scope,key,body):
    store=Store(owner,aid,scope)
    today=datetime.now(ZoneInfo(account(owner.db,aid)["zone"])).date()
    matches=owner.db.table("transactions").select("id,direction,transaction_type,txn_date").eq(
        "account_id",str(aid)).eq("id",str(key)).execute().data
    if not purchases(matches) or matches[0]["txn_date"]>str(today):
        raise HTTPException(404,"Purchase unavailable.")
    store.body.setdefault("entries",{})[str(key)]=body.model_dump(mode="json")
    return store.call("write")


@router.put("/labels/{key}")
def label(owner:Owner,account_id:UUID,key:UUID,body:Label):
    return save_entry(owner,account_id,H,key,body)


@router.put("/journal/{key}")
def journal(owner:Owner,account_id:UUID,key:UUID,body:Journal):
    return save_entry(owner,account_id,J,key,body)


@router.get("/journal")
def journal_list(owner:Owner,account_id:UUID):
    return Store(owner,account_id,J).body.get("entries",{})


@router.put("/experiments/{key}")
def enrol(owner:Owner,account_id:UUID,key:UUID,body:Experiment):
    store=Store(owner,account_id,H)
    experiments=store.body.setdefault("experiments",{})
    if len(experiments)>=24 and str(key) not in experiments:
        raise HTTPException(422,"Remove an experiment first.")
    experiments[str(key)]=body.model_dump(mode="json")
    return store.call("write")


@router.delete("/{resource}/{key}")
def remove(owner:Owner,account_id:UUID,resource:Literal["journal","labels","experiments"],key:UUID):
    store=Store(owner,account_id,J if resource=="journal" else H)
    store.body.get("experiments" if resource=="experiments" else "entries",{}).pop(str(key),None)
    return store.call("write")


def summary(owner,aid,small,budget):
    store=Store(owner,aid,H)
    ctx=load(owner,aid)
    store.bind(ctx)
    a,s,_,plan=ctx
    today=s.ends
    rows,imports=ledger(owner,aid,store.args["ledger"],today)
    history=plan["data"]["history"]
    labels=store.body.get("entries",{})
    data=analyse(rows,imports,labels,today,small,history)
    data["left"]=budget_left(rows,imports,today,budget)
    data["source"]=dict(account=str(aid),currency=a["currency"],scale=a["scale"],day=str(today),
        revision=store.args["ledger"],twin=s.revision,planning=plan["revision"])
    return data,store,ctx,rows,imports


@router.get("/summary")
def insights(owner:Owner,account_id:UUID,small:int=0,budget:int=0):
    if min(small,budget)<0 or max(small,budget)>10**11:
        raise HTTPException(422,"Invalid amount.")
    data,store,ctx,rows,imports=summary(owner,account_id,small,budget)
    labels=store.body.get("entries",{})
    recent=sorted(purchases(rows),key=lambda r:r["txn_date"],reverse=True)
    data["labels"]=labels
    data["goals"]=[dict(id=g["id"],name=g["name"]) for g in ctx[3]["data"]["goals"].values() if not g["archived"]]
    data["candidates"]={r["id"]:candidate(r,recent,labels) for r in recent[:50] if r["id"] not in labels}
    data["experiments"]={k:dict(config=v,**progress(Experiment.model_validate(v),rows,imports,labels,
        ctx[1].ends,ctx[3]["data"]["history"])) for k,v in store.body.get("experiments",{}).items()}
    store.call("check")
    return data


def signals(ctx,data,p):
    a,s,single,row=ctx
    today=s.ends
    goals=[g for g in row["data"]["goals"].values() if not g["archived"]]
    due=0
    free=None
    if single and s.history[-1].closing is not None:
        src=snapshot(ctx,Plan(horizon=7,alternatives=(Branch(name="Check"),)))
        due=sum(x[2] for x in src.dues)
        free=src.opening-src.reserved-sum(g.funded for g in src.goals if not g.archived)
    streams=[r for r in data["recurring"] if not r["possible_missed"]] if data["current"]["complete"] else []
    return dict(budget=p.budget,left=data["left"],free=free,due=due,streams=len(streams),
        increase=max([0]+[r["price_change_minor"] for r in streams]),
        reached=sum(g["funded"]>=g["target"] for g in goals),
        near=sum(g["funded"]<g["target"] and str(today)<=g["deadline"]<=str(today+30*DAY) for g in goals),
        growth=data["velocity_change"],positive=data["positive_weeks"],
        repeat=max(data["current"]["repeats"].values(),default=0))


@router.post("/decisions/{key}")
def opportunity(owner:Owner,account_id:UUID,key:UUID):
    store=Store(owner,account_id,N)
    p=Preferences.model_validate(store.body.get("preferences",{}))
    records=store.body.setdefault("records",{})
    if str(key) in records:
        return {"action":"none","suppression":["duplicate"]}
    data,habits,ctx,_,_=summary(owner,account_id,p.small or 0,p.budget)
    store.bind(ctx)
    facts=signals(ctx,data,p)
    decision=decide(records,str(key),datetime.now(timezone.utc),p,facts,store.permissions,data["source"])
    habits.call("check")
    store.call("write")
    # Re-read before returning an in-app card. A concurrent withdrawal deletes the record.
    latest=Store(owner,account_id,N)
    if latest.args["epoch"]!=store.args["epoch"] or latest.args["ledger"]!=store.args["ledger"] or latest.body!=store.body:
        return {"action":"none","suppression":["state_changed"]}
    latest.bind(ctx)
    latest.call("check")
    return decision


@router.get("/decisions")
def decisions(owner:Owner,account_id:UUID):
    records=Store(owner,account_id,N).body.get("records",{})
    return [dict(r,verified=replay(r)) for r in sorted(records.values(),key=lambda r:r["at"],reverse=True)]


class Feedback(Record):
    event: Literal["helpful","irrelevant","dismissed","snooze"]


@router.post("/decisions/{key}/feedback")
def respond(owner:Owner,account_id:UUID,key:UUID,body:Feedback):
    store=Store(owner,account_id,N)
    record=store.body.get("records",{}).get(str(key))
    if not record:
        raise HTTPException(404,"Unknown decision.")
    changed=feedback(record,body.event,datetime.now(timezone.utc))
    if changed:
        store.call("write")
    return dict(applied=changed)


@router.get("/export")
def export(owner:Owner,account_id:UUID,scope:Literal["journal","behavioural","recommendations"]):
    return Store(owner,account_id,scope).body


@router.delete("")
def erase(owner:Subject,account_id:UUID):
    Store(owner,account_id,H,erase=True)
    return {"deleted":True}
