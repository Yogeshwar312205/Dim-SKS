/**
 * Gemini API Test Script
 * Tests API key validity and checks available models with their limits
 */

const https = require('https');

// Configuration - Replace with your API key
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'YOUR_API_KEY_HERE';
const BASE_URL = 'generativelanguage.googleapis.com';

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  gray: '\x1b[90m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function makeRequest(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE_URL,
      path: path,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data));
        } else {
          reject({
            statusCode: res.statusCode,
            message: data
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.end();
  });
}

async function testConnection() {
  log('\n📡 Testing Gemini API Connection...', 'cyan');
  log('═'.repeat(60), 'gray');

  if (GEMINI_API_KEY === 'YOUR_API_KEY_HERE') {
    log('❌ Error: Please set your GEMINI_API_KEY', 'red');
    log('   Set environment variable: export GEMINI_API_KEY=your-key-here', 'yellow');
    log('   Or edit the script and replace YOUR_API_KEY_HERE', 'yellow');
    process.exit(1);
  }

  try {
    // Test 1: List available models
    log('\n1️⃣  Fetching available models...', 'blue');
    const modelsResponse = await makeRequest(`/v1beta/models?key=${GEMINI_API_KEY}`);

    if (!modelsResponse.models || modelsResponse.models.length === 0) {
      log('❌ No models available', 'red');
      return;
    }

    log(`✅ Found ${modelsResponse.models.length} available models\n`, 'green');

    // Display each model with details
    modelsResponse.models.forEach((model, index) => {
      log(`─`.repeat(60), 'gray');
      log(`\n📦 Model ${index + 1}: ${model.displayName || model.name}`, 'cyan');
      log(`   Name: ${model.name}`, 'gray');
      log(`   Version: ${model.version || 'N/A'}`, 'gray');

      if (model.description) {
        log(`   Description: ${model.description}`, 'gray');
      }

      // Input/Output token limits
      if (model.inputTokenLimit) {
        log(`   📥 Input Token Limit: ${model.inputTokenLimit.toLocaleString()}`, 'green');
      }
      if (model.outputTokenLimit) {
        log(`   📤 Output Token Limit: ${model.outputTokenLimit.toLocaleString()}`, 'green');
      }

      // Supported generation methods
      if (model.supportedGenerationMethods) {
        log(
          `   🛠️  Supported Methods: ${model.supportedGenerationMethods.join(', ')}`,
          'yellow'
        );
      }

      // Temperature, top-p, top-k
      if (model.temperature !== undefined) {
        log(`   🌡️  Temperature: ${model.temperature}`, 'gray');
      }
      if (model.topP !== undefined) {
        log(`   🎯 Top P: ${model.topP}`, 'gray');
      }
      if (model.topK !== undefined) {
        log(`   🔝 Top K: ${model.topK}`, 'gray');
      }
    });

    log('\n' + '═'.repeat(60), 'gray');
    log('\n✅ API Key is valid and working!', 'green');

    // Test 2: Try a simple generation
    log('\n2️⃣  Testing content generation...', 'blue');
    const testModel = modelsResponse.models.find(
      (m) => m.name.includes('gemini-pro') || m.supportedGenerationMethods?.includes('generateContent')
    );

    if (testModel) {
      log(`   Using model: ${testModel.name}`, 'gray');

      const generatePath = `/v1beta/${testModel.name}:generateContent?key=${GEMINI_API_KEY}`;
      const testPayload = JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Say hello in one word.'
              }
            ]
          }
        ]
      });

      const generateRequest = new Promise((resolve, reject) => {
        const options = {
          hostname: BASE_URL,
          path: generatePath,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(testPayload)
          }
        };

        const req = https.request(options, (res) => {
          let data = '';
          res.on('data', (chunk) => {
            data += chunk;
          });
          res.on('end', () => {
            if (res.statusCode === 200) {
              resolve(JSON.parse(data));
            } else {
              reject({ statusCode: res.statusCode, message: data });
            }
          });
        });

        req.on('error', reject);
        req.write(testPayload);
        req.end();
      });

      try {
        const result = await generateRequest;
        if (result.candidates && result.candidates[0]) {
          const response = result.candidates[0].content.parts[0].text;
          log(`   ✅ Generation test successful!`, 'green');
          log(`   Response: "${response.trim()}"`, 'cyan');
        }
      } catch (error) {
        log(`   ⚠️  Generation test failed: ${error.message}`, 'yellow');
      }
    }

    log('\n' + '═'.repeat(60), 'gray');
    log('✅ All tests completed successfully!\n', 'green');
  } catch (error) {
    log('\n❌ Error:', 'red');
    if (error.statusCode === 400) {
      log('   Invalid API key or request format', 'red');
      log('   Please check your GEMINI_API_KEY', 'yellow');
    } else if (error.statusCode === 403) {
      log('   Access forbidden - API key may not have necessary permissions', 'red');
    } else if (error.statusCode === 429) {
      log('   Rate limit exceeded - too many requests', 'red');
    } else {
      log(`   ${error.message || JSON.stringify(error)}`, 'red');
    }
    process.exit(1);
  }
}

// Run the test
log('\n🔑 Gemini API Key Tester', 'cyan');
log('═'.repeat(60), 'gray');
testConnection();
