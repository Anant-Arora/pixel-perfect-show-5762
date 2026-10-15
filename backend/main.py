from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes_ai, routes_nudge, routes_upload, routes_user

app = FastAPI(
    title="Cash Logical API",
    description="AI-powered personal finance reflection and planning support.",
    version="0.1.0",
)

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "app": "Cash Logical API",
        "status": "running",
        "docs": "/docs",
    }


app.include_router(routes_nudge.router)
app.include_router(routes_ai.router)
app.include_router(routes_upload.router)
app.include_router(routes_user.router)