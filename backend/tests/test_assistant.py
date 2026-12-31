from datetime import date, timedelta
from types import SimpleNamespace as Obj
from unittest.mock import Mock, patch
from uuid import UUID

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.deps import authenticate
from app.assistant import engine, services, provider
from app.assistant.contracts import Query
from app.assistant.language import amount, normalize
from app.assistant.ledger import snapshot
from app.ledger.facts import reconcile
from assistant_benchmark import ACCOUNT, A, CLOCK, IMPORT, OWNER, ROWS
from main import app

TODAY=CLOCK.date()


@pytest.fixture
def ask(monkeypatch):
    monkeypatch.setattr(engine,"account",lambda db,aid:ACCOUNT)
    monkeypatch.setattr(engine,"require",lambda *args:None)
    monkeypatch.setattr(engine,"snapshot",lambda *args:(ROWS,[IMPORT]))
    return lambda q,**kw:engine.run(OWNER,Query(question=q,account_id=A,**kw),CLOCK)


@pytest.mark.parametrize("text,n",[("₹500",500),("5k",5000),("20 thousand",20000),
    ("1.5 lakh",150000),("2 crore",20000000),("5 hazaar",5000),("dedh lakh",150000),
    ("pachis hazaar",25000),("५० हजार",50000)])
def test_money(text,n):
    assert amount(normalize(text),2)==100*n


@pytest.mark.parametrize("text",["-500","0","₹12.345","5k or 6k","100,2"])
def test_invalid_amount(text):
    assert amount(text,2) is None


def test_scope_and_pagination(ask):
    r=ask("transactions this financial year",offset=1000)
    assert len(r.facts)==10 and r.more
    assert r.facts[0].source==ROWS[-1001]["id"]
    d=ask("Spending this financial year")
    dashboard=reconcile(ACCOUNT,ROWS,[IMPORT],date(2026,4,1),TODAY)
    assert d.facts[0].value==dashboard["totals"]["expenditure"]
    assert d.facts[-1].value==1100
    assert ask("cash flow today").facts[0].value==20274-3775-1174+50
    assert ask("Show transactions",reference=ROWS[-1]["id"]).facts[0].value==50


def test_turns(ask):
    r=ask("Food expenses previous month")
    for q in ["Explain that in Hindi","Exclude refunds","What if I reduced it by 20%?"]:
        follow=ask(q,context=r.plan)
        assert follow.plan.category==r.plan.category and follow.plan.starts==r.plan.starts
    assert follow.facts[0].value+follow.facts[1].value==r.facts[0].value
    assert "खर्च" in ask("Explain that in Hindi",context=r.plan).answer
    assert ask("Spending since my last salary").plan.starts==TODAY
    for updates in [dict(revision=6),dict(account_id=UUID(int=40))]:
        with pytest.raises(HTTPException) as error:
            ask("Explain that",context=r.plan.model_copy(update=updates))
        assert error.value.status_code==409


def test_budget_and_comparison(ask):
    r=ask("budget",budget_minor=90000)
    assert r.facts[0].value==90000-ask("spending").facts[0].value
    c=ask("Compare food expenses for the last three months")
    assert c.facts[0].value==c.facts[4].value-c.facts[3].value
    assert c.facts[1].value==round(c.facts[0].value*10000/c.facts[3].value)
    assert ask("Which merchant contributed the most?",context=c.plan).plan.intent=="compare"
    assert ask("Save extra 5k monthly for six months").facts[0].value==3000000


def test_recurring_and_missing(ask,monkeypatch):
    rows=[dict(ROWS[-3],txn_date=str(TODAY-timedelta(days=i*7))) for i in range(4)]
    monkeypatch.setattr(engine,"snapshot",lambda *args:(rows,[IMPORT]))
    assert ask("subscriptions").facts[0].value==3775
    monkeypatch.setattr(engine,"snapshot",lambda *args:(rows,[]))
    r=ask("income")
    assert r.status=="incomplete" and not r.facts


