import '@testing-library/jest-dom';
import React from 'react';
import { vi } from 'vitest';

// Enhanced Next.js App Router mocking for enterprise testing
const mockRouterState = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

// Mock Next.js router with proper App Router support
vi.mock('next/navigation', () => ({
  useRouter: () => mockRouterState,
  usePathname: () => '/test-path',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  notFound: vi.fn(),
  redirect: vi.fn(),
}));

// Mock Next.js App Router context - critical for component mounting
const AppRouterContextProvider = ({
  children,
}: { children: React.ReactNode }) => {
  return React.createElement(
    'div',
    { 'data-testid': 'app-router-mock' },
    children
  );
};

vi.mock('next/dist/shared/lib/app-router-context.shared-runtime', () => ({
  AppRouterContext: {
    Provider: AppRouterContextProvider,
  },
  LayoutRouterContext: {
    Provider: AppRouterContextProvider,
  },
  GlobalLayoutRouterContext: {
    Provider: AppRouterContextProvider,
  },
}));

// Mock Next.js App Router hooks more comprehensively
vi.mock('next/dist/client/components/navigation', () => ({
  useRouter: () => mockRouterState,
  usePathname: () => '/test-path',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

// Mock Next.js image
vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => {
    // eslint-disable-next-line @next/next/no-img-element, @typescript-eslint/no-explicit-any
    return { type: 'img', props: { src, alt, ...props } };
  },
}));

// Mock environment variables (using Object.assign to avoid readonly property error)
Object.assign(process.env, {
  NODE_ENV: 'test',
  NEXTAUTH_SECRET: 'test-secret',
  OPENAI_API_KEY: 'test-openai-key',
});

// Global test utilities - Enhanced ResizeObserver mock for dropdown components
class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

global.ResizeObserver = MockResizeObserver;

// Mock IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock window.getComputedStyle for layout testing
Object.defineProperty(window, 'getComputedStyle', {
  value: () => ({
    getPropertyValue: () => '',
  }),
});

// Mock document.createRange for text selection (proper Range class implementation)
class MockRange implements Range {
  readonly START_TO_START = 0;
  readonly START_TO_END = 1;
  readonly END_TO_END = 2;
  readonly END_TO_START = 3;

  collapsed = false;
  commonAncestorContainer = document.createElement('div');
  endContainer = document.createElement('div');
  endOffset = 0;
  startContainer = document.createElement('div');
  startOffset = 0;

  getBoundingClientRect() {
    return {
      bottom: 0,
      height: 0,
      left: 0,
      right: 0,
      top: 0,
      width: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
  }

  getClientRects() {
    return {
      item: () => null,
      length: 0,
      [Symbol.iterator]: vi.fn(),
    } as any;
  }

  cloneContents(): DocumentFragment {
    return new DocumentFragment();
  }
  cloneRange(): Range {
    return new MockRange();
  }
  collapse(_toStart?: boolean): void {}
  compareBoundaryPoints(_how: number, _sourceRange: Range): number {
    return 0;
  }
  comparePoint(_node: Node, _offset: number): number {
    return 0;
  }
  createContextualFragment(_fragment: string): DocumentFragment {
    return new DocumentFragment();
  }
  deleteContents(): void {}
  detach(): void {}
  extractContents(): DocumentFragment {
    return new DocumentFragment();
  }
  insertNode(_node: Node): void {}
  intersectsNode(_node: Node): boolean {
    return false;
  }
  isPointInRange(_node: Node, _offset: number): boolean {
    return false;
  }
  selectNode(_node: Node): void {}
  selectNodeContents(_node: Node): void {}
  setEnd(_node: Node, _offset: number): void {}
  setEndAfter(_node: Node): void {}
  setEndBefore(_node: Node): void {}
  setStart(_node: Node, _offset: number): void {}
  setStartAfter(_node: Node): void {}
  setStartBefore(_node: Node): void {}
  surroundContents(_newParent: Node): void {}
  toString(): string {
    return '';
  }
}

Object.defineProperty(document, 'createRange', {
  value: () => new MockRange(),
});

// Mock Next.js client-side navigation components
vi.mock('next/link', () => {
  return {
    __esModule: true,
    default: ({ children, href, ...props }: any) => {
      return React.createElement('a', { href, ...props }, children);
    },
  };
});

// Mock Next.js Image component for unit tests
vi.mock('next/image', () => {
  return {
    __esModule: true,
    default: ({ src, alt, ...props }: any) => {
      return React.createElement('img', { src, alt, ...props });
    },
  };
});

// Mock Radix UI floating elements for dropdown components
vi.mock('@radix-ui/react-dropdown-menu', async () => {
  const original = await vi.importActual('@radix-ui/react-dropdown-menu');
  return {
    ...original,
    DropdownMenuTrigger: ({ children, ...props }: any) => {
      return React.createElement(
        'div',
        { ...props, 'data-testid': 'dropdown-trigger' },
        children
      );
    },
    DropdownMenuContent: ({ children, ...props }: any) => {
      return React.createElement(
        'div',
        { ...props, 'data-testid': 'dropdown-content' },
        children
      );
    },
  };
});

// Mock Sonner toast for notifications
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));
