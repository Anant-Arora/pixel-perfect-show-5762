from datetime import date
from typing import Literal
from uuid import UUID
from pydantic import Field, StrictBool, model_validator
from app.planning.model import Record, Money, Plan, Branch, Event, Assumptions
from app.behaviour.features import period, budget_left, DAY

class Label(Record):
    intent: Literal["unknown","planned","unplanned","recurring"]="unknown"
    need: Literal["unknown","essential","discretionary"]="unknown"


class Journal(Label):
    feeling: str = Field("",max_length=64)
    context: str = Field("",max_length=240)
    satisfaction: int | None = Field(None,ge=1,le=5,strict=True)
    notes: str = Field("",max_length=2000)
    again: StrictBool | None = None


class Experiment(Record):
    objective: str = Field(min_length=1,max_length=100)
    start: date
    end: date
    metric: Literal["gross","discretionary","unplanned","category","repeated_small","goal"]
    target: Money
    category: str = Field("",max_length=64)
    goal: UUID | None = None
    small: Money = 0
    state: Literal["active","paused","cancelled"]="active"

    @model_validator(mode="after")
    def valid(self):
        if not 0 <= (self.end-self.start).days < 90 or self.start.year < 1901:
            raise ValueError("Choose 1 to 90 days")
        if (self.metric=="category" and not self.category) or (self.metric=="goal" and not self.goal) or (self.metric=="repeated_small" and not self.small):
            raise ValueError("Missing measure")
        return self


def progress(exp, rows, imports, labels, today, history):
    if exp.state!="active" or today<exp.start:
        return {"stage":exp.state if exp.state!="active" else "scheduled"}
    end=min(today,exp.end)
    def calculate(start,stop):
        data=period(rows,imports,labels,start,stop,exp.small)
        if exp.metric=="goal":
            records=[h for h in history if h["goal"]["id"]==str(exp.goal) and h["day"]<=str(stop)]
            before=[h for h in records if h["day"]<str(start)]
            return records[-1]["goal"]["funded"]-before[-1]["goal"]["funded"] if before else None
        if not data["complete"]:
            return None
        if exp.metric in ("unplanned","discretionary"):
            groups=data["intent" if exp.metric=="unplanned" else "need"]
            return None if groups.get("unknown") else groups.get(exp.metric,0)
        if exp.metric=="category":
            return data["categories"].get(exp.category,0)
        return data[exp.metric]
    return dict(stage="final" if today>=exp.end else "tracking",value=calculate(exp.start,end),
                baseline=calculate(exp.start-(end-exp.start)-DAY,exp.start-DAY),through=str(end))


class Purchase(Record):
    amount: Money = Field(gt=0)
    category: str = Field(min_length=1,max_length=64)
    day: date
    context: str = Field("",max_length=160)
    budget: Money | None = Field(None,gt=0)
    revision: int = Field(ge=0,strict=True)


def projection(body, today):
    offset=(body.day-today).days
    if not 0<=offset<=23:
        raise ValueError("Choose today or the next 23 days.")
    return Plan(alternatives=tuple(Branch(name=name,events=(Event(kind="purchase",start=today+DAY*days,
        amount=body.amount),)) for name,days in (("Purchase",max(1,offset)),("One week later",offset+7))))


def reflection(body,ctx,rows,imports):
    from app.api.planning import snapshot
    from app.forecast.service import predict
    from app.planning.engine import compare
    a,s,single,_=ctx
    p=projection(body,s.ends)
    src=snapshot(ctx,p)
    # Permit planned contributions only from available liquidity. No unrecorded income.
    cap=sum(g.planned*(5 if g.frequency=="weekly" else 1) for g in src.goals if not g.archived)
    p=p.model_copy(update={"assumptions":Assumptions(surplus=min(10**11,cap))})
    results=compare(src,p)
    forecast=predict(s,a["id"],30,body.budget,single)
    band=forecast.bands.get("balance")
    same=body.day.replace(day=1)==s.ends.replace(day=1)
    left=budget_left(rows,imports,s.ends,body.budget) if same else body.budget
    free=src.opening-src.reserved-sum(g.funded for g in src.goals if not g.archived)
    return dict(category=body.category,day=str(body.day),amount=body.amount,opening=src.opening,
        available=free,reserved=src.reserved,after=free-body.amount,
        reserve_gap=max(0,body.amount-free) if single else None,
        remaining=left,budget_after=None if left is None else left-body.amount,
        budget_basis="Current posted month" if same else "Future month assuming no other spending",
        obligations=src.dues, warnings=src.warnings,forecast_status=forecast.status,
        forecast_reasons=forecast.reasons,baseline_band=[band.low,band.high] if band else None,
        scenarios=[dict(name=r.name,closing=r.closing,minimum=r.minimum,available=r.available,
                        goals=[g.model_dump(mode="json") for g in r.goals]) for r in results],
        note="30-day planning uses recorded obligations and planned goal contributions from available cash only. Today's purchase enters the next projection day. Forecast range is a separate baseline.")
