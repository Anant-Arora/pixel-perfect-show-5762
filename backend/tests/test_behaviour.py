from datetime import date,datetime,timezone,timedelta
from unittest import TestCase
from app.behaviour.features import analyse,budget_left,candidate
from app.behaviour.policy import Preferences,decide,replay,feedback
from app.behaviour.workspace import Experiment,progress,Purchase,projection,Journal

NOW=datetime(2026,2,20,12,tzinfo=timezone.utc)
TODAY=NOW.date()
PERMS=["financial","behavioural","notifications","recommendations"]
P=Preferences(enabled=True,topics=["budget","progress"])
F=dict(free=None,due=0,budget=100000,left=20000,increase=0,streams=0,reached=0,near=0,
       growth=None,repeat=0,positive=4)
ROWS=[dict(id=str(i),txn_date=d,minor=n,direction="debit",transaction_type="expense",
           merchant="Shop",category="Food") for i,(d,n) in enumerate([("2026-01-01",80000),("2026-02-20",30000)])]
IMPORTS=[dict(starts="2025-12-01",ends="2026-02-20",declared=True,receipt={"rows_rejected":0})]


def run_policy(records=None,key="1",now=NOW,p=P,f=F,permissions=PERMS):
    return decide({} if records is None else records,key,now,p,f,permissions,{"day":str(now.date())})


