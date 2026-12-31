"""Adapters expose selected numerical facts, never service documents."""
from datetime import timedelta
from fastapi import HTTPException
from app.api import behaviour, forecast, planning, twin
from app.api.privacy import require
from app.behaviour.workspace import Purchase
from app.planning.model import Goal
from .render import fact, result

TWIN={"wealth","assets","history","reserve","liquidity"}


def integrated(owner,p,a,today,portfolio):
    aid=p.account_id
    k=p.intent
    if p.merchant or p.reference or p.category and k!="purchase":
        return result(p,a,"clarify")
    if k not in TWIN and p.ends!=today:
        return result(p,a,"clarify")
    if k in TWIN:
        s=twin.state(owner,a["currency"],p.starts,p.ends)
        if (s.owner!=owner.id or s.currency!=a["currency"] or s.scale!=a["scale"]
            or s.ledger_revisions.get(str(aid))!=p.revision or s.ends!=p.ends or s.starts!=p.starts):
            raise HTTPException(409,"Snapshot changed.")
        if len(s.ledger_revisions)>1 and not portfolio:
            return result(p,a,"clarify",message="Select the same-currency portfolio to include all its accounts.")
        if s.quality.get("missing") or s.quality.get("anchor_gaps"):
            return result(p,a,"incomplete")
        last=s.history[-1]
        facts=[]
        if k=="reserve":
            monthly=p.topic=="emergency"
            metric=s.indicators["Emergency months" if monthly else "Runway days"]
            if metric.reason or metric.numerator is None or not metric.denominator:
                return result(p,a,"unavailable")
            facts=[fact("months" if monthly else "runway",metric.numerator//metric.denominator,
                        "count" if monthly else "days",source="twin")]
        else:
            for name in {"wealth":["net_worth","assets","debt"],"history":["net_worth","liquidity"],
                         "assets":["assets","debt"],"liquidity":["liquidity"]}[k]:
                value=getattr(last,name)
                if value is None:
                    return result(p,a,"unavailable")
                facts.append(fact(name,value,source="twin"))
                before=getattr(s.history[0],name)
                if before is not None and p.starts!=p.ends:
                    facts.append(fact("change",value-before,detail=name,source="twin"))
        return result(p,a,facts=facts,method="Currency portfolio. Recorded closing values and change from first close, as known now. Runway assumes no income. Emergency months use essential expenses.",
                      refs=[f"twin/{s.revision}/{s.known.isoformat()}",*[f"account/{key}/{v}" for key,v in s.ledger_revisions.items()][:30]],
                      coverage="review" if s.quality["reasons"] else "complete",source="P05")
    if k=="forecast":
        if a["currency"]!="INR":
            return result(p,a,"unavailable")
        r=forecast.forecast(owner,aid,forecast.Request(end=today,horizon=p.horizon,revision=p.revision,budget=p.budget_minor))
        if (r.owner,r.account,r.currency,r.scale,r.end,r.horizon,r.ledger_revision)!=(owner.id,str(aid),a["currency"],a["scale"],today,p.horizon,p.revision):
            raise HTTPException(409,"Forecast mismatch.")
        b=r.bands.get(p.metric)
        if not b or r.status in ("insufficient","unreliable") or r.days<90:
            return result(p,a,"unavailable")
        if not b.floor<=b.low<=b.median<=b.high<=b.ceiling:
            raise ValueError
        facts=[fact(name,getattr(b,name),detail=p.metric,source="forecast") for name in ("median","low","high")]
        if p.budget_minor and "budget" in r.risks:
            risk=r.risks["budget"]
            if not 0<=risk<=1:
                raise ValueError
            facts.append(fact("frequency",round(risk*10000),"bps","Budget overrun","forecast"))
        return result(p,a,facts=facts,source="P06",coverage=r.status,
            method=f"Next {p.horizon} days after {today}. Synthetic calibration only. Conditional scenario frequencies and intervals are uncertain.",
            refs=[f"forecast/{r.version}/{r.revision}/{r.known.isoformat()}"])
    if k=="habits":
        require(owner.db,"behavioural")
        data,store,*_=behaviour.summary(owner,aid,0,0)
        if data["source"]["revision"]!=p.revision or data["source"]["day"]!=str(today):
            raise HTTPException(409,"Refresh.")
        if not data["weekly"]:
            return result(p,a,"incomplete")
        return result(p,a,facts=[fact("positive",data["positive_weeks"],"count",source="P08"),
                fact("weeks",len(data["weekly"]),"count",source="P08")],source="P08",
                refs=[f'habits/{store.args["expected"]}/{store.args["epoch"]}'],
                method="Positive net savings weeks among complete weeks in the last eight. Descriptive only.",coverage="covered weeks")
    if k=="purchase" and p.amount:
        d=behaviour.reflect(owner,aid,Purchase(amount=p.amount,category=p.category or "Uncategorized",
            day=today,budget=p.budget_minor,revision=p.revision))
        if (d["account"],d["currency"],d["as_of"],d["revision"])!=(str(aid),a["currency"],today,p.revision) or d["available"]-p.amount!=d["after"]:
            raise HTTPException(409,"Refresh.")
        facts=[fact("after",d["after"],source="P08"),fact("before",d["available"],source="P08"),fact("amount",p.amount,source="input")]
        for item in d["scenarios"]:
            facts.append(fact("balance",item["closing"],detail=item["name"],source="P07"))
        return result(p,a,facts=facts,source="P07/P08",coverage="hypothetical",
            method="Available funds after earmarks less purchase. Compare next-day and delayed purchase over 30 days using recorded obligations. Check reserves and unassigned commitments.",
            refs=[f'reflection/{d["twin"]}/{d["planning"]}'])
    if k=="delay":
        from app.planning.model import Plan, Branch, Event, Assumptions
        if not today<p.payday<=today+timedelta(days=30):
            return result(p,a,"clarify")
        plan=Plan(assumptions=Assumptions(income=p.salary_minor,payday=p.payday.day),
            alternatives=(Branch(name="Delayed",events=(Event(kind="delay",start=p.payday,delay=p.delay_days),)),))
        ctx=planning.load(owner,aid)
        src=planning.snapshot(ctx,plan)
        if src.ledger!=p.revision or src.day!=today or str(src.account)!=str(aid):
            raise HTTPException(409,"Refresh.")
        base,late=planning.execute(owner,src,plan).results
        return result(p,a,facts=[fact("baseline",base.closing,source="P07"),
            fact("after",late.closing,source="P07"),fact("change",late.closing-base.closing,source="P07"),
            fact("amount",p.salary_minor,source="input"),fact("days",p.delay_days,"days",source="input")],
            method=f"30-day closing balances with recorded obligations and monthly salary due {p.payday}. Delay applies once. No other discretionary spending.",
            refs=[f"planning/{src.twin}/{src.generation}"],source="P07",coverage="hypothetical")
    if k=="goals":
        if p.months:
            from app.ledger.facts import advance
            from app.planning.model import Plan, Assumptions, Branch
            ctx=planning.load(owner,aid)
            horizon=(advance(today,p.months)-today).days
            proposal=Plan(horizon=horizon,alternatives=(Branch(name="Planned"),))
            src=planning.snapshot(ctx,proposal)
            if src.ledger!=p.revision or src.day!=today or str(src.account)!=str(aid):
                raise HTTPException(409,"Refresh.")
            cap=sum(g.planned*(5 if g.frequency=="weekly" else 1) for g in src.goals if not g.archived)
            proposal=proposal.model_copy(update={"assumptions":Assumptions(surplus=min(cap,10**11))})
            projection=planning.execute(owner,src,proposal).results[0]
            facts=[]
            for g in projection.goals[:10]:
                facts.extend([fact("funded",g.funded,detail=g.name,source="P07"),
                    fact("target",g.target,detail=g.name,source="P07")])
            return result(p,a,"ok" if facts else "unavailable",facts,
                f"Projected by {advance(today,p.months)} from current cash with recorded obligations and planned contributions. No added income or discretionary expenses.",
                [f"planning/{src.twin}/{src.generation}"],source="P07",coverage="hypothetical")
        w=planning.workspace(owner,aid)
        if w["ledger"]!=p.revision or w["day"]!=today or w["currency"]!=a["currency"]:
            raise HTTPException(409,"Refresh.")
        facts=[]
        for g in map(Goal.model_validate,w["goals"]):
            if not g.archived and len(facts)<20:
                facts.extend([fact("funded",g.funded,detail=g.name,source="P07"),fact("target",g.target,detail=g.name,source="P07")])
        return result(p,a,"ok" if facts else "unavailable",facts,"Recorded progress for up to ten active goals. Future funding is unconfirmed.",
                      [f'plan/{w["revision"]}/{w["twin"]}'],source="P07",coverage="recorded")
    return result(p,a,"clarify")
