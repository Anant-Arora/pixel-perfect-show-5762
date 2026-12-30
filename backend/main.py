from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import behaviour, planning, forecast, twin, ledger, privacy, routes_ai, routes_nudge, routes_upload, routes_user
from app.core.config import Limits, get_settings
from app.core.security import Guard

limits = Limits()
if limits.app_env == "production":
    get_settings()
app = FastAPI(title="Cashronicle", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=limits.cors_origins.split(","),
                   allow_methods=["GET", "PUT", "POST", "DELETE"],
                   allow_headers=["Authorization", "Content-Type"])
app.add_middleware(Guard, limits=limits)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail": "Invalid request."}, 422)


@app.get("/")
def root():
    return {"status": "running", "app": "Cashronicle"}


for routes in (routes_nudge, routes_ai, routes_upload, routes_user, privacy, ledger, twin, forecast, planning, behaviour):
    app.include_router(routes.router)
