#!/usr/bin/env python3
"""
Gemini API Test Script
Tests API key validity and checks available models with their limits
"""

import os
import sys
import json
import urllib.request
import urllib.error

# Configuration
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', 'YOUR_API_KEY_HERE')
BASE_URL = 'https://generativelanguage.googleapis.com'

# ANSI color codes
class Colors:
    RESET = '\033[0m'
    GREEN = '\033[32m'
    RED = '\033[31m'
    YELLOW = '\033[33m'
    CYAN = '\033[36m'
    BLUE = '\033[34m'
    GRAY = '\033[90m'

def log(message, color='RESET'):
    """Print colored message"""
    print(f"{getattr(Colors, color)}{message}{Colors.RESET}")

def make_request(path, method='GET', data=None):
    """Make HTTP request to Gemini API"""
    url = f"{BASE_URL}{path}"
    headers = {'Content-Type': 'application/json'}
    
    if data:
        data = json.dumps(data).encode('utf-8')
    
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        error_body = e.read().decode('utf-8')
        raise Exception(f"HTTP {e.code}: {error_body}")

def test_connection():
    """Test Gemini API connection and list available models"""
    log('\n📡 Testing Gemini API Connection...', 'CYAN')
    log('═' * 60, 'GRAY')
    
    if GEMINI_API_KEY == 'YOUR_API_KEY_HERE':
        log('❌ Error: Please set your GEMINI_API_KEY', 'RED')
        log('   Set environment variable: export GEMINI_API_KEY=your-key-here', 'YELLOW')
        log('   Or edit the script and replace YOUR_API_KEY_HERE', 'YELLOW')
        sys.exit(1)
    
    try:
        # Test 1: List available models
        log('\n1️⃣  Fetching available models...', 'BLUE')
        response = make_request(f'/v1beta/models?key={GEMINI_API_KEY}')
        
        models = response.get('models', [])
        if not models:
            log('❌ No models available', 'RED')
            return
        
        log(f'✅ Found {len(models)} available models\n', 'GREEN')
        
        # Display each model with details
        for index, model in enumerate(models, 1):
            log('─' * 60, 'GRAY')
            display_name = model.get('displayName', model.get('name'))
            log(f'\n📦 Model {index}: {display_name}', 'CYAN')
            log(f'   Name: {model.get("name")}', 'GRAY')
            log(f'   Version: {model.get("version", "N/A")}', 'GRAY')
            
            if model.get('description'):
                log(f'   Description: {model["description"]}', 'GRAY')
            
            # Input/Output token limits
            if model.get('inputTokenLimit'):
                limit = f"{model['inputTokenLimit']:,}"
                log(f'   📥 Input Token Limit: {limit}', 'GREEN')
            
            if model.get('outputTokenLimit'):
                limit = f"{model['outputTokenLimit']:,}"
                log(f'   📤 Output Token Limit: {limit}', 'GREEN')
            
            # Supported generation methods
            if model.get('supportedGenerationMethods'):
                methods = ', '.join(model['supportedGenerationMethods'])
                log(f'   🛠️  Supported Methods: {methods}', 'YELLOW')
            
            # Temperature, top-p, top-k
            if 'temperature' in model:
                log(f'   🌡️  Temperature: {model["temperature"]}', 'GRAY')
            if 'topP' in model:
                log(f'   🎯 Top P: {model["topP"]}', 'GRAY')
            if 'topK' in model:
                log(f'   🔝 Top K: {model["topK"]}', 'GRAY')
        
        log('\n' + '═' * 60, 'GRAY')
        log('\n✅ API Key is valid and working!', 'GREEN')
        
        # Test 2: Try a simple generation
        log('\n2️⃣  Testing content generation...', 'BLUE')
        test_model = None
        for m in models:
            methods = m.get('supportedGenerationMethods', [])
            if 'generateContent' in methods:
                test_model = m
                break
        
        if test_model:
            log(f'   Using model: {test_model["name"]}', 'GRAY')
            
            payload = {
                'contents': [{
                    'parts': [{
                        'text': 'Say hello in one word.'
                    }]
                }]
            }
            
            try:
                result = make_request(
                    f'/v1beta/{test_model["name"]}:generateContent?key={GEMINI_API_KEY}',
                    method='POST',
                    data=payload
                )
                
                if result.get('candidates'):
                    response_text = result['candidates'][0]['content']['parts'][0]['text']
                    log(f'   ✅ Generation test successful!', 'GREEN')
                    log(f'   Response: "{response_text.strip()}"', 'CYAN')
            except Exception as e:
                log(f'   ⚠️  Generation test failed: {str(e)}', 'YELLOW')
        
        log('\n' + '═' * 60, 'GRAY')
        log('✅ All tests completed successfully!\n', 'GREEN')
        
    except Exception as error:
        log('\n❌ Error:', 'RED')
        error_msg = str(error)
        
        if '400' in error_msg:
            log('   Invalid API key or request format', 'RED')
            log('   Please check your GEMINI_API_KEY', 'YELLOW')
        elif '403' in error_msg:
            log('   Access forbidden - API key may not have necessary permissions', 'RED')
        elif '429' in error_msg:
            log('   Rate limit exceeded - too many requests', 'RED')
        else:
            log(f'   {error_msg}', 'RED')
        
        sys.exit(1)

if __name__ == '__main__':
    log('\n🔑 Gemini API Key Tester', 'CYAN')
    log('═' * 60, 'GRAY')
    test_connection()
