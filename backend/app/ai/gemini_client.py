from google import genai

from app.core.config import get_settings


def get_gemini_client() -> genai.Client:
    settings = get_settings()

    return genai.Client(
        api_key=settings.gemini_api_key
    )


def get_gemini_model_name() -> str:
    return get_settings().gemini_model