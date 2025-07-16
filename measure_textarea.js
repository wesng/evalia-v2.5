const textarea = document.querySelector('textarea[placeholder*="Type your message"]');
if (textarea) {
  const computed = window.getComputedStyle(textarea);
  const rect = textarea.getBoundingClientRect();
  console.log('=== BEFORE OPTIMIZATION ===');
  console.log(`Textarea height: ${rect.height}px`);
  console.log(`Min-height: ${computed.minHeight}`);
  console.log(`Padding: ${computed.paddingTop} ${computed.paddingRight} ${computed.paddingBottom} ${computed.paddingLeft}`);
  console.log(`Margin: ${computed.marginTop} ${computed.marginRight} ${computed.marginBottom} ${computed.marginLeft}`);
  console.log(`Border: ${computed.borderWidth}`);
  console.log(`Font-size: ${computed.fontSize}`);
  console.log(`Line-height: ${computed.lineHeight}`);
  
  // Check parent container
  const parent = textarea.closest('.border-t');
  if (parent) {
    const parentComputed = window.getComputedStyle(parent);
    const parentRect = parent.getBoundingClientRect();
    console.log(`Parent container height: ${parentRect.height}px`);
    console.log(`Parent padding: ${parentComputed.paddingTop} ${parentComputed.paddingRight} ${parentComputed.paddingBottom} ${parentComputed.paddingLeft}`);
  }
} else {
  console.log('Textarea not found');
}
