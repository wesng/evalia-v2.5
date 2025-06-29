#!/usr/bin/env node

/**
 * Streaming UX Integration Test
 * 
 * Validates the complete streaming implementation by sending
 * a test request to the chat API and measuring response characteristics.
 */

const fetch = require('node-fetch');
const { performance } = require('perf_hooks');

const TEST_MESSAGE = "Hello, tell me about artificial intelligence in 3 sentences.";
const API_URL = 'http://localhost:3000/api/chat';

async function testStreamingResponse() {
  console.log('🧪 Testing Streaming UX Implementation\n');
  
  const startTime = performance.now();
  let firstTokenTime = null;
  let tokenCount = 0;
  let responseText = '';
  
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: TEST_MESSAGE }],
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    console.log('✅ Response started successfully');
    console.log(`📡 Content-Type: ${response.headers.get('content-type')}`);
    
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    
    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;
      
      const chunk = decoder.decode(value, { stream: true });
      responseText += chunk;
      
      // Record first token timing
      if (!firstTokenTime && chunk.trim().length > 0) {
        firstTokenTime = performance.now();
        console.log(`⚡ First token arrived in ${Math.round(firstTokenTime - startTime)}ms`);
      }
      
      tokenCount++;
      process.stdout.write('.');
    }
    
    const totalTime = performance.now() - startTime;
    const tokenFrequency = tokenCount / (totalTime / 1000);
    
    console.log('\n\n📊 Streaming Performance Results:');
    console.log(`⏱️  Total response time: ${Math.round(totalTime)}ms`);
    console.log(`🎯 First token latency: ${firstTokenTime ? Math.round(firstTokenTime - startTime) : 'N/A'}ms`);
    console.log(`📈 Token frequency: ${tokenFrequency.toFixed(2)} Hz`);
    console.log(`📝 Total tokens received: ${tokenCount}`);
    console.log(`📄 Response length: ${responseText.length} characters`);
    
    // Validation checks
    console.log('\n✅ Streaming UX Validation:');
    
    if (firstTokenTime && (firstTokenTime - startTime) <= 500) {
      console.log('✅ First token latency ≤ 500ms: PASS');
    } else {
      console.log('❌ First token latency > 500ms: FAIL');
    }
    
    if (tokenFrequency >= 2) {
      console.log('✅ Token frequency ≥ 2Hz: PASS');
    } else {
      console.log('❌ Token frequency < 2Hz: FAIL');
    }
    
    // Check for citation JSON leakage
    const hasJsonLeakage = responseText.includes('[{"id":') || responseText.includes('{"title":');
    if (!hasJsonLeakage) {
      console.log('✅ No citation JSON leakage: PASS');
    } else {
      console.log('❌ Citation JSON detected in response: FAIL');
    }
    
    console.log('\n📝 Response preview:');
    console.log(responseText.slice(0, 200) + (responseText.length > 200 ? '...' : ''));
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  testStreamingResponse().catch(console.error);
}

module.exports = { testStreamingResponse }; 