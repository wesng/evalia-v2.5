// Simple test to verify chat page loads without errors
'use strict'; // Simple test to verify chat page loads without errors
const http = require('node:http');

function testChatPage() {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: 3000,
        path: '/chat',
        method: 'GET',
        timeout: 5000,
      },
      (res) => {
        if (res.statusCode === 200) {
          resolve(true);
        } else {
          reject(new Error(`Status code: ${res.statusCode}`));
        }
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout'));
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}
testChatPage()
  .then(() => {
    process.exit(0);
  })
  .catch((_err) => {
    process.exit(1);
  });