def test_scope_checks(ask,monkeypatch):
    with pytest.raises(ValidationError):
        Query(account_id=A,question="income",user_id=A)
    monkeypatch.setattr(engine,"account",lambda *args:dict(ACCOUNT,user_id=A))
    with pytest.raises(HTTPException) as e:
        ask("income")
    assert e.value.status_code==404
    with patch("app.assistant.ledger.pages",return_value=[{"account_id":"foreign"}]),pytest.raises(HTTPException):
        snapshot(None,Obj(account_id=A),float("inf"))


def test_withdrawal_and_outage(ask):
    with patch.object(engine,"require",side_effect=lambda _,*keys:denied() if "memory" in keys else None):
        with pytest.raises(HTTPException):
            ask("spending",remember=True)
    with patch.object(provider,"require"),patch.object(provider.Gemini,"choose",side_effect=TimeoutError) as call:
        assert ask("spending").status=="ok"
        call.assert_not_called()
        assert ask("Define budget",suggest_related=True).evidence==["glossary/v1/budget"]
        assert all(v in engine.KB for v in call.call_args.args[0])
    with patch.object(provider,"require"),patch.object(provider.Gemini,"choose",return_value=Obj(topic="₹9999")):
        assert "9999" not in ask("Define budget",suggest_related=True).model_dump_json()


def denied():
    raise HTTPException(403)


def test_behaviour(ask):
    with patch.object(services,"require",side_effect=HTTPException(403)),patch.object(services.behaviour,"summary") as read:
        with pytest.raises(HTTPException):
            ask("habits")
        read.assert_not_called()
    data=dict(source=dict(revision=7,day=str(TODAY)),weekly=[{},{}],positive_weeks=1)
    with patch.object(services,"require"),patch.object(services.behaviour,"summary",return_value=(data,Obj(args={"expected":1,"epoch":2}))):
        assert [v.value for v in ask("habits").facts]==[1,2]


@pytest.mark.parametrize("q",["net worth","assets","liquidity","financial position three months ago","emergency reserve"])
def test_twin(ask,q):
    day=Obj(net_worth=600,assets=700,debt=100,liquidity=400)
    def state(owner,ccy,start,end):
        return Obj(owner=owner.id,currency=ccy,scale=2,ledger_revisions={A:7},starts=start,ends=end,
            quality={"reasons":[]},history=[day],revision=10,known=CLOCK,
            indicators={"Runway days":Obj(numerator=12000,denominator=200,reason=None)})
    with patch.object(services.twin,"state",side_effect=state):
        r=ask(q)
        assert r.source=="P05"
        if "ago" in q:
            assert r.plan.ends==date(2026,9,30)
        if "reserve" in q:
            assert r.facts[0].value==60


def test_forecast(ask):
    band=Obj(floor=0,low=10,median=20,high=30,ceiling=40)
    f=Obj(owner=OWNER.id,account=A,currency="INR",scale=2,end=TODAY,horizon=30,ledger_revision=7,
          bands={"spend":band},status="limited",days=92,version="v",revision=1,known=CLOCK,risks={})
    with patch.object(services.forecast,"forecast",return_value=f):
        assert [x.value for x in ask("Forecast next month").facts]==[20,10,30]
        f.days=20
        assert ask("forecast").status=="unavailable"
        f.days=92
        band.median=100
        assert not ask("forecast").facts


def test_planning(ask):
    data=dict(ledger=7,day=TODAY,currency="INR",revision=3,twin=1,goals=[dict(id=A,name="Goal",target=500,funded=350,deadline=TODAY)])
    with patch.object(services.planning,"workspace",return_value=data):
        assert [f.value for f in ask("goals").facts]==[350,500]
    with patch.object(services.behaviour,"reflect",return_value=dict(account=A,currency="INR",as_of=TODAY,
            revision=7,available=60000,after=10000,scenarios=[],twin=4,planning=2)):
        assert ask("Buy ₹500").facts[0].value==10000
    assert ask("Salary delayed").status=="clarify"
    src=Obj(ledger=7,day=TODAY,account=A,twin=1,generation=1)
    with patch.object(services.planning,"load"),patch.object(services.planning,"snapshot",return_value=src),patch.object(
            services.planning,"execute",return_value=Obj(results=[Obj(closing=100),Obj(closing=40)])):
        r=ask("Salary delayed",payday=TODAY+timedelta(days=4),delay_days=30,salary_minor=60)
        assert r.facts[2].value==-60


