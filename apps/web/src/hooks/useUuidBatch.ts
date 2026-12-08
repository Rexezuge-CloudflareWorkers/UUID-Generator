import { ServiceError } from '@rexezuge/errors';
import { useNotice } from '@rexezuge/web';
import type { Notice } from '@rexezuge/web';
import { useCallback, useEffect, useRef, useState } from 'react';
import { UUID_BATCH_PATH, UUID_BATCH_QUERY, uuidApi } from '../lib/api';
import type { UuidApi } from '../lib/api';
import { PLACEHOLDER_UUID } from '../lib/uuid';

export interface UuidBatch {
  random: string;
  startsWithLetter: string;
  startsWithNumber: string;
}

export interface RequestLogEntry {
  id: 'batch';
  label: string;
  method: 'GET';
  url: string;
  status: number;
  ok: boolean;
  errorMessage: string | null;
  timestamp: number;
}

export interface UseUuidBatchResult {
  uuids: UuidBatch;
  request: RequestLogEntry | null;
  notice: Notice | null;
  refresh: () => void;
}

const FETCH_DEBOUNCE_MS = 500;

const EMPTY_BATCH: UuidBatch = {
  random: PLACEHOLDER_UUID,
  startsWithLetter: PLACEHOLDER_UUID,
  startsWithNumber: PLACEHOLDER_UUID,
};

const REQUEST_LABEL = 'Random, letter-starting and number-starting UUIDs';

const REQUEST_URL = `${UUID_BATCH_PATH}?${new URLSearchParams({
  randomCount: String(UUID_BATCH_QUERY.randomCount),
  letterCount: String(UUID_BATCH_QUERY.letterCount),
  numberCount: String(UUID_BATCH_QUERY.numberCount),
})}`;

/**
 * One batch request, on mount and on explicit refresh. Edits to the display
 * format stay client-side; the debounce exists so a burst of refresh presses
 * still collapses into one request. Superseded requests are aborted and their
 * errors stay silent, and every outcome is recorded for `RequestLogCard`.
 */
export function useUuidBatch(api: UuidApi = uuidApi): UseUuidBatchResult {
  const [uuids, setUuids] = useState<UuidBatch>(EMPTY_BATCH);
  const [request, setRequest] = useState<RequestLogEntry | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const { notice, showNotice, dismissNotice } = useNotice();
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const generateBatch = useCallback(async (): Promise<void> => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const { signal } = controller;
    const timestamp = Date.now();

    try {
      const response = await api.generateBatch(signal);
      setRequest({
        id: 'batch',
        label: REQUEST_LABEL,
        method: 'GET',
        url: REQUEST_URL,
        status: 200,
        ok: true,
        errorMessage: null,
        timestamp,
      });
      dismissNotice();
      setUuids({
        random: response.random[0] ?? PLACEHOLDER_UUID,
        startsWithLetter: response.startsWithLetter[0] ?? PLACEHOLDER_UUID,
        startsWithNumber: response.startsWithNumber[0] ?? PLACEHOLDER_UUID,
      });
    } catch (error: unknown) {
      if (signal.aborted) return;
      const failure = ServiceError.from(error);
      setRequest({
        id: 'batch',
        label: REQUEST_LABEL,
        method: 'GET',
        url: REQUEST_URL,
        status: failure.status,
        ok: false,
        errorMessage: failure.message,
        timestamp,
      });
      showNotice('error', failure.message);
    }
  }, [api, dismissNotice, showNotice]);

  useEffect(() => {
    const timeout = setTimeout(() => void generateBatch(), FETCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [refreshToken, generateBatch]);

  const refresh = useCallback((): void => setRefreshToken((value) => value + 1), []);

  return { uuids, request, notice, refresh };
}