class TestHabits(TestCase):
    def test_default_disabled(self):
        self.assertEqual(run_policy(p=Preferences())["action"],"none")

    def test_withdraw_each_permission(self):
        for k in PERMS:
            self.assertEqual(run_policy(permissions=[x for x in PERMS if x!=k])["action"],"none")

    def test_dst(self):
        p=P.model_copy(update={"zone":"America/New_York","quiet_end":3})
        t=datetime(2026,3,8,6,59,tzinfo=timezone.utc)
        self.assertIn("quiet_hours",run_policy(p=p,now=t)["suppression"])
        self.assertEqual(run_policy(p=p,now=t+timedelta(minutes=1))["action"],"budget")
        self.assertEqual(run_policy(p=P,now=t)["action"],"none")

    def test_caps_and_retry(self):
        records={}
        run_policy(records)
        self.assertIsNone(run_policy(records))
        self.assertIn("daily",run_policy(records,"2")["suppression"])
        result=run_policy(records,"3",NOW+timedelta(days=2),P.model_copy(update={"weekly":1}))
        self.assertIn("weekly",result["suppression"])
        self.assertEqual(result["excluded"]["budget"],"already_shown")

    def test_replay(self):
        r=run_policy()
        self.assertTrue(replay(r))
        self.assertFalse(replay(dict(r,action="progress")))

    def test_feedback(self):
        r=run_policy()
        self.assertTrue(feedback(r,"dismissed",NOW))
        self.assertFalse(feedback(r,"helpful",NOW))
        self.assertTrue(replay(r))

    def test_no_signal_and_pause(self):
        self.assertIn("no_signal",run_policy(f=dict(F,positive=0,left=20001))["suppression"])
        self.assertIn("paused",run_policy(p=P.model_copy(update={"paused_until":NOW+timedelta(hours=1)}))["suppression"])

    def test_monthly(self):
        self.assertEqual(budget_left(ROWS,IMPORTS,TODAY,100000),70000)
        self.assertIsNone(budget_left(ROWS,[],TODAY,100000))

    def test_period(self):
        data=analyse(ROWS,IMPORTS,{},TODAY,30000,[])
        self.assertEqual(data["current"]["count"],1)
        self.assertEqual(data["category_delta"]["Food"],-50000)

    def test_missing(self):
        data=analyse([],[],{},TODAY,100,[])
        self.assertFalse(data["comparable"])
        self.assertIsNone(data["velocity_change"])

    def test_labels(self):
        labels={"1":{"intent":"planned"}}
        self.assertEqual(analyse(ROWS,IMPORTS,labels,TODAY,100,[])["current"]["intent"],{"planned":30000})
        labels["1"]["intent"]="unplanned"
        self.assertEqual(analyse(ROWS,IMPORTS,labels,TODAY,100,[])["current"]["intent"],{"unplanned":30000})
        self.assertEqual(candidate(ROWS[1],ROWS,labels)["suggestion"],"unknown")

    def test_no_future_label(self):
        history=[dict(ROWS[0],id=str(i)) for i in range(10)]
        labels={r["id"]:{"intent":"planned"} for r in history}
        self.assertEqual(candidate(ROWS[1],history,labels)["suggestion"],"planned")
        self.assertEqual(candidate(ROWS[0],history,labels)["suggestion"],"unknown")

    def test_experiment(self):
        exp=Experiment(start=TODAY,end=TODAY,objective="Measure",metric="gross",target=40000)
        r=progress(exp,ROWS,IMPORTS,{},TODAY,[])
        self.assertEqual((r["value"],r["baseline"],r["stage"]),(30000,0,"final"))
        self.assertEqual(progress(exp.model_copy(update={"state":"paused"}),ROWS,IMPORTS,{},TODAY,[]),{"stage":"paused"})

    def test_projection(self):
        q=Purchase(amount=1200,category="Food",day=TODAY,revision=1)
        self.assertEqual(projection(q,TODAY).alternatives[1].events[0].start,TODAY+timedelta(days=7))
        with self.assertRaises(ValueError):
            projection(q,TODAY+timedelta(days=1))

    def test_journal_schema(self):
        with self.assertRaises(ValueError):
            Journal(satisfaction=6)
        self.assertIsNone(Journal().again)

    def test_goal_impact_reconciles(self):
        from types import SimpleNamespace as Obj
        from unittest.mock import patch
        from uuid import UUID
        from app.planning.model import Source,Goal
        from app.behaviour.workspace import reflection
        src=Source(account=UUID(int=1),day=TODAY,known=NOW,currency="INR",zone="UTC",
            scale=2,ledger=1,twin=1,generation=1,opening=10000,reserved=2000,
            goals=(Goal(id=UUID(int=2),name="Test",target=5000,planned=5000,deadline=TODAY+timedelta(days=20)),),dues=())
        q=Purchase(amount=6000,category="Food",day=TODAY,revision=1,budget=100000)
        with patch("app.api.planning.snapshot",return_value=src),patch("app.forecast.service.predict",return_value=Obj(status="insufficient",reasons=[],bands={})):
            result=reflection(q,({"id":"a"},Obj(ends=TODAY),True,{}),ROWS,IMPORTS)
        self.assertEqual(result["budget_after"],64000)
        self.assertEqual([s["goals"][0]["gap"] for s in result["scenarios"]],[0,3000,0])
        self.assertIsNone(result["baseline_band"])

    def test_revoke_before_delivery(self):
        from app.api import behaviour as api
        from types import SimpleNamespace as Obj
        from unittest.mock import patch,Mock
        from fastapi import HTTPException
        original=Mock(body={"preferences":P.model_dump(mode="json")},permissions=PERMS)
        with patch.object(api,"Store",side_effect=[original,HTTPException(403,"Withdrawn")]),patch.object(api,"summary",return_value=({"source":{"day":str(TODAY)}},Mock(),(),[],[])),patch.object(api,"signals",return_value=F):
            with self.assertRaises(HTTPException) as exc:
                api.opportunity(Obj(),"a","k")
            self.assertEqual(exc.exception.status_code,403)

    def test_journal_requires_separate_permission(self):
        from app.api import behaviour as api
        from unittest.mock import patch,Mock
        from fastapi import HTTPException
        with patch.object(api,"require",side_effect=HTTPException(403,"Denied")) as guard,patch.object(api,"get_supabase_service_client") as client:
            owner=Mock()
            with self.assertRaises(HTTPException):
                api.journal_list(owner,"a")
            guard.assert_called_once_with(owner.db,"financial","journal")
            client.assert_not_called()

    def test_session_recheck_uses_postgrest_signature(self):
        from app.api import behaviour as api
        from unittest.mock import Mock
        from fastapi import HTTPException
        guard=api.Store.__new__(api.Store)
        guard.owner=Mock()
        guard.owner.db.rpc.return_value.execute.return_value.data=False
        with self.assertRaises(HTTPException):
            guard.call("check")
        guard.owner.db.rpc.assert_called_once_with("active_session", {})
