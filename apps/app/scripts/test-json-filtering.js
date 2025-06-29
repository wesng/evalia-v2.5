#!/usr/bin/env node

/**
 * Manual Test: JSON Citation Filtering
 * 
 * This script validates that our SecureTextRenderer properly filters
 * citation JSON during streaming to prevent exposure to end users.
 */

// Simulate the stripCitationJsonDuringStreaming function
function stripCitationJsonDuringStreaming(content) {
  let cleaned = content;

  // Remove complete citation blocks
  cleaned = cleaned.replace(
    /(CITATIONS?|SOURCES?):\s*```json[\s\S]*?```/gi,
    ''
  );

  // Remove incomplete citation blocks (streaming in progress)
  cleaned = cleaned.replace(
    /(CITATIONS?|SOURCES?):\s*```json[\s\S]*$/gi,
    ''
  );

  // Remove citation blocks without markdown
  cleaned = cleaned.replace(
    /(CITATIONS?|SOURCES?):\s*\[[\s\S]*?\]/gi,
    ''
  );

  // Remove incomplete JSON arrays
  cleaned = cleaned.replace(
    /(CITATIONS?|SOURCES?):\s*\[[\s\S]*$/gi,
    ''
  );

  // Remove citation headers with incomplete JSON objects
  cleaned = cleaned.replace(
    /(CITATIONS?|SOURCES?):\s*\{[\s\S]*$/gi,
    ''
  );

  // Remove just the citation headers if they appear at the end
  cleaned = cleaned.replace(
    /(CITATIONS?|SOURCES?):\s*$/gi,
    ''
  );

  return cleaned.trim();
}

console.log('🧪 Testing JSON Citation Filtering\n');

// Test cases that simulate streaming scenarios
const testCases = [
  {
    name: 'Complete response with citations',
    input: 'Here is the answer to your question.\n\nCITATIONS:\n```json\n[\n  {\n    "id": "1",\n    "title": "Source Document",\n    "page": 5\n  }\n]\n```',
    expectedOutput: 'Here is the answer to your question.'
  },
  {
    name: 'Incomplete streaming with partial JSON',
    input: 'This is the response content.\n\nCITATIONS:\n[\n  {\n    "id": "1",\n    "title": "Partial',
    expectedOutput: 'This is the response content.'
  },
  {
    name: 'Just citation header during streaming',
    input: 'Answer content here.\n\nCITATIONS:',
    expectedOutput: 'Answer content here.'
  },
  {
    name: 'Response without citations',
    input: 'This is a clean response without any citations.',
    expectedOutput: 'This is a clean response without any citations.'
  }
];

// Run tests
let passed = 0;
let failed = 0;

testCases.forEach((testCase, index) => {
  console.log('Test ' + (index + 1) + ': ' + testCase.name);
  console.log('Input: "' + testCase.input + '"');
  
  const result = stripCitationJsonDuringStreaming(testCase.input);
  console.log('Output: "' + result + '"');
  console.log('Expected: "' + testCase.expectedOutput + '"');
  
  const success = result === testCase.expectedOutput;
  console.log('Result: ' + (success ? '✅ PASS' : '❌ FAIL') + '\n');
  
  if (success) {
    passed++;
  } else {
    failed++;
  }
});

console.log('📊 Results: ' + passed + ' passed, ' + failed + ' failed');

if (failed === 0) {
  console.log('🎉 All JSON filtering tests passed! Citation exposure is prevented during streaming.');
} else {
  console.log('⚠️  Some tests failed. Please review the filtering logic.');
} 