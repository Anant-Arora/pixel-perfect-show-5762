import logging
from collections import OrderedDict
from time import monotonic

from starlette.datastructures import Headers
from starlette.responses import JSONResponse

FILE_LIMIT = 5 * 1024 * 1024
HEADERS = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
           "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
           "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"}


def redact(event):
    # Positive list only. No paths, identifiers, query strings, values or exception text.
    return {"method": event.get("method") if event.get("method") in {"GET","PUT","POST","DELETE"} else "other",
            "status": event.get("status") if type(event.get("status")) is int else 500}


class Guard:
    def __init__(self, app, limits):
        self.app, self.limits = app, limits
        self.windows = OrderedDict()
        for name in ("uvicorn.access", "httpx", "httpcore", "postgrest", "google_genai", "supabase"):
            logging.getLogger(name).disabled = True

    def admit(self, ip):
        now = monotonic()
        start, count = self.windows.get(ip, (now, 0))
        if now-start >= 60:
            start, count = now, 0
        self.windows[ip] = (start, count+1)
        self.windows.move_to_end(ip)
        if len(self.windows)>10000:
            self.windows.popitem(last=False)
        return count < self.limits.requests_per_minute

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        started = False

        async def respond(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                headers = dict(HEADERS)
                if self.limits.app_env == "production":
                    headers["Strict-Transport-Security"] = "max-age=31536000"
                message["headers"].extend(Headers(headers).raw)
                logging.getLogger("cashronicle").info("%s", redact({"method": scope["method"], "status": message["status"]}))
            await send(message)

        async def deny(code):
            await JSONResponse({"detail": "Request could not be completed."}, code)(scope, receive, respond)

        if not self.admit((scope.get("client") or ("unknown",))[0]):
            return await deny(429)
        limit = FILE_LIMIT+65536 if (scope["path"] == "/upload" or scope["path"].endswith("/imports/preview")) else 32768
        length = Headers(scope=scope).get("content-length", "0")
        if not length.isdecimal() or len(length)>12 or int(length)>limit:
            return await deny(413)
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body)+len(chunk)>limit:
                return await deny(413)
            body.extend(chunk)
            if not message.get("more_body"):
                break

        consumed = False

        async def replay():
            nonlocal consumed
            if consumed:
                return await receive()
            consumed = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        try:
            await self.app(scope, replay, respond)
        except Exception:
            if not started:
                await deny(500)
