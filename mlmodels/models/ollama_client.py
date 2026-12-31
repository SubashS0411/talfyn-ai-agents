"""
ollama_client.py
----------------
Local Ollama LLM client for Talfyn AI.

All inference is performed on-device via the local Ollama server.
NO financial data is sent to any external API.

Environment variables (with safe defaults):
    OLLAMA_URL          - Base URL of local Ollama server (default: http://localhost:11434)
    OLLAMA_MODEL        - Model name to use              (default: talfyn-qwen)
    OLLAMA_NUM_CTX      - Context window size            (default: 4096)
    OLLAMA_NUM_PREDICT  - Max output tokens              (default: 512)
"""

import os
import json
import requests

# ---------------------------------------------------------------------------
# Configuration — loaded from environment with safe local defaults
# ---------------------------------------------------------------------------
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "talfyn-qwen")
OLLAMA_NUM_CTX = int(os.environ.get("OLLAMA_NUM_CTX", "4096"))
OLLAMA_NUM_PREDICT = int(os.environ.get("OLLAMA_NUM_PREDICT", "512"))

# Connection/read timeout in seconds — generous for first cold load
_TIMEOUT = 120

# Per-task token limits (optimised for RTX 2050 4GB)
TOKEN_LIMITS = {
    "policy":         300,
    "fraud":          300,
    "reconciliation": 250,
    "extraction":     300,
    "assistant":      512,
    "default":        300,
}


# ---------------------------------------------------------------------------
# Internal helper
# ---------------------------------------------------------------------------

def _build_options(task: str = "default") -> dict:
    """Build Ollama options dict for a specific task type."""
    return {
        "num_ctx":     OLLAMA_NUM_CTX,
        "num_predict": TOKEN_LIMITS.get(task, TOKEN_LIMITS["default"]),
        "temperature": 0.2,
    }


# ---------------------------------------------------------------------------
# Health Check
# ---------------------------------------------------------------------------

def check_ollama_health() -> dict:
    """
    Verifies that:
      1. Ollama server is reachable at OLLAMA_URL
      2. The configured model (OLLAMA_MODEL) is available locally

    Returns:
        { "ok": bool, "message": str, "model": str, "url": str }
    """
    try:
        resp = requests.get(OLLAMA_URL, timeout=5)
        resp.raise_for_status()
    except requests.exceptions.ConnectionError:
        return {
            "ok": False,
            "message": f"Ollama is not running or unreachable at {OLLAMA_URL}.",
            "model": OLLAMA_MODEL,
            "url": OLLAMA_URL,
        }
    except requests.exceptions.Timeout:
        return {
            "ok": False,
            "message": f"Ollama health check timed out at {OLLAMA_URL}.",
            "model": OLLAMA_MODEL,
            "url": OLLAMA_URL,
        }
    except Exception as e:
        return {
            "ok": False,
            "message": f"Ollama health check failed: {str(e)}",
            "model": OLLAMA_MODEL,
            "url": OLLAMA_URL,
        }

    # Verify the model is available
    available_models = []
    model_found = False
    try:
        tags_resp = requests.get(f"{OLLAMA_URL}/api/tags", timeout=5)
        tags_resp.raise_for_status()
        available_models = [m.get("name", "") for m in tags_resp.json().get("models", [])]
        model_found = any(OLLAMA_MODEL in m for m in available_models)
    except Exception:
        # Tags endpoint failure is non-fatal — model may still be usable
        model_found = True

    if not model_found:
        return {
            "ok": False,
            "message": (
                f"Ollama is running but model '{OLLAMA_MODEL}' was not found. "
                f"Run: ollama create talfyn-qwen -f Modelfile"
            ),
            "model": OLLAMA_MODEL,
            "url": OLLAMA_URL,
            "available_models": available_models,
        }

    return {
        "ok": True,
        "message": f"Connected to Ollama. Model '{OLLAMA_MODEL}' is available.",
        "model": OLLAMA_MODEL,
        "url": OLLAMA_URL,
        "num_ctx": OLLAMA_NUM_CTX,
    }


# ---------------------------------------------------------------------------
# Core Query Function
# ---------------------------------------------------------------------------

def query_ollama(prompt: str, system_prompt: str = None, task: str = "default") -> str:
    """
    Sends a prompt to the local Ollama instance via POST /api/chat.

    Args:
        prompt        : The user message to send.
        system_prompt : Optional system-level instruction for the model.
        task          : Task type key for token limit lookup (policy/fraud/reconciliation/
                        extraction/assistant/default).

    Returns:
        The model's text response, or an error string prefixed with
        '[Ollama Unavailable]' so callers can detect failures gracefully.
        The core ML result is NEVER modified by this function.
    """
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "options": _build_options(task),
    }

    try:
        response = requests.post(
            f"{OLLAMA_URL}/api/chat",
            json=payload,
            timeout=_TIMEOUT,
        )
        response.raise_for_status()
        data = response.json()
        content = data.get("message", {}).get("content", "").strip()
        # Strip Qwen3's <think>...</think> reasoning blocks if present
        if "<think>" in content and "</think>" in content:
            try:
                content = content.split("</think>")[-1].strip()
            except Exception:
                pass
        return content

    except requests.exceptions.ConnectionError:
        return f"[Ollama Unavailable] Cannot connect to {OLLAMA_URL}. Make sure Ollama is running."
    except requests.exceptions.Timeout:
        return f"[Ollama Unavailable] Request to Ollama timed out after {_TIMEOUT}s."
    except requests.exceptions.HTTPError as e:
        return f"[Ollama Unavailable] HTTP error from Ollama: {e}"
    except (KeyError, ValueError, json.JSONDecodeError) as e:
        return f"[Ollama Unavailable] Unexpected response format from Ollama: {e}"
    except Exception as e:
        return f"[Ollama Unavailable] Unexpected error: {e}"


# ---------------------------------------------------------------------------
# Finance-safe JSON extraction via LLM
# ---------------------------------------------------------------------------

def query_ollama_json(prompt: str, system_prompt: str = None, task: str = "extraction") -> dict:
    """
    Calls query_ollama and attempts to parse the response as JSON.
    Returns {} if parsing fails so callers can fall back gracefully.

    SAFETY: Never blindly trusts LLM values — callers must validate fields.
    """
    raw = query_ollama(prompt, system_prompt, task=task)
    if raw.startswith("[Ollama Unavailable]"):
        return {}

    # Extract JSON block if wrapped in markdown code fences
    json_text = raw
    if "```json" in raw:
        try:
            json_text = raw.split("```json")[1].split("```")[0].strip()
        except IndexError:
            pass
    elif "```" in raw:
        try:
            json_text = raw.split("```")[1].split("```")[0].strip()
        except IndexError:
            pass

    try:
        return json.loads(json_text)
    except (json.JSONDecodeError, ValueError):
        return {}
