import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { Textarea } from '@repo/design-system/components/ui/textarea';

describe('Textarea Compact Variant', () => {
  test('default variant renders with standard min-height', () => {
    render(<Textarea placeholder="Default textarea" />);
    const textarea = screen.getByPlaceholderText('Default textarea');
    
    expect(textarea.className).toContain('min-h-16');
    expect(textarea.className).not.toContain('min-h-[40px]');
  });

  test('compact variant renders with reduced min-height and smaller text', () => {
    render(<Textarea variant="compact" placeholder="Compact textarea" />);
    const textarea = screen.getByPlaceholderText('Compact textarea');
    
    expect(textarea.className).toContain('min-h-[40px]');
    expect(textarea.className).toContain('text-sm');
    expect(textarea.className).not.toContain('min-h-16');
  });

  test('compact variant accepts custom className overrides', () => {
    render(
      <Textarea 
        variant="compact" 
        placeholder="Custom compact" 
        className="border-red-500"
      />
    );
    const textarea = screen.getByPlaceholderText('Custom compact');
    
    expect(textarea.className).toContain('min-h-[40px]');
    expect(textarea.className).toContain('border-red-500');
  });

  test('compact variant handles user input correctly', async () => {
    const user = userEvent.setup();
    render(<Textarea variant="compact" placeholder="Type here" />);
    const textarea = screen.getByPlaceholderText('Type here') as HTMLTextAreaElement;
    
    await user.type(textarea, 'Hello world');
    expect(textarea.value).toBe('Hello world');
  });

  test('variant prop defaults to default when not specified', () => {
    render(<Textarea placeholder="No variant specified" />);
    const textarea = screen.getByPlaceholderText('No variant specified');
    
    expect(textarea.className).toContain('min-h-16');
  });
}); 