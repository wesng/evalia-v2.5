const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:3000/chat');
  
  // Wait for textarea to be visible
  await page.waitForSelector('textarea[placeholder*="Type your message"]');
  
  // Get measurements
  const measurements = await page.evaluate(() => {
    const textarea = document.querySelector('textarea[placeholder*="Type your message"]');
    if (!textarea) return null;
    
    const computed = window.getComputedStyle(textarea);
    const rect = textarea.getBoundingClientRect();
    
    const parent = textarea.closest('.border-t');
    const parentComputed = parent ? window.getComputedStyle(parent) : null;
    const parentRect = parent ? parent.getBoundingClientRect() : null;
    
    return {
      textarea: {
        height: rect.height,
        minHeight: computed.minHeight,
        padding: `${computed.paddingTop} ${computed.paddingRight} ${computed.paddingBottom} ${computed.paddingLeft}`,
        fontSize: computed.fontSize,
        className: textarea.className
      },
      parent: parentRect ? {
        height: parentRect.height,
        padding: `${parentComputed.paddingTop} ${parentComputed.paddingRight} ${parentComputed.paddingBottom} ${parentComputed.paddingLeft}`
      } : null
    };
  });
  
  console.log('=== BEFORE OPTIMIZATION ===');
  console.log(`Textarea height: ${measurements.textarea.height}px`);
  console.log(`Textarea min-height: ${measurements.textarea.minHeight}`);
  console.log(`Textarea padding: ${measurements.textarea.padding}`);
  console.log(`Textarea font-size: ${measurements.textarea.fontSize}`);
  console.log(`Textarea classes: ${measurements.textarea.className}`);
  console.log(`Parent container height: ${measurements.parent.height}px`);
  console.log(`Parent padding: ${measurements.parent.padding}`);
  
  await browser.close();
})(); 