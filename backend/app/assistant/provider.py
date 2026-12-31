"""Optional selection of a public glossary item. No generative financial claims."""
from typing import Protocol
import httpx
from pydantic import BaseModel, ConfigDict
from app.core.config import get_settings
from app.api.privacy import require


class Selection(BaseModel):
    model_config=ConfigDict(extra="forbid")
    topic:str


class Selector(Protocol):
    def choose(self,topics:list[str])->Selection: ...


class Gemini:
    def choose(self,topics):
        cfg=get_settings()
        if not cfg.gemini_api_key or not cfg.gemini_model:
            raise ValueError
        response=httpx.post(
            "https://generativelanguage.googleapis.com/v1beta/models/"+cfg.gemini_model+":generateContent",
            headers={"x-goog-api-key":cfg.gemini_api_key},timeout=2.0,
            json={"contents":[{"parts":[{"text":"Select a related educational topic from "+", ".join(topics)}]}],
                  "generationConfig":{"temperature":0,"maxOutputTokens":40,"responseMimeType":"application/json",
                    "responseSchema":{"type":"OBJECT","properties":{"topic":{"type":"STRING","enum":topics}},"required":["topic"]}}})
        response.raise_for_status()
        return Selection.model_validate_json(response.json()["candidates"][0]["content"]["parts"][0]["text"])


def related(db,topic,provider:Selector):
    from .render import KB
    topics=[key for key in KB if key!=topic]
    require(db,"external_ai")
    try:
        selected=provider.choose(topics).topic
    except (httpx.HTTPError,ValueError,KeyError,IndexError,TypeError,AttributeError,TimeoutError):
        return None
    require(db,"external_ai")
    return selected if selected in topics else None

