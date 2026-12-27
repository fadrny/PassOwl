import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from . import maintenance
from .body_limit import BodyLimitMiddleware
from .config import get_settings
from .routers import admin, auth, credentials, items, passkeys, security, shares, trash, users

MAX_BODY_BYTES = 2 * 1024 * 1024

logger = logging.getLogger("uvicorn.error")
CLEANUP_INTERVAL_SECONDS = 24 * 3600


async def _clean_daily() -> None:
    while True:
        try:
            await run_in_threadpool(maintenance.clean_up)
        except Exception:
            logger.exception("Cleanup failed, trying again tomorrow")
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(_clean_daily())
    yield
    task.cancel()


app = FastAPI(
    lifespan=lifespan,
    title="PassOwl API",
    description="Backend pro aplikaci PassOwl. Obsah trezoru přijímá jen zašifrovaný.",
    version="2.0.0",
    # Plain function names keep the generated frontend client readable
    generate_unique_id_function=lambda route: route.name,
)

app.add_middleware(BodyLimitMiddleware, max_bytes=MAX_BODY_BYTES)
# Added last so it is outermost and error responses carry CORS headers too.
# Authentication uses a bearer token, so browsers never need to send credentials.
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Retry-After"],
)


@app.exception_handler(IntegrityError)
def integrity_error(_request: Request, _error: IntegrityError):
    return JSONResponse({"detail": "This record already exists"}, status_code=409)


for module in (auth, users, security, passkeys, credentials, shares, trash, admin):
    app.include_router(module.router)
app.include_router(items.notes)
app.include_router(items.categories)


@app.get("/")
def read_root():
    return {"message": "PassOwl API is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}
