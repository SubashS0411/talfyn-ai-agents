"""
test_ollama.py
--------------
Quick connectivity and integration test for the local Ollama client.

Run from the mlmodels/ directory:
    python test_ollama.py

This script tests:
    1. Ollama server connectivity
    2. Model availability (qwen2.5-coder:3b)
    3. Simple text generation request
    4. Structured JSON extraction
    5. Error handling when Ollama is unavailable

No sensitive financial data is printed or transmitted.
"""

import sys
import os

# Ensure models/ is importable from this directory
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from models.ollama_client import (
    OLLAMA_URL,
    OLLAMA_MODEL,
    check_ollama_health,
    query_ollama,
    query_ollama_json,
)

PASS = "\033[92m[PASS]\033[0m"
FAIL = "\033[91m[FAIL]\033[0m"
INFO = "\033[94m[INFO]\033[0m"


def separator():
    print("-" * 60)


def test_1_health():
    """Test 1: Ollama server connectivity and model availability."""
    separator()
    print(f"{INFO} Test 1: Ollama Health Check")
    print(f"       URL:   {OLLAMA_URL}")
    print(f"       Model: {OLLAMA_MODEL}")

    result = check_ollama_health()

    if result["ok"]:
        print(f"{PASS} {result['message']}")
        return True
    else:
        print(f"{FAIL} {result['message']}")
        print(
            f"\n  To fix this, make sure Ollama is running and the model is pulled:\n"
            f"  1. Start Ollama\n"
            f"  2. Run: ollama pull {OLLAMA_MODEL}\n"
            f"  3. Verify: ollama list\n"
        )
        return False


def test_2_simple_request():
    """Test 2: Simple text generation request."""
    separator()
    print(f"{INFO} Test 2: Simple Text Request")

    response = query_ollama(
        prompt="What is an invoice in simple terms? Answer in one sentence.",
        system_prompt="You are a finance assistant. Be concise.",
    )

    if response.startswith("[Ollama Unavailable]"):
        print(f"{FAIL} {response}")
        return False

    print(f"{PASS} Response received successfully.")
    print(f"       Response snippet: {response[:120]}...")
    return True


def test_3_json_extraction():
    """Test 3: Structured JSON extraction."""
    separator()
    print(f"{INFO} Test 3: Structured JSON Extraction")

    sample_text = "Invoice #1042 from Acme Supplies. Date: 2026-09-15. Total: $3,500.00 USD."

    result = query_ollama_json(
        prompt=(
            f"Extract the following fields from this invoice text and return ONLY valid JSON:\n\n"
            f"Text:\n{sample_text}\n\n"
            'Required JSON schema:\n'
            '{"vendor_name": "", "invoice_number": "", "invoice_date": "", "total_amount": "", "currency": ""}'
        ),
        system_prompt=(
            "You are a document data extractor. "
            "Respond ONLY with a valid JSON object. Do not include any other text."
        ),
    )

    if not result:
        print(f"{FAIL} JSON extraction failed or returned empty result.")
        return False

    print(f"{PASS} JSON extraction successful.")
    for k, v in result.items():
        print(f"       {k}: {v}")
    return True


def test_4_error_handling():
    """Test 4: Error handling when Ollama is unreachable (simulated)."""
    separator()
    print(f"{INFO} Test 4: Error Handling (unreachable URL simulation)")

    import models.ollama_client as client
    original_url = client.OLLAMA_URL
    client.OLLAMA_URL = "http://localhost:19999"  # Unreachable port

    response = client.query_ollama("Test prompt")
    client.OLLAMA_URL = original_url  # Restore

    if "[Ollama Unavailable]" in response:
        print(f"{PASS} Error handled gracefully: {response[:80]}...")
        return True
    else:
        print(f"{FAIL} Error was not handled gracefully.")
        return False


def main():
    print("\n" + "=" * 60)
    print("  TALFYN AI — Ollama Integration Test Suite")
    print("=" * 60)

    results = []
    results.append(("Health Check", test_1_health()))

    if results[0][1]:  # Only run further tests if Ollama is up
        results.append(("Simple Request", test_2_simple_request()))
        results.append(("JSON Extraction", test_3_json_extraction()))
    else:
        print(f"\n{FAIL} Skipping tests 2-3 because Ollama is not available.")
        results.append(("Simple Request", False))
        results.append(("JSON Extraction", False))

    results.append(("Error Handling", test_4_error_handling()))

    separator()
    print("\nTest Summary:")
    all_passed = True
    for name, passed in results:
        status = PASS if passed else FAIL
        print(f"  {status} {name}")
        if not passed:
            all_passed = False

    print()
    if all_passed:
        print(f"{PASS} All tests passed! Ollama integration is working correctly.")
    else:
        print(f"{FAIL} Some tests failed. Check output above for details.")
    print()


if __name__ == "__main__":
    main()
