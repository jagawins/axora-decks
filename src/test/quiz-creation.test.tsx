import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LivePollCreator from '@/components/polls/LivePollCreator';

const mocks = vi.hoisted(() => ({ insert: vi.fn(), toast: vi.fn(), fail: false, user: { id: "quiz-user" } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
  insert: (payload: Record<string, unknown>) => {
    mocks.insert(payload);
    return { select: () => ({ single: async () => mocks.fail
      ? { data: null, error: { message: 'Save failed' } }
      : { data: { ...payload, id: 'saved-quiz', created_at: '2026-12-26T00:00:00Z' }, error: null } }) };
  },
}) } }));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.fail = false; });
function open() { render(<MemoryRouter initialEntries={['/dashboard?tab=live-polls&create=true&type=quiz']}><LivePollCreator /></MemoryRouter>); }
async function fill() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Your question'), 'Which city is the UK capital?');
  await user.type(screen.getByLabelText('Option 2'), 'London');
  await user.type(screen.getByLabelText('Option 3'), 'Paris');
  await user.click(screen.getByRole('button', { name: 'Mark option 2 as correct' }));
  return user;
}
describe('quiz creation and saving', () => {
  it('opens the quiz form from its creation link', async () => {
    open();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create Quiz' })).toBeVisible());
    await waitFor(() => expect(screen.queryByText('Loading your polls...')).not.toBeInTheDocument());
  });
  it('saves the selected answer even when an earlier option is blank', async () => {
    open(); const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create Quiz' }));
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      poll_type: 'quiz', options: ['London', 'Paris'], correct_answer: 'London',
    })));
    await waitFor(() => expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument());
  });
  it('keeps the selected answer when an earlier option is removed', async () => {
    open(); const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Remove option 1' }));
    expect(screen.getByRole('button', { name: 'Mark option 1 as correct' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Create Quiz' }));
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ correct_answer: 'London' }));
  });
  it('does not save a quiz with a blank selected answer', async () => {
    open(); const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Mark option 1 as correct' }));
    expect(screen.getByRole('button', { name: 'Create Quiz' })).toBeDisabled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('keeps all inputs on failed save and allows a real retry without local success', async () => {
    mocks.fail = true;
    open(); const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create Quiz' }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' })));
    expect(screen.getByLabelText('Your question')).toHaveValue('Which city is the UK capital?');
    expect(screen.getByLabelText('Option 2')).toHaveValue('London');
    expect(screen.queryByText('1 poll')).not.toBeInTheDocument();
    mocks.fail = false;
    await user.click(screen.getByRole('button', { name: 'Create Quiz' }));
    await waitFor(() => expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument());
    expect(mocks.insert).toHaveBeenCalledTimes(2);
  });
});
