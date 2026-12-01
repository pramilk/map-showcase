import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
import { fakeDialog } from './testing/fakeDialog';

const show = (open: boolean, onConfirm = vi.fn(), onCancel = vi.fn()) =>
  render(
    <ConfirmDialog open={open} title="Choose a folder" confirm="Go ahead" onConfirm={onConfirm} onCancel={onCancel}>
      <p>It only looks like an upload.</p>
    </ConfirmDialog>,
  );

describe('ConfirmDialog', () => {
  beforeEach(fakeDialog);
  afterEach(cleanup);

  it('opens and closes with the open prop', () => {
    const view = show(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    view.rerender(
      <ConfirmDialog open title="Choose a folder" confirm="Go ahead" onConfirm={vi.fn()} onCancel={vi.fn()}>
        <p>It only looks like an upload.</p>
      </ConfirmDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Choose a folder' })).toBeTruthy();
    expect(screen.getByText('It only looks like an upload.')).toBeTruthy();
  });

  it('goes ahead on the confirm button, and says no on Cancel, Escape or a click outside', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    show(true, onConfirm, onCancel);
    fireEvent.click(screen.getByRole('button', { name: 'Go ahead' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    fireEvent.click(screen.getByRole('dialog'));
    expect(onCancel).toHaveBeenCalledTimes(3);
  });
});
