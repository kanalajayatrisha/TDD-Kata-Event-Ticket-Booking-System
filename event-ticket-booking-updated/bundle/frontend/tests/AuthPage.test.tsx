import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../src/api', async (orig) => ({
  ...(await orig<typeof import('../src/api')>()),
  api: { login: vi.fn(), register: vi.fn() },
}));
import { api, ApiError } from '../src/api';
import AuthPage from '../src/components/AuthPage';

const onSession = vi.fn();
beforeEach(() => vi.clearAllMocks());

describe('AuthPage', () => {
  it('logs in with email and password', async () => {
    vi.mocked(api.login).mockResolvedValue({ token: 't', user: { id: 1, name: 'A', email: 'a@x.com', role: 'user' } });
    render(<AuthPage onSession={onSession} />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@x.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(onSession).toHaveBeenCalledWith(expect.objectContaining({ token: 't' })));
  });

  it('registers, then logs in automatically', async () => {
    vi.mocked(api.register).mockResolvedValue({ id: 1, name: 'A', email: 'a@x.com', role: 'user' });
    vi.mocked(api.login).mockResolvedValue({ token: 't', user: { id: 1, name: 'A', email: 'a@x.com', role: 'user' } });
    render(<AuthPage onSession={onSession} />);
    await userEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Email'), 'a@x.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(api.register).toHaveBeenCalledWith({ name: 'Asha', email: 'a@x.com', password: 'Passw0rd!' }));
    await waitFor(() => expect(onSession).toHaveBeenCalled());
  });

  it('shows the server error for bad credentials', async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError(401, 'Invalid email or password'));
    render(<AuthPage onSession={onSession} />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@x.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongwrong');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(onSession).not.toHaveBeenCalled();
  });

  it('explains when the API cannot be reached', async () => {
    vi.mocked(api.login).mockRejectedValue(new TypeError('Failed to fetch'));
    render(<AuthPage onSession={onSession} />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@x.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i);
  });
});
