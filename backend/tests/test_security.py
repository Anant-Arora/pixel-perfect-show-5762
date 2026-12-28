"""Offline transport tests. Auth, PostgREST and model boundaries are doubles."""
import logging
from types import SimpleNamespace
from unittest.mock import Mock, patch
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.deps import Identity, authenticate
from app.api.privacy import VERSION
from app.core.config import Limits
from app.core.security import FILE_LIMIT, Guard, redact
from main import app

A, B = (str(UUID(int=n)) for n in (1, 2))
MARK = "synthetic-secret@example.invalid"


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def signed(client):
    db = Mock()
    for op in ("table","select","order","eq","limit","range","rpc"):
        getattr(db,op).return_value = db
    db.execute.return_value.data = []
    app.dependency_overrides[authenticate] = lambda: Identity(A, MARK, db)
    return client, db


@pytest.mark.parametrize("path", ["/profile", "/privacy/consent", "/privacy/export", "/insights"])
def test_anonymous(client, path):
    response = client.get(path)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("state", ["expired", "revoked", "unconfirmed", "valid"])
def test_provider_state(client, state):
    with patch("app.api.deps.get_supabase_public_client") as factory:
        db = factory.return_value
        db.auth.get_user.return_value.user = SimpleNamespace(id=A, email=MARK, email_confirmed_at=state!="unconfirmed")
        if state == "expired":
            db.auth.get_user.side_effect = RuntimeError(MARK)
        db.rpc.return_value.execute.return_value.data = state!="revoked"
        db.table.return_value.select.return_value.eq.return_value.limit.return_value.execute.return_value.data = [{"id":A}]
        response = client.get("/profile",headers={"Authorization":"Bearer synthetic"})
        assert response.status_code == (200 if state=="valid" else 401)
        assert MARK not in response.text
        if state=="valid":
            db.postgrest.auth.assert_called_once_with("synthetic")
            db.table.return_value.select.return_value.eq.assert_called_with("id",A)


def test_choices(signed):
    client,db=signed
    choices=client.get("/privacy/consent").json()["permissions"]
    assert len(choices)==8 and not any(choices.values())
    for grant in (True,False):
        data={"purpose":"memory","granted":grant,"policy_version":VERSION}
        assert client.put("/privacy/consent",json=data).status_code==200
        db.rpc.assert_called_with("record_consent",{"scope":"memory","allowed":grant,"version":VERSION})
    assert client.put("/privacy/consent",json={**data,"policy_version":"old"}).status_code==409
    assert client.put("/privacy/consent",json={**data,"user_id":B}).status_code==422


@pytest.mark.parametrize("grant", [None,False,True])
def test_ai_permission(signed,grant):
    client,db=signed
    with patch("app.api.routes_ai.create_chat_answer") as model, patch("app.api.routes_ai.get_latest_summary"), \
         patch("app.api.routes_ai.get_profile_context"),patch("app.api.routes_ai.get_supabase_service_client") as privileged:
        db.execute.side_effect=[SimpleNamespace(data=[{"granted":v,"policy_version":VERSION}] if v is not None else [])
                                for v in (True,grant,False,False)]
        model.return_value.model_dump.return_value={"answer":"synthetic"}
        response=client.post("/ask",json={"question":"Show totals"})
        assert response.status_code==(200 if grant else 403)
        assert model.called is bool(grant)
        privileged.assert_not_called()


def test_export_and_delete(signed):
    client,db=signed
    db.execute.side_effect=[SimpleNamespace(data=[{"id":A}])]+[SimpleNamespace(data=[]) for _ in range(18)]
    result=client.get("/privacy/export").json()
    assert result["profiles"]==[{"id":A}] and len(result)==18
    assert {'ledger_accounts','ledger_aliases','ledger_keys','ledger_imports','ledger_corrections','twin_events','twin_days','account_plans'} <= result.keys()
    assert all(c.args[1]==A for c in db.eq.call_args_list)
    with patch("app.api.privacy.get_supabase_public_client") as auth,patch("app.api.privacy.get_supabase_service_client") as service:
        proof=auth.return_value.auth.sign_in_with_password.return_value
        for owner in (B,A):
            proof.user.id=owner
            reply=client.request("DELETE","/privacy/account",json={"password":"synthetic"})
            assert reply.status_code==(204 if owner==A else 401)
        service.return_value.auth.admin.delete_user.assert_called_once_with(A)


@pytest.mark.parametrize("size,status", [(FILE_LIMIT,400),(FILE_LIMIT+1,413),(FILE_LIMIT+65537,413)])
def test_file_limit(signed,size,status):
    client,db=signed
    db.execute.return_value.data=[{"granted":True,"policy_version":VERSION}]
    with patch("app.api.routes_upload.run_pipeline",return_value={"valid":False,"errors":[MARK]}) as process:
        response=client.post("/upload",files={"file":("synthetic.csv",b"x"*size)})
        assert response.status_code==status and MARK not in response.text
        assert process.called is (size==FILE_LIMIT)


def test_minimal_logs_and_errors(signed,caplog):
    client,db=signed
    caplog.set_level(logging.INFO,logger="cashronicle")
    db.execute.side_effect=RuntimeError(MARK)
    for response in (client.post("/ask",json={"question":MARK,"extra":MARK}),client.get("/privacy/export")):
        assert response.status_code in (422,500)
        assert MARK not in response.text
    assert MARK not in caplog.text
    assert redact({"password":MARK,"method":MARK,"status":401})=={"method":"other","status":401}


def test_controls(client):
    assert client.get("/",headers={"Origin":"https://example.invalid"}).headers.get("access-control-allow-origin") is None
    assert client.post("/ask",content=b"x"*32769).status_code==413
    limiter=Guard(app,Limits(requests_per_minute=1))
    assert limiter.admit("a") and not limiter.admit("a") and limiter.admit("b")
    with pytest.raises(ValidationError):
        Limits(app_env="production",cors_origins="*")


def test_model_rechecks_permission_before_retry():
    from app.ai.permission import authorised_dispatch, verify_dispatch
    with pytest.raises(PermissionError):
        verify_dispatch()
    check=Mock(side_effect=[None, PermissionError()])
    with authorised_dispatch(check):
        verify_dispatch()
        with pytest.raises(PermissionError):
            verify_dispatch()
    with pytest.raises(PermissionError):
        verify_dispatch()


def test_sensitive_chat_never_reaches_model(signed):
    client,db=signed
    db.execute.return_value.data=[{"policy_version":VERSION,"granted":True}]
    with patch("app.api.routes_ai.create_chat_answer") as model, patch("app.api.routes_ai.get_latest_summary"), \
         patch("app.api.routes_ai.get_profile_context"):
        assert client.post("/ask",json={"question":MARK}).status_code==422
        model.assert_not_called()
