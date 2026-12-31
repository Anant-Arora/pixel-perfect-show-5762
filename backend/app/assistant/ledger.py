from datetime import date,timedelta
from decimal import Decimal, ROUND_HALF_UP
from itertools import islice
from time import monotonic
from fastapi import HTTPException
from app.ledger.service import pages
from app.ledger.facts import reconcile, recurring, signed, advance
from app.behaviour.features import budget_left
from .render import fact, result

DAY=timedelta(days=1)


def rounded(n,d):
    return int((Decimal(n)/d).quantize(Decimal(1),rounding=ROUND_HALF_UP))


def snapshot(db,p,deadline):
    def collect(table,fields,published=False):
        out=[]
        for row in islice(pages(db,table,p.account_id,fields,published),50001):
            if monotonic()>deadline or len(out)>=50000:
                raise HTTPException(503,"Narrow the account history.")
            if row["account_id"]!=str(p.account_id):
                raise HTTPException(403,"Account mismatch.")
            out.append(row)
        return out
    return (collect("transactions","account_id,id,txn_date,minor,direction,merchant,category,transaction_type"),
            collect("ledger_imports","account_id,id,starts,ends,declared,receipt",True))


def ledger(p,a,rows,imports):
    k=p.intent
    if p.salary:
        days=[r["txn_date"] for r in rows if r["category"]=="Salary" and r["direction"]=="credit"
              and r["transaction_type"]=="income" and r["txn_date"]<=str(p.ends)]
        if not days:
            return result(p,a,"unavailable")
        p=p.model_copy(update={"starts":date.fromisoformat(max(days))})
        if (p.ends-p.starts).days>365:
            return result(p,a,"clarify")
    filtered=[r for r in rows if (not p.category or r["category"]==p.category)
              and (not p.merchant or r["merchant"].casefold()==p.merchant.casefold())
              and (not p.reference or r["id"]==str(p.reference))]
    start,end=p.starts,p.ends
    selected=sorted((r for r in filtered if str(start)<=r["txn_date"]<=str(end)),
                    key=lambda r:(r["txn_date"],r["id"]),reverse=True)
    f=reconcile(a,filtered,imports,start,end)
    t=f["totals"]
    if (t["count"]!=len(selected) or t["net"]!=sum(map(signed,selected))
        or t["expenditure"]!=t["gross"]-t["refunds"] or t["income"]-t["expenditure"]!=t["savings"]):
        raise ValueError("Reconciliation failed")
    refs=["import/"+str(i) for i in f["imports"][:5]]
    if k=="search":
        page=selected[p.offset:p.offset+10]
        facts=[fact("entry",signed(r),detail=r["txn_date"]+" · "+r["merchant"],source=r["id"]) for r in page]
        return result(p,a,"ok" if page else "unavailable",facts,"Posted entries only. Credits positive, debits negative.",
                      ["transaction/"+r["id"] for r in page],coverage=f["coverage"],more=len(selected)>p.offset+10)
    if f["coverage"]!="complete":
        return result(p,a,"incomplete")
    metric="gross" if p.gross else "expenditure"
    spent=t[metric]
    facts=[]
    method="Gross purchases" if p.gross else "Posted spending less refunds and reversals. Transfers excluded from spending."
    if k in ("summary","income","spend","savings","refunds","cashflow"):
        keys={"income":["income"],"spend":[metric],"savings":["savings"],"refunds":["refunds"],"cashflow":["net"],
              "summary":["income",metric,"refunds","savings","net"]}[k]
        facts=[fact("spend" if x=="expenditure" else x,t[x]) for x in keys]
        method+=" Savings use net spending. Cash flow includes transfers."
        if p.metric=="balance":
            if not f["balance_coverage"] or p.category or p.merchant or p.reference:
                return result(p,a,"unavailable")
            facts.insert(0,fact("balance",f["closing"]))
    elif k=="velocity":
        facts=[fact("daily",rounded(spent,f["covered_days"])),fact("spend",spent),fact("days",f["covered_days"],"days",detail="Covered days")]
        method+=" Divide by covered calendar days, rounded half up."
    elif k=="budget":
        if start.day!=1 or (start.year,start.month)!=(end.year,end.month) or p.category or p.merchant or p.reference or not p.budget_minor:
            return result(p,a,"clarify")
        left=budget_left(rows,imports,end,p.budget_minor)
        if left!=p.budget_minor-t["expenditure"]:
            raise ValueError
        facts=[fact("remaining",left),fact("limit",p.budget_minor,source="input"),fact("spend",t["expenditure"])]
        method="Monthly input limit less posted net spending through the selected date. Negative means over budget."
    elif k in ("category","merchant"):
        data=f["categories" if k=="category" else "merchants"]
        facts=[fact("group",v,detail=label) for label,v in sorted(data.items(),key=lambda x:(-x[1],x[0]))[:10]]
        method="Top gross purchase groups by amount, excluding refunds and transfers."
    elif k=="recurring":
        facts=[fact("candidate",r["typical_minor"],detail=r["merchant"]+" · "+r["cadence"]) for r in recurring(selected,end)[:10]]
        method="Typical amount for repeated purchases. Active subscriptions are unconfirmed."
    elif k=="scenario":
        if not p.pct:
            return result(p,a,"clarify")
        saving=rounded(spent*p.pct,100)
        facts=[fact("reduced",spent-saving),fact("savings",saving),fact("before",spent),fact("reduction",p.pct*100,"bps",source="input")]
        method="Hypothetical reduction on observed spending, rounded to nearest minor unit. Other flows unchanged."
    elif k=="compare":
        if start.day==1 and (start.year,start.month)!=(end.year,end.month):
            windows=[]
            while start<=end:
                nxt=advance(start,1)
                # Match elapsed calendar days when the current month is partial.
                cutoff=nxt-DAY if (end+DAY).day==1 else min(nxt-DAY,start+(end.day-1)*DAY)
                windows.append((start,cutoff))
                start=nxt
        else:
            prev=advance(start,-1) if start.day==1 else start-(end-start)-DAY
            last=min(start-DAY,prev+(end-start)) if end+DAY!=advance(start,1) else start-DAY
            windows=[(prev,last),(start,end)]
        if len(windows)>12:
            return result(p,a,"clarify")
        periods=[reconcile(a,filtered,imports,l,h) for l,h in windows]
        if any(x["coverage"]!="complete" for x in periods):
            return result(p,a,"incomplete")
        selected=[row for row in selected if any(str(l)<=row["txn_date"]<=str(h) for l,h in windows)]
        prev,now=periods[-2:]
        base=prev["totals"][metric]
        delta=now["totals"][metric]-base
        facts=[fact("change",delta)]
        if base>0:
            facts.append(fact("rate",rounded(delta*10000,base),"bps"))
        for x in periods:
            facts.append(fact("spend",x["totals"][metric],detail=f'{x["starts"]} – {x["ends"]}'))
            refs.extend("import/"+str(i) for i in x["imports"][:1])
        diffs={m:now["merchants"].get(m,0)-prev["merchants"].get(m,0) for m in set(now["merchants"])|set(prev["merchants"])}
        facts.extend(fact("delta",diffs[m],detail=m) for m in sorted(diffs,key=lambda m:(-diffs[m],m))[:5])
        method+=" Last two displayed periods compared. Merchant deltas are gross contributors, not causes. Rate omitted for nonpositive base."
    else:
        return result(p,a,"clarify")
    facts.append(fact("count",len(selected),"count"))
    refs.extend("transaction/"+r["id"] for r in selected[:5])
    return result(p,a,"ok" if len(facts)>1 else "unavailable",facts,method,refs,
                  source="Scenario" if k=="scenario" else "P03")
