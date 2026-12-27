"""Run only against ephemeral provider.sql and loopback PostgREST. Auth provider is stubbed."""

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
        response = client.request(method, path, **kwargs)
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
        blob = b"date,amount,merchant,ref\n2026-01-02,-1.01,Uber,A\n2026-01-02,-1.01,Uber,B\n2026-01-02,-1.01,Uber,A\n2026-01-03,-2,Shop,\n2026-01-03,-2,Shop,\n"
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
        exported = get("/privacy/export")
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
        publish(i, status=403)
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
        for n in (1000, 10000, 10001):
            data = (
                "date,amount,merchant,ref\n"
                + "".join(f"2026-02-03,-0.11,Amazon,{n}-{j}\n" for j in range(n))
            ).encode()
            start = time.perf_counter()
            if n > 10000:
                preview(data, status=413)
                continue
            p = preview(data)
            middle = time.perf_counter()
            assert publish(p)["rows_accepted"] == n
            print(
                f"{n}: preview {middle - start:.3f}s publish {time.perf_counter() - middle:.3f}s"
            )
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
        db.execute("delete from auth.users where id=%s", (A,))
        for table in (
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
        print("P03 integration passed")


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
