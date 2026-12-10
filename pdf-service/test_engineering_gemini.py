"""Test engineering analysis Gemini API call specifically."""

import os
import sys
from dotenv import load_dotenv
from PIL import Image

load_dotenv()

print("=" * 80)
print("ENGINEERING ANALYSIS GEMINI TEST")
print("=" * 80)
print()

# Get configuration
raw_keys = os.getenv("GEMINI_API_KEYS") or os.getenv("GEMINI_API_KEY", "")
API_KEYS = [k.strip() for k in raw_keys.split(",") if k.strip()]
MODEL = os.getenv("VISION_MODEL", "gemini-1.5-flash")

print(f"API Keys: {len(API_KEYS)} configured")
print(f"Model: {MODEL}")
print()

if not API_KEYS:
    print("❌ No API keys found!")
    sys.exit(1)

# Test import
print("1. Testing google-genai import...")
try:
    from google import genai
    from google.genai import types
    print("   ✓ Imported successfully")
except ImportError as e:
    print(f"   ❌ Import failed: {e}")
    print()
    print("   Run: pip install google-genai")
    sys.exit(1)

print()
print("2. Creating Gemini client...")
try:
    client = genai.Client(api_key=API_KEYS[0])
    print(f"   ✓ Client created with model: {MODEL}")
except Exception as e:
    print(f"   ❌ Client creation failed: {e}")
    sys.exit(1)

print()
print("3. Creating test image...")
# Create a simple test image
test_img = Image.new('RGB', (200, 200), color='white')
print("   ✓ Test image created (200x200 white)")

print()
print("4. Testing Gemini API call with model:", MODEL)
try:
    prompt = """Test prompt: What is 2+2? Answer with just the number."""
    
    response = client.models.generate_content(
        model=MODEL,
        contents=[prompt, test_img]
    )
    
    if hasattr(response, 'text'):
        print(f"   ✓ API call successful!")
        print(f"   Response: {response.text[:200]}")
    else:
        print(f"   ⚠ Response object: {response}")
        print(f"   ⚠ Response type: {type(response)}")
        print(f"   ⚠ Response dir: {dir(response)}")
        
except Exception as e:
    print(f"   ❌ API call failed!")
    print(f"   Error: {e}")
    print(f"   Error type: {type(e).__name__}")
    
    import traceback
    print()
    print("   Full traceback:")
    traceback.print_exc()
    
    sys.exit(1)

print()
print("=" * 80)
print("✓ ENGINEERING ANALYSIS GEMINI TEST PASSED!")
print("=" * 80)
print()
print("The Gemini API is working correctly with model:", MODEL)
print("The 502 error must be coming from somewhere else in the code.")
