"""Unified DomainError hierarchy and FastAPI central exception handlers."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.domain.models import DataLoadError, DomainError, InvalidInputError

logger = logging.getLogger(__name__)


class RateLimitError(DomainError):
    """Raised when a client exceeds the per-IP sliding-window rate limit."""

    def __init__(self, message: str = "Too many requests. Please wait a minute.") -> None:
        """Initialize RateLimitError."""
        super().__init__(code="rate_limit_exceeded", message=message)


class PayloadTooLargeError(DomainError):
    """Raised when a request body exceeds the configured byte limit."""

    def __init__(self, message: str = "Request body exceeds maximum allowed size.") -> None:
        """Initialize PayloadTooLargeError."""
        super().__init__(code="payload_too_large", message=message)


def error_envelope(code: str, message: str) -> dict[str, dict[str, str]]:
    """Build standard API error payload."""
    return {"error": {"code": code, "message": message}}


def _domain_status(exc: DomainError) -> int:
    """Map DomainError subclass to HTTP status code."""
    mapping: dict[type[DomainError], int] = {
        InvalidInputError: status.HTTP_422_UNPROCESSABLE_CONTENT,
        DataLoadError: status.HTTP_500_INTERNAL_SERVER_ERROR,
        RateLimitError: status.HTTP_429_TOO_MANY_REQUESTS,
        PayloadTooLargeError: status.HTTP_413_CONTENT_TOO_LARGE,
    }
    return mapping.get(type(exc), status.HTTP_400_BAD_REQUEST)


async def _handle_domain_error(_request: Request, exc: Exception) -> JSONResponse:
    if not isinstance(exc, DomainError):
        return await _handle_unexpected_error(_request, exc)
    return JSONResponse(
        status_code=_domain_status(exc), content=error_envelope(exc.code, exc.message)
    )


async def _handle_validation_error(_request: Request, exc: Exception) -> JSONResponse:
    if not isinstance(exc, RequestValidationError):
        return await _handle_unexpected_error(_request, exc)
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(p) for p in first.get("loc", ()))
    msg = first.get("msg", "Invalid request payload.")
    detail = f"{loc}: {msg}" if loc else str(msg)
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content=error_envelope("validation_error", detail),
    )


async def _handle_http_error(_request: Request, exc: Exception) -> JSONResponse:
    if not isinstance(exc, StarletteHTTPException):
        return await _handle_unexpected_error(_request, exc)
    return JSONResponse(
        status_code=exc.status_code,
        content=error_envelope("http_error", str(exc.detail)),
    )


async def _handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled server error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_envelope("internal_error", "An internal server error occurred."),
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register central exception handlers producing uniform error envelopes."""
    app.add_exception_handler(DomainError, _handle_domain_error)
    app.add_exception_handler(RequestValidationError, _handle_validation_error)
    app.add_exception_handler(StarletteHTTPException, _handle_http_error)
    app.add_exception_handler(Exception, _handle_unexpected_error)
