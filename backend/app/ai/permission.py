"""Require a request-local consent check even on a model retry."""
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Callable

_check: ContextVar[Callable[[], None] | None] = ContextVar("dispatch_check", default=None)


@contextmanager
def authorised_dispatch(check: Callable[[], None]):
    token = _check.set(check)
    try:
        yield
    finally:
        _check.reset(token)


def verify_dispatch():
    check = _check.get()
    if check is None:
        raise PermissionError("Missing consent context")
    check()