def test_authenticated_history():
    db=Mock()
    app.dependency_overrides[authenticate]=lambda:Obj(id=OWNER.id,db=db)
    try:
        with TestClient(app) as c,patch("app.api.ledger.require"),patch("app.api.routes_ai.require") as required:
            db.table.return_value.select.return_value.eq.return_value.eq.return_value.order.return_value.range.return_value.execute.return_value.data=[]
            assert c.get("/v1/assistant/history").json()==[]
            assert c.delete("/v1/assistant/history?thread="+A).status_code==200
            db.table.return_value.delete.return_value.eq.assert_called_with("user_id",OWNER.id)
            required.side_effect=HTTPException(403)
            assert c.get("/v1/assistant/history").status_code==403
    finally:
        app.dependency_overrides.clear()



@pytest.mark.parametrize("question,follow,lang",[
    ("Food spending yesterday","What if I reduced it by 20%?","en"),
    ("बीता कल खाने का खर्च","इसे 20% कम कर दूँ?","hi"),
    ("Beeta kal khane pe kitna kharch","What if I reduced it by 20%?","hinglish")])
def test_language_scenario(ask,question,follow,lang):
    r=ask(question,language=lang)
    assert r.facts[0].value==3774
    next_turn=ask(follow,context=r.plan,language=lang)
    assert next_turn.plan.language==lang
    assert next_turn.facts[0].value==3019
    assert next_turn.facts[1].value==755


def test_planning_engine_through_conversation(ask):
    from app.planning.model import Source, Goal
    src=Source(account=A,currency="INR",zone=ACCOUNT["zone"],scale=2,day=TODAY,known=CLOCK,
               ledger=7,twin=1,generation=1,opening=500000,reserved=0,dues=(),
               goals=(Goal(id=A,name="Book",target=60000,planned=10000,deadline=date(2027,6,30)),))
    with patch.object(services.planning,"load"),patch.object(services.planning,"snapshot",return_value=src),patch.object(services.planning,"require"):
        goal=ask("Can I reach my savings target within six months?")
        assert [v.value for v in goal.facts]==[60000,60000]
        late=ask("What if my salary is delayed?",payday=date(2027,1,20),delay_days=17,salary_minor=80000)
        assert [v.value for v in late.facts[:3]]==[580000,500000,-80000]


def test_incomplete_and_ambiguous(ask):
    assert ask("How much did I spend at Nonesuch?").status=="clarify"
    assert ask("What if I reduce it by 1.5%?").status=="clarify"
    assert ask("What happens if I save an additional ₹5,000 monthly?").status=="clarify"
    assert ask("Budget overrun forecast").status=="clarify"
    assert ask("Forecast seven months ahead").status=="clarify"
    assert ask("My account balance").status=="unavailable"


def test_mid_month_comparison(ask):
    r=engine.run(OWNER,Query(account_id=A,question="Compare food expenses for the last three months and explain why this month is higher"),CLOCK.replace(day=15))
    assert [f.detail for f in r.facts if f.label=="spend"]==[
        "2026-10-01 – 2026-10-15","2026-11-01 – 2026-11-15","2026-12-01 – 2026-12-15"]


def test_forced_change_before_response(ask):
    with patch.object(engine,"account",side_effect=[ACCOUNT,dict(ACCOUNT,revision=8)]):
        with pytest.raises(HTTPException) as e:
            ask("Spending")
        assert e.value.status_code==409
