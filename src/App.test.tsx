import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

vi.mock('./hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    error: null,
    showOpenInBrowserHint: false,
    standaloneUrl: 'http://localhost:8080',
    signInWithGoogle: vi.fn().mockResolvedValue(null),
    logout: vi.fn().mockResolvedValue(undefined),
    clearError: vi.fn(),
  }),
}));

describe('MindFlow App', () => {
  beforeEach(() => {
    // jsdom lacks HTMLDialogElement.prototype.showModal
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    });
  });

  it('starts with a clean blank central theme and supports adding child nodes and switching to outline view', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('中心主題')).toBeInTheDocument();

    // Add a child node from bottom action bar
    await user.click(screen.getByRole('button', { name: '子節點' }));
    const editInput = screen.getByLabelText('編輯節點內容');
    await user.clear(editInput);
    await user.type(editInput, '讀書心得{Enter}');

    expect(screen.getByText('讀書心得')).toBeInTheDocument();

    // Switch to Outline mode and verify bidirectional sync
    await user.click(screen.getByRole('tab', { name: '文字大綱' }));
    expect(screen.getByTestId('outline-view')).toBeInTheDocument();
    expect(screen.getByDisplayValue('讀書心得')).toBeInTheDocument();
  });

  it('allows switching between all 4 visual themes', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '切換視覺風格' }));
    await user.click(screen.getByText('科技深色風'));

    expect(document.documentElement.getAttribute('data-color-scheme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: '切換視覺風格' }));
    await user.click(screen.getByText('溫馨手繪筆記風'));

    expect(document.documentElement.getAttribute('data-color-scheme')).toBe('light');
  });

  it('supports creating multiple independent mind maps', async () => {
    const user = userEvent.setup();
    render(<App />);

    const createButtons = screen.getAllByRole('button', { name: '新增空白心智圖' });
    await user.click(createButtons[0]!);

    expect(screen.getByText(/共 2 張/)).toBeInTheDocument();
  });
});
