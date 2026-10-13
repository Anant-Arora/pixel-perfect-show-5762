from typing import TypeVar

from google.genai import types
from pydantic import BaseModel

from app.ai.gemini_client import get_gemini_client, get_gemini_model_name


ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


def generate_structured_response(
    system_instruction: str,
    prompt: str,
    response_model: type[ResponseModel],
    temperature: float = 0.2
) -> ResponseModel:
    """Generate and validate a structured Gemini response."""

    client = get_gemini_client()

    response = client.models.generate_content(
        model=get_gemini_model_name(),
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature,
            response_mime_type="application/json",
            response_schema=response_model
        )
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response.")

    return response_model.model_validate_json(response.text)