import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import TypeVar

from google.genai import types
from pydantic import BaseModel

from app.ai.gemini_client import get_gemini_client, get_gemini_model_name

ResponseModel = TypeVar("ResponseModel", bound=BaseModel)

GEMINI_TIMEOUT_SECONDS = 45
GEMINI_RETRY_DELAY_SECONDS = 1.2


def _is_retryable_gemini_error(error: Exception) -> bool:
    message = str(error).lower()

    retry_markers = (
        "429",
        "quota",
        "rate",
        "resource_exhausted",
        "timeout",
        "timed out",
        "deadline",
        "unavailable",
        "503",
        "502",
        "504",
        "connection",
        "network",
        "socket",
        "temporarily",
    )

    return any(marker in message for marker in retry_markers)


def _call_gemini(
    *,
    system_instruction: str,
    prompt: str,
    response_model: type[ResponseModel],
    temperature: float,
) -> ResponseModel:
    client = get_gemini_client()

    with ThreadPoolExecutor(max_workers=1) as executor:
        future = executor.submit(
            client.models.generate_content,
            model=get_gemini_model_name(),
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=temperature,
                response_mime_type="application/json",
                response_schema=response_model,
            ),
        )

        try:
            response = future.result(timeout=GEMINI_TIMEOUT_SECONDS)
        except FuturesTimeoutError as error:
            raise TimeoutError(
                f"Gemini request timed out after {GEMINI_TIMEOUT_SECONDS} seconds."
            ) from error

    if not response.text:
        raise ValueError("Gemini returned an empty response.")

    return response_model.model_validate_json(response.text)


def generate_structured_response(
    system_instruction: str,
    prompt: str,
    response_model: type[ResponseModel],
    temperature: float = 0.2,
) -> ResponseModel:
    """Generate and validate a structured Gemini response with timeout and one retry."""

    last_error: Exception | None = None

    for attempt in range(2):
        try:
            return _call_gemini(
                system_instruction=system_instruction,
                prompt=prompt,
                response_model=response_model,
                temperature=temperature,
            )
        except Exception as error:
            last_error = error
            if attempt == 0 and _is_retryable_gemini_error(error):
                time.sleep(GEMINI_RETRY_DELAY_SECONDS)
                continue
            raise

    if last_error is not None:
        raise last_error

    raise RuntimeError("Gemini request failed without an error detail.")
