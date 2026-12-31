"""No background transport. Each unique in-app opportunity is evaluated once."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from typing import Literal
from pydantic import Field, StrictBool, model_validator
from app.planning.model import Record, Money

VERSION = "habits/1"
Topic = Literal["pressure","commitment","budget","price","recurring","goal","milestone","change","reflection","progress"]
ORDER = list(Topic.__args__)


class Preferences(Record):
    enabled: StrictBool = False
    zone: str = Field("UTC", max_length=64)
    quiet_start: int = Field(22, ge=0, le=23, strict=True)
    quiet_end: int = Field(7, ge=0, le=23, strict=True)
    daily: int = Field(1, ge=0, le=2, strict=True)
    weekly: int = Field(3, ge=0, le=7, strict=True)
    cooldown_hours: int = Field(72, ge=24, le=672, strict=True)
    paused_until: datetime | None = None
    topics: list[Topic] = Field(default_factory=list,max_length=10)
    budget: Money | None = Field(None,gt=0)
    small: Money | None = Field(None,gt=0)

    @model_validator(mode="after")
    def valid(self):
        try:
            ZoneInfo(self.zone)
        except (ZoneInfoNotFoundError,ValueError):
            raise ValueError("Invalid zone") from None
        if self.paused_until and not self.paused_until.tzinfo:
            raise ValueError("Offset required")
        return self


def triggers(f):
    checks = [
        ("pressure", f["due"]>0 and f["free"] is not None and f["free"] < f["due"], "Recorded commitments exceed available funds."),
        ("commitment", f["due"]>0, "Review recorded commitments due within seven days."),
        ("budget", f["budget"] and f["left"] is not None and f["left"]*5<=f["budget"], "At least 80% of this month's budget is recorded."),
        ("price", f["increase"]>0, "A possible recurring payment increased. Check whether it is the same service."),
        ("recurring", f["streams"]>0, "Repeated payment intervals may be worth reviewing."),
        ("milestone", f["reached"]>0, "A recorded goal has reached its target."),
        ("goal", f["near"]>0, "An active goal with a remaining balance is due within 30 days."),
        ("change", f["growth"] is not None and f["growth"]>=0.25, "Recorded spending rose at least 25% across two covered 28-day windows."),
        ("reflection", f["repeat"]>=3, "Would you like to review a repeated purchase?"),
        ("progress", f["positive"]>=4, "At least four covered weeks show positive net savings."),
    ]
    return [(k,msg) for k,active,msg in checks if active]


def evaluate(inputs):
    p = Preferences.model_validate(inputs["preferences"])
    now = datetime.fromisoformat(inputs["at"])
    h = now.astimezone(ZoneInfo(p.zone)).hour
    prior = inputs["prior"]
    gates = []
    if not {"financial","behavioural","notifications","recommendations"} <= set(inputs["permissions"]):
        gates.append("permission")
    if not p.enabled:
        gates.append("disabled")
    if p.paused_until and now < p.paused_until:
        gates.append("paused")
    if (h-p.quiet_start)%24 < (p.quiet_end-p.quiet_start)%24:
        gates.append("quiet_hours")
    for days,cap,name in [(1,p.daily,"daily"),(7,p.weekly,"weekly")]:
        if sum(now-datetime.fromisoformat(r["at"])<timedelta(days=days) for r in prior)>=cap:
            gates.append(name)
    signals = triggers(inputs["facts"])
    if not signals:
        gates.append("no_signal")
    rejected, choices = {}, []
    for k,msg in signals:
        events = [r for r in prior if r["action"]==k]
        if k not in p.topics:
            rejected[k]="topic_off"
        elif any(r["period"]==inputs["period"] for r in events):
            rejected[k]="already_shown"
        elif any(now-datetime.fromisoformat(r["at"]) < timedelta(hours=p.cooldown_hours) or
                 (r.get("until") and datetime.fromisoformat(r["until"])>now) for r in events):
            rejected[k]="cooldown"
        else:
            choices.append((k,msg))
    if not gates and not choices:
        gates.append("no_eligible_topic")
    action, message = ("none","No reminder selected.") if gates else choices[0]
    return dict(action=action, explanation=message, suppression=gates, excluded=rejected,
                eligible=[] if gates else [k for k,_ in choices], triggered=[k for k,_ in signals])


def decide(records, key, now, prefs, facts, permissions, source):
    if key in records:
        return None
    prior = [{k:r.get(k) for k in ("at","period","action","until")}
             for r in records.values() if r["action"]!="none"]
    inputs = dict(at=now.isoformat(), preferences=prefs.model_dump(mode="json"),
                  facts=facts, permissions=sorted(set(permissions)&{"financial","behavioural","recommendations","notifications"}), prior=prior, period=source["day"][:7])
    entry = dict(id=key, version=VERSION, source=source, inputs=inputs, at=inputs["at"],
                 period=inputs["period"],feedback=None,**evaluate(inputs))
    records[key]=entry
    return entry


def replay(record):
    if record["version"]!=VERSION:
        return False
    result=evaluate(record["inputs"])
    return all(record[k]==v for k,v in result.items())


def feedback(entry, event, now):
    if entry["action"]=="none" or entry["feedback"]:
        return False
    entry["feedback"]=event
    if event!="helpful":
        entry["until"]=(now+timedelta(hours=72)).isoformat()
    return True
