"""Run only against ephemeral provider.sql and loopback PostgREST. Auth provider is stubbed."""

from datetime import date, timedelta
import os
import secrets
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import httpx
import jwt
import psycopg
from fastapi.testclient import TestClient
from postgrest import SyncPostgrestClient

from app.api.deps import Identity, authenticate
from main import app

assert os.environ["PGHOST"] == "127.0.0.1"
url = "http://127.0.0.1:34789"
secret = secrets.token_hex(32)
A, B = str(uuid4()), str(uuid4())


def rest(user, role="authenticated"):
    token = jwt.encode(
        dict(role=role, sub=user, session_id=user), secret, algorithm="HS256"
    )
    return SyncPostgrestClient(url).auth(token)


def exercise(db):
    for user in (A, B):
        db.execute("insert into auth.users values(%s)", (user,))
        db.execute("insert into auth.sessions values(%s,%s,null)", (user, user))
        rest(user).rpc(
            "record_consent",
            dict(scope="financial", allowed=True, version="2026-12-26"),
        ).execute()

    def login(user):
        identity = Identity(user, "demo@example.invalid", rest(user))
        app.dependency_overrides[authenticate] = lambda: identity

    login(A)

    def call(method, path, status=200, **kwargs):
        # Model the planning UI as a distinct test device under the same production rate limit.
        device = habits if "/behaviour" in path else studio if "/planning" in path else client
        response = device.request(method, path, **kwargs)
        assert response.status_code == status, (
            path,
            response.status_code,
            response.text[:150],
        )
        return response.json()

    def post(path, **kwargs):
        return call("POST", path, **kwargs)

    def get(path, **kwargs):
        return call("GET", path, **kwargs)

    def preview(blob, **kwargs):
        return post(
            base + "/imports/preview", files={"file": ("bank.csv", blob)}, **kwargs
        )

    def publish(i, **kwargs):
        return post(
            base + "/imports/" + i["id"] + "/confirm",
            json={"revision": i["revision"]},
            **kwargs,
        )

    def count():
        return db.execute(
            "select count(*) from transactions where user_id=%s", (A,)
        ).fetchone()[0]

    with (
        TestClient(app) as client,
        TestClient(app, client=("127.0.0.4", 50003)) as assistant,
        TestClient(app, client=("127.0.0.3",50002)) as habits,
        patch("app.api.behaviour.get_supabase_service_client",side_effect=lambda:rest(A,"service_role")),
        TestClient(app, client=("127.0.0.2", 50001)) as studio,
        patch(
            "app.api.planning.get_supabase_service_client",
            return_value=rest(A, "service_role"),
        ),
        patch(
            "app.ledger.service.get_supabase_service_client",
            return_value=rest(A, "service_role"),
        ),
    ):
        a = post(
            "/v1/accounts",
            json=dict(
                label="Current",
                zone="Asia/Kolkata",
                currency="INR",
                opening_day="2026-01-01",
                opening_minor=10000,
            ),
        )
        base = "/v1/accounts/" + a["id"]
        planning = base + "/planning"
        workspace = get(planning)
        assert workspace["opening"] == 10000
        stamp = {k: workspace[k] for k in ("day", "revision", "twin")}
        tomorrow = date.fromisoformat(stamp["day"]) + timedelta(days=1)
        goal = dict(
            id=str(uuid4()),
            name="Tuition",
            target=15000,
            funded=8000,
            deadline=str(tomorrow),
        )
        cmd = dict(stamp, action="goal", goal=goal, id=goal["id"], request=str(uuid4()))

        def put(body, status=200):
            return call("PUT", planning, status=status, json=body)

        assert put(cmd) == put(cmd)
        put(dict(cmd, request=str(uuid4())), 409)
        stamp["revision"] = 1
        put(
            dict(cmd, **stamp, goal=dict(goal, protected=3000), request=str(uuid4())),
            422,
        )
        other = dict(goal, id=str(uuid4()), name="Travel")
        put(dict(cmd, **stamp, goal=other, id=other["id"], request=str(uuid4())), 422)
        plan = dict(
            alternatives=[
                dict(
                    name="Equipment",
                    events=[dict(kind="purchase", start=str(tomorrow), amount=3000)],
                )
            ]
        )
        run = post(planning + "/compare", json=dict(stamp, plan=plan))
        assert run["results"][1]["minimum"] == -1000
        post(
            planning + "/compare",
            json=dict(stamp, plan=dict(plan, samples=10)),
            status=422,
        )
        sid = str(uuid4())
        save = dict(
            stamp, action="save", request=str(uuid4()), id=sid, name="First", plan=plan
        )
        assert not put(save)["saved"][0]["stale"]
        saved = planning + "/saved/" + sid
        assert get(saved)["results"] == run["results"] and count() == 0
        assert get("/privacy/export")["account_plans"]
        assert not rest(B).table("account_plans").select("*").execute().data
        login(B)
        get(saved, status=404)
        login(A)
        blob = b"date,amount,merchant,ref\n2026-01-02,-1.01,Uber,A\n2026-01-02,-1.01,Uber,B\n2026-01-02,-1.01,Uber,A\n2026-01-03,-2,Shop,\n2026-01-03,-2,Shop,\n"

        def twin(**overrides):
            return get(
                "/v1/twin/state",
                params=dict(
                    {"currency": "INR", "starts": "2026-01-01", "ends": "2026-01-31"},
                    **overrides,
                ),
            )

        forecast_path = base + "/forecast"
        forecast_input = dict(end="2026-01-31", horizon=7)
        first = post(forecast_path, json=forecast_input)
        assert first["status"] == "insufficient" and first["owner"] == A
        before = twin()
        assert before["history"][-1]["closing"] == 10000
        i = preview(blob)
        assert count() == 0 and [r["status"] for r in i["rows"]] == [
            "ready",
            "ready",
            "duplicate",
            "ready",
            "ready",
        ]
        db.execute("""create function fail_summary() returns trigger language plpgsql as $$
          begin raise exception 'injected rollback'; end $$;
          create trigger rollback_test before insert on processed_statement_summaries
          for each row execute function fail_summary()""")
        try:
            publish(i, status=500)
            assert (
                count() == 0
                and not db.execute(
                    "select from uploads where id=%s", (i["id"],)
                ).fetchone()
            )
            assert get(base + "/imports/" + i["id"])["state"] == "preview"
        finally:
            db.execute(
                "drop trigger rollback_test on processed_statement_summaries; drop function fail_summary()"
            )
        with ThreadPoolExecutor(4) as pool:
            replies = list(pool.map(publish, [i] * 4))
        assert all(x == replies[0] for x in replies) and count() == 4
        assert preview(blob)["receipt"] == replies[0]
        preview(blob, data={"options": '{"order":"MDY"}'}, status=409)
        overlap = preview(blob + b"2026-01-04,10,Salary,D\n")
        assert (
            overlap["overlap"]
            and sum(r["status"] == "review" for r in overlap["rows"]) == 2
        )
        assert publish(overlap)["rows_accepted"] == 1 and count() == 5
        params = dict(starts="2026-01-01", ends="2026-01-31")
        facts = get(base + "/summary", params=params)
        assert facts["closing"] == 10398 and facts["totals"]["gross"] == 602
        assert get(saved)["stale"] and get(saved)["results"] == run["results"]
        changed = get(planning)
        rename = dict(
            action="rename",
            request=str(uuid4()),
            revision=2,
            twin=changed["twin"],
            day=changed["day"],
            id=sid,
            name="Updated",
        )

        def compete(_):
            return client.put(
                planning, json=dict(rename, request=str(uuid4()))
            ).status_code

        with ThreadPoolExecutor(2) as pool:
            assert sorted(pool.map(compete, range(2))) == [200, 409]
        assert get(planning)["saved"][0]["name"] == "Updated"
        assert not put(dict(rename, action="delete", request=str(uuid4()), revision=3))[
            "saved"
        ]
        get(saved, status=404)
        prior = twin()
        assert prior["history"][-1]["closing"] == facts["closing"]
        post(
            forecast_path,
            json=dict(forecast_input, revision=first["ledger_revision"]),
            status=409,
        )
        assert twin(known=before["known"]) == before
        row = get(base + "/transactions", params={"q": "uber"})["items"][0]
        edit = dict(
            revision=2,
            merchant="Taxi",
            category="Transport",
            kind="expense",
            remember=True,
        )
        assert (
            call("PUT", base + "/transactions/" + row["id"], json=edit)["revision"] == 3
        )
        root=base+"/behaviour"
        def permission(user,scope,enabled=True):
            rest(user).rpc("record_consent",dict(scope=scope,allowed=enabled,version="2026-12-26")).execute()

        get(root+"/summary",status=403)
        get(root+"/journal",status=403)
        check=dict(day=stamp["day"],amount=100,revision=3,category="Food")
        post(root+"/reflection",json=dict(check,revision=2),status=409)
        purchase=post(root+"/reflection",json=check)
        assert purchase["available"]-purchase["after"]==100
        for scope in ("journal","behavioural","recommendations","notifications"):
            permission(A,scope)
        entry=root+"/journal/"+row["id"]
        call("PUT",entry,json={"notes":"private synthetic"})
        call("PUT",entry,json={"notes":"edited synthetic"})
        assert get(root+"/export?scope=journal")["entries"][row["id"]]["notes"]=="edited synthetic"
        login(B)
        permission(B,"journal")
        get(root+"/journal",status=404)
        login(A)
        assert "edited synthetic" not in str(get(root+"/summary"))
        call("DELETE",entry)
        assert not get(root+"/journal")
        call("PUT",entry,json={"notes":"withdraw"})
        permission(A,"journal",False)
        get(root+"/journal",status=403)
        permission(A,"journal")
        assert not get(root+"/journal")
        call("PUT",root+"/preferences",json=dict(enabled=True,topics=["goal"],quiet_start=0,quiet_end=0))
        event=root+"/decisions/"+str(uuid4())
        with ThreadPoolExecutor(2) as pool:
            codes=list(pool.map(lambda _:habits.post(event).status_code,range(2)))
        assert 200 in codes and set(codes)<={200,409}
        records=get(root+"/decisions")
        assert len(records)==1 and records[0]["verified"]
        permission(A,"notifications",False)
        denied=post(root+"/decisions/"+str(uuid4()))
        assert denied["action"]=="none" and "permission" in denied["suppression"]
        call("DELETE",root)
        assert get(root+"/decisions")==[]
        permission(A,"behavioural",False)
        get(root+"/summary",status=403)
        print("P08 purchase, isolation, concurrent replay, erasure and withdrawal passed")
        history = get(base + "/transactions/" + row["id"] + "/history")
        assert (
            history["revision"] == 3
            and history["items"][0]["replacement"]["merchant"] == "Taxi"
        )
        assert "classification" not in history["items"][0]["previous"]
        assert (
            get(base + "/transactions", params={"merchant": "Taxi", "kind": "expense"})[
                "items"
            ][0]["id"]
            == row["id"]
        )
        assert not get(
            base + "/transactions", params={"merchant": "Taxi", "kind": "income"}
        )["items"]
        call("PUT", base + "/transactions/" + row["id"], json=edit, status=409)
        manual = dict(
            date="2026-01-10",
            amount="9.50",
            description="Uber",
            direction="debit",
            key="manual-001",
        )
        first = post(base + "/transactions", json=manual)
        assert post(base + "/transactions", json=manual) == first
        post(base + "/transactions", json=dict(manual, amount="10"), status=409)
        assert (
            get(base + "/transactions", params={"q": "Taxi"})["items"][0]["minor"]
            == 950
        )
        assert twin(known=prior["known"]) == prior
        assert twin()["corrections"]

        def event(label, kind, cls, minor, revision, **other):
            return dict(
                entity=str(uuid4()),
                request_id=str(uuid4()),
                effective="2026-01-02",
                revision=revision,
                kind=kind,
                data=dict(
                    currency="INR", class_name=cls, label=label, minor=minor, **other
                ),
            )

        write = "/v1/twin/events"
        with patch(
            "app.api.twin.get_supabase_service_client",
            return_value=rest(A, "service_role"),
        ):
            initial = twin()
            asset = event("Index", "asset", "mutual fund", 7000, initial["revision"])
            saved = post(write, json=asset)
            assert saved == post(write, json=asset)
            post(
                write,
                json=event("Index", "asset", "mutual fund", 10, saved["id"]),
                status=409,
            )
            loan = event("Fees", "debt", "education loan", 5000, saved["id"])
            post(write, json=loan)
            snapshot = twin()
            post(
                write,
                json=event(
                    "Inventory",
                    "scope",
                    "register complete",
                    None,
                    snapshot["revision"],
                ),
            )
            x = twin()
            assert x["history"][-1]["net_worth"] == 11448
            assert twin(known=initial["known"]) == initial
            with ThreadPoolExecutor(2) as pool:
                responses = list(
                    pool.map(
                        lambda n: client.post(
                            write,
                            json=dict(
                                loan,
                                request_id=str(uuid4()),
                                revision=x["revision"],
                                data=dict(loan["data"], minor=n),
                            ),
                        ),
                        [4000, 3000],
                    )
                )
            assert sorted(r.status_code for r in responses) == [200, 409]
            assert twin(known=x["known"]) == x
            assert twin()["history"][-1]["net_worth"] in (12448, 13448)
        exported = get("/privacy/export")
        assert len(exported["twin_events"]) >= 4 and exported["twin_days"]
        assert (
            len(exported["ledger_corrections"]) == 1
            and len(exported["transactions"]) == 6
        )
        # Transfer validation across a second and third owner-scoped account.
        for currency in ("USD", "INR"):
            peer = post(
                "/v1/accounts",
                json=dict(label="Other " + currency, currency=currency, zone="UTC"),
            )
            path = "/v1/accounts/" + peer["id"]
            post(
                path + "/transactions",
                json=dict(manual, direction="credit", description="inbound"),
            )
            tx = get(path + "/transactions")["items"][0]
            pair = dict(
                account_id=a["id"],
                id=get(base + "/transactions", params={"q": "Taxi"})["items"][0]["id"],
                peer_account=peer["id"],
                peer_id=tx["id"],
                revision=4,
                peer_revision=1,
            )
            if currency == "USD":
                post("/v1/transfers", json=pair, status=409)
                assert get(path + "/summary", params=params)["currency"] == "USD"
            else:
                result = post("/v1/transfers", json=pair)
                assert result["revision"] == 5 and result["peer_revision"] == 2
                assert get(path + "/summary", params=params)["totals"]["income"] == 0
                assert get(base + "/summary", params=params)["totals"]["gross"] == 602
        call(
            "PUT",
            base + "/transactions/" + pair["id"],
            json=dict(edit, revision=5),
            status=409,
        )
        login(B)
        assert get("/v1/accounts") == []
        assert assistant.post("/v1/ask",json=dict(account_id=a["id"],question="Income")).status_code==404
        assert not twin()["events"] and not twin()["evidence"]
        assert not get("/privacy/export")["twin_events"]
        post(forecast_path, json=forecast_input, status=404)
        get(base + "/transactions", status=404)
        get(base + "/imports/" + i["id"], status=404)
        publish(i, status=404)
        assert not get("/privacy/export")["ledger_keys"]
        post("/v1/transfers", json=pair, status=404)
        login(A)
        rest(A).rpc(
            "record_consent",
            dict(scope="financial", allowed=False, version="2026-12-26"),
        ).execute()
        get(planning, status=403)
        put(cmd, 403)
        publish(i, status=403)
        post(forecast_path, json=forecast_input, status=403)
        get("/v1/twin/state", params={"currency": "INR"}, status=403)
        assert rest(A, "service_role").rpc(
            "ledger_write",
            dict(
                subject=A,
                operation="confirm",
                payload={"account_id": a["id"], "import_id": i["id"]},
            ),
        ).execute().data == {"error": 403}
        rest(A).rpc(
            "record_consent",
            dict(scope="financial", allowed=True, version="2026-12-26"),
        ).execute()
        for n in (1000, 10000, 10001):
            data = (
                "date,amount,merchant,ref\n"
                + "".join(
                    f"2026-02-{1 if n == 1000 else 3:02},-0.11,Amazon,{n}-{j}\n"
                    for j in range(n)
                )
            ).encode()
            start = time.perf_counter()
            if n > 10000:
                preview(data, status=413)
                continue
            p = preview(data)
            middle = time.perf_counter()
            assert publish(p)["rows_accepted"] == n
            closed = time.perf_counter()
            period_args = dict(
                starts="2026-02-01" if n == 1000 else "2026-02-03", ends="2026-02-28"
            )
            report = twin(**period_args)
            assert report["period"]["gross"] == (11000 if n == 1000 else 110000)
            measured = time.perf_counter()
            historical = twin(known=report["known"], **period_args)
            assert historical == report
            old = time.perf_counter()
            tail = twin(starts="2026-02-04", ends="2026-02-04")
            target = next(p for p in tail["positions"] if p["entity"] == a["id"])
            assert target["minor"] == 9448 - (11000 if n == 1000 else 121000)
            print(
                f"Twin {report['period']['count']}: full {measured - closed:.3f}s historical {old - measured:.3f}s prefix {time.perf_counter() - old:.3f}s"
            )
            print(f"{n}: preview {middle - start:.3f}s publish {closed - middle:.3f}s")
        assert (
            len(
                get(base + "/transactions", params=dict(offset=1001, limit=100))[
                    "items"
                ]
            )
            == 100
        )
        assert (
            get(base + "/summary", params=dict(starts="2026-02-01", ends="2026-02-28"))[
                "totals"
            ]["gross"]
            == 121000
        )
        started = time.perf_counter()
        assert twin(starts="2026-02-01", ends="2026-02-28")["period"]["gross"] == 121000
        print(f"Twin 11000: full {time.perf_counter() - started:.3f}s")
        # A backdated posting must invalidate current closes but preserve the prior vintage.
        old_tail = twin(starts="2026-02-04", ends="2026-02-04")
        started = time.perf_counter()
        post(
            base + "/transactions",
            json=dict(manual, key="backdated-test", date="2026-02-02", amount="1.21"),
        )
        inserted = time.perf_counter()
        new_tail = twin(starts="2026-02-04", ends="2026-02-04")
        print(
            f"Twin 11001: backdated write {inserted - started:.3f}s updated close {time.perf_counter() - inserted:.3f}s"
        )
        assert new_tail["revision"] > old_tail["revision"]
        assert (
            next(p for p in new_tail["positions"] if p["entity"] == a["id"])["minor"]
            == 9448 - 121000 - 121
        )
        assert (
            twin(starts="2026-02-04", ends="2026-02-04", known=old_tail["known"])
            == old_tail
        )
        assert twin(currency="USD")["period"]["income"] == 950
        assert not twin(currency="JPY")["positions"]
        legacy = post(
            "/upload",
            files={
                "file": (
                    "test.csv",
                    Path("backend/tests/sample_data/messy_test.csv").read_bytes(),
                )
            },
        )
        assert legacy["rows_found"] == 38 and legacy["rows_accepted"] == 32, legacy
        db.execute("delete from auth.users where id=%s", (A,))
        for table in (
            "twin_events",
            "twin_days",
            "account_plans",
            "ledger_accounts",
            "ledger_imports",
            "ledger_corrections",
            "ledger_aliases",
            "ledger_keys",
            "transactions",
            "uploads",
        ):
            assert not db.execute(
                f"select from {table} where user_id=%s", (A,)
            ).fetchone()
        login(B)
        bank = post(
            "/v1/accounts",
            json=dict(
                label="History",
                zone="Asia/Kolkata",
                currency="INR",
                opening_day="2025-01-01",
                opening_minor=800000,
            ),
        )
        base = "/v1/accounts/" + bank["id"]
        start = date(2025, 1, 1)
        csv = "date,amount,merchant,ref\n" + "".join(
            f"{start + timedelta(days=j)},-200,Groceries,T{j}\n" for j in range(180)
        )
        csv += "".join(
            f"{start + timedelta(days=j)},30000,Salary,S{j}\n"
            for j in range(0, 180, 30)
        )
        publish(
            preview(
                csv.encode(),
                data={"options": '{"starts":"2025-01-01","ends":"2025-06-29"}'},
            )
        )
        for horizon in (7, 30):
            body = dict(end="2025-06-29", horizon=horizon, budget=700000)
            r = post(base + "/forecast", json=body)
            assert (
                r["owner"] == B and r["days"] == 180 and r["samples"] == 181 - horizon
            ), r["reasons"]
            assert r["expected"]["spend"] == 20000 * horizon
            assert (
                r["bands"]["balance"]["median"] - r["bands"]["net"]["median"]
                == 15200000
            )
            assert r["risks"]["budget"] == 0
            post(base + "/forecast/history", json=body, status=404)
        # Auth is stubbed, but these are real user-scoped PostgREST reads.
        span=dict(starts="2025-01-01",ends="2025-06-29")
        payload=dict(account_id=bank["id"],question="मेरा खर्च",**span)
        expected=get(base+"/summary",params=span)["totals"]["expenditure"]
        reply=assistant.post("/v1/ask",json=payload)
        assert reply.status_code==200 and reply.json()["status"]=="ok",reply.text
        assert reply.json()["facts"][0]["value"]==expected==3600000
        assert assistant.get("/v1/assistant/history").status_code==403
        for grant in (True, False):
            rest(B).rpc("record_consent",dict(scope="memory",allowed=grant,version="2026-12-26")).execute()
            if grant:
                saved_topic=assistant.post("/v1/ask",json=dict(payload,remember=True)).json()
                tid=saved_topic["thread"]
                assert tid and assistant.get("/v1/assistant/history").json()[0]["content"]=="spend"
                assert assistant.delete("/v1/assistant/history",params={"thread":tid}).status_code==200
                assert assistant.get("/v1/assistant/history").json()==[]
                assert assistant.post("/v1/ask",json=dict(payload,remember=True)).json()["thread"]
        assert assistant.get("/v1/assistant/history").status_code==403
        assert not rest(B).table("chat_messages").select("*").execute().data
        print("P03, P05, P06, P07 and P09 integration passed")


if __name__ == "__main__":
    with psycopg.connect(autocommit=True) as db:
        assert db.execute("select to_regclass('auth.sessions')").fetchone()[0]
        env = dict(
            os.environ,
            PGRST_DB_URI="postgresql:///",
            PGRST_SERVER_HOST="127.0.0.1",
            PGRST_SERVER_PORT="34789",
            PGRST_DB_ANON_ROLE="anon",
            PGRST_JWT_SECRET=secret,
            PGRST_LOG_LEVEL="error",
        )
        server = subprocess.Popen([os.environ["POSTGREST"]], env=env)
        try:
            for _ in range(40):
                try:
                    if httpx.get(url).status_code == 200:
                        break
                except httpx.HTTPError:
                    pass
                time.sleep(0.1)
            exercise(db)
        finally:
            server.terminate()
            server.wait(timeout=10)
            db.execute("delete from auth.users where id in (%s,%s)", (A, B))
