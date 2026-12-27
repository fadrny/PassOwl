"""Rejects request bodies above a fixed size, including chunked ones."""
from fastapi import HTTPException
from starlette.responses import JSONResponse

DETAIL = "Request body is too large"


class BodyLimitMiddleware:
    def __init__(self, app, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        declared = dict(scope["headers"]).get(b"content-length", b"0")
        if declared.isdigit() and int(declared) > self.max_bytes:
            return await JSONResponse({"detail": DETAIL}, status_code=413)(scope, receive, send)

        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > self.max_bytes:
                # FastAPI passes HTTPException through and turns it into a 413 response.
                raise HTTPException(status_code=413, detail=DETAIL)
            return message

        await self.app(scope, limited_receive, send)
