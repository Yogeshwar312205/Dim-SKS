"""Test Gemini API connectivity and configuration."""

import os
import sys
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

print("=" * 80)
print("GEMINI API CONFIGURATION TEST")
print("=" * 80)
print()

# Check API keys
raw_keys = os.getenv("GEMINI_API_KEYS") or os.getenv("GEMINI_API_KEY", "")
API_KEYS = [k.strip() for k in raw_keys.split(",") if k.strip()]

print(f"1. API Keys Found: {len(API_KEYS)}")
if API_KEYS:
    for i, key in enumerate(API_KEYS, 1):
        print(f"   Key #{i}: {key[:10]}...{key[-4:]} (length: {len(key)})")
else:
    print("   ❌ NO API KEYS FOUND!")
    print("   Please set GEMINI_API_KEY or GEMINI_API_KEYS in .env file")
    sys.exit(1)

print()
print(f"2. Vision Model: {os.getenv('VISION_MODEL', 'gemini-2.0-flash-exp')}")
print(f"3. Concurrency Limit: {os.getenv('CONCURRENCY_LIMIT', '1')}")
print()

# Test Gemini API import
print("4. Testing Gemini SDK import...")
try:
    from google import genai
    print("   ✓ google.genai imported successfully")
except ImportError as e:
    print(f"   ❌ Failed to import google.genai: {e}")
    print("   Run: pip install google-genai")
    sys.exit(1)

print()

# Test API key validity
print("5. Testing API key connectivity...")
test_key = API_KEYS[0]

try:
    client = genai.Client(api_key=test_key)
    print(f"   ✓ Client initialized with key #{1}")
    
    # Try a simple test request
    print("   Testing simple generation...")
    from PIL import Image
    import io
    
    # Create a tiny test image
    test_img = Image.new('RGB', (100, 100), color='white')
    
    response = client.models.generate_content(
        model='gemini-1.5-flash',
        contents=[
            "What color is this image? Answer in one word.",
            test_img
        ]
    )
    
    if hasattr(response, 'text'):
        print(f"   ✓ API call successful!")
        print(f"   Response: {response.text[:100]}")
    else:
        print(f"   ⚠ API call returned but no text: {response}")
        
except Exception as e:
    print(f"   ❌ API call failed: {e}")
    print(f"   Error type: {type(e).__name__}")
    
    # Check for common errors
    if "API_KEY" in str(e).upper() or "AUTHENTICATION" in str(e).upper():
        print()
        print("   This looks like an authentication error.")
        print("   Check that your API key is valid at:")
        print("   https://aistudio.google.com/app/apikey")
    elif "QUOTA" in str(e).upper() or "RATE" in str(e).upper():
        print()
        print("   This looks like a quota/rate limit error.")
        print("   Check your API usage at:")
        print("   https://aistudio.google.com/app/apikey")
    elif "MODEL" in str(e).upper():
        print()
        print("   This looks like a model access error.")
        print("   Try using 'gemini-1.5-flash' instead of experimental models.")
    
    sys.exit(1)

print()
print("=" * 80)
print("✓ ALL TESTS PASSED - Gemini API is configured correctly!")
print("=" * 80)
