import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../apps/web/src/App';
import { RequestLogCard } from '../../apps/web/src/components/RequestLogCard';
import type { RequestLogEntry } from '../../apps/web/src/hooks/useUuidBatch';
import type { UuidBatchResponse } from '../../apps/web/src/lib/api';

/**
 * The SPA as a whole over a stubbed `fetch`: what a person sees once the
 * debounced request lands, and what each control does. Timers are fake, so the
 * debounce is advanced rather than waited for.
 */

const BATCH: UuidBatchResponse = {
  random: ['550e8400-e29b-41d4-a716-446655440000'],
  startsWithLetter: ['a50e8400-e29b-41d4-a716-446655440000'],
  startsWithNumber: ['150e8400-e29b-41d4-a716-446655440000'],
};

const DEBOUNCE_MS = 500;
const DASHLESS_RANDOM = '550e8400e29b41d4a716446655440000';

const fetchMock = vi.fn<typeof fetch>();
const writeText = vi.fn<() => Promise<void>>();

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Content-Type': 'application/json' } });
}

function respondWith(body: unknown, status = 200): void {
  fetchMock.mockResolvedValueOnce(jsonResponse(body, status));
}

async function settle(milliseconds = DEBOUNCE_MS): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe('the UUID page', () => {
  it('starts with placeholders and an empty request log', async () => {
    respondWith(BATCH);
    render(<App />);

    expect(screen.getByRole('heading', { name: 'UUID Generator' })).toBeInTheDocument();
    expect(screen.getAllByText('--------')).toHaveLength(3);
    expect(screen.getByText('No requests yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'OpenAPI documentation' })).toHaveAttribute('href', '/docs');
    expect(fetchMock).not.toHaveBeenCalled();

    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(fetchMock.mock.calls[0][0] as string, 'https://uuid.example');
    expect(url.pathname).toBe('/api/uuid/batch');
    expect(url.searchParams.get('randomCount')).toBe('1');
    expect(url.searchParams.get('letterCount')).toBe('1');
    expect(url.searchParams.get('numberCount')).toBe('1');
  });

  it('shows the three UUIDs and the request log once the request lands', async () => {
    respondWith(BATCH);
    render(<App />);
    await settle();

    expect(screen.getByText(BATCH.random[0])).toBeInTheDocument();
    expect(screen.getByText(BATCH.startsWithLetter[0])).toBeInTheDocument();
    expect(screen.getByText(BATCH.startsWithNumber[0])).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText('Random, letter-starting and number-starting UUIDs')).toBeInTheDocument();
  });

  it('copies the displayed value', async () => {
    respondWith(BATCH);
    render(<App />);
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Copy Random UUID with dashes' }));
    await act(async () => {});

    expect(writeText).toHaveBeenCalledWith(BATCH.random[0]);
    expect(screen.getByRole('button', { name: 'Copied Random UUID' })).toBeInTheDocument();
  });

  it('toggles the format for display and clipboard, and persists it', async () => {
    respondWith(BATCH);
    render(<App />);
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Without dashes' }));

    expect(screen.getByText(DASHLESS_RANDOM)).toBeInTheDocument();
    expect(localStorage.getItem('uuid-generator:include-dashes')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Copy Random UUID without dashes' }));
    await act(async () => {});
    expect(writeText).toHaveBeenCalledWith(DASHLESS_RANDOM);

    fireEvent.click(screen.getByRole('button', { name: 'With dashes' }));

    expect(screen.getByText(BATCH.random[0])).toBeInTheDocument();
    expect(localStorage.getItem('uuid-generator:include-dashes')).toBe('true');
  });

  it('refetches when Refresh is pressed', async () => {
    respondWith(BATCH);
    render(<App />);
    await settle();

    respondWith(BATCH);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('alerts with the API message and keeps it in an expandable request log', async () => {
    const message = 'Invalid request parameters: count: Count must be between 1 and 200.';
    respondWith({ Exception: { Type: 'BadRequest', Message: message } }, 400);
    render(<App />);
    await settle();

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByText('400')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Random UUID with dashes' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Show error message' }));
    expect(screen.getByText(message, { selector: 'pre' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide error message' }));
    expect(screen.queryByText(message, { selector: 'pre' })).not.toBeInTheDocument();
  });
});

describe('RequestLogCard', () => {
  it('renders an error without a message without offering an expander', () => {
    const request: RequestLogEntry = {
      id: 'batch',
      label: 'Random, letter-starting and number-starting UUIDs',
      method: 'GET',
      url: '/api/uuid/batch',
      status: 500,
      ok: false,
      errorMessage: null,
      timestamp: 0,
    };

    render(<RequestLogCard request={request} />);

    expect(screen.getByText('500')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show error message' })).not.toBeInTheDocument();
  });
});
