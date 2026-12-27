from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from .body_limit import BodyLimitMiddleware
from .config import get_settings
from .database import Base, engine
from .routers import admin, auth, categories, credentials, secure_notes, sharing, users

MAX_BODY_BYTES = 2 * 1024 * 1024

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="PassOwl API", description="Backend pro aplikaci PassOwl", version="1.1.0")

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


for module in (auth, users, credentials, secure_notes, categories, admin, sharing):
    app.include_router(module.router)


@app.get("/")
def read_root():
    return {"message": "PassOwl API is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}
