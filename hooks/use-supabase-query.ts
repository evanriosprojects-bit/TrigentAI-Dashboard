// hooks/use-supabase-query.ts
// Hook for querying Supabase with loading and error states

import { useEffect, useState, useCallback, useRef } from 'react';

interface UseSupabaseQueryOptions {
  enabled?: boolean;
  refetchInterval?: number;
  staleTime?: number;
  retry?: number;
}

interface UseSupabaseQueryReturn<T> {
  data: T | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useSupabaseQuery<T>(
  queryFn: () => Promise<T>,
  dependencies: any[] = [],
  options: UseSupabaseQueryOptions = {}
): UseSupabaseQueryReturn<T> {
  const {
    enabled = true,
    refetchInterval,
    staleTime = 5 * 60 * 1000, // 5 minutes
    retry = 3,
  } = options;

  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const retryCountRef = useRef(0);
  const isMountedRef = useRef(true);
  const lastFetchTimeRef = useRef(0);
  const refetchTimeoutRef = useRef<NodeJS.Timeout>();

  const fetchData = useCallback(async () => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    const now = Date.now();
    
    // Check if we should use cached data
    if (data !== null && now - lastFetchTimeRef.current < staleTime) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setIsError(false);
      setError(null);

      const result = await queryFn();

      if (isMountedRef.current) {
        setData(result);
        setError(null);
        setIsError(false);
        retryCountRef.current = 0;
        lastFetchTimeRef.current = now;
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown error');

      if (isMountedRef.current) {
        // Retry logic
        if (retryCountRef.current < retry) {
          retryCountRef.current++;
          console.warn(
            `Query failed, retrying (${retryCountRef.current}/${retry}):`,
            error.message
          );
          
          // Exponential backoff: 1s, 2s, 4s, etc.
          const delayMs = Math.pow(2, retryCountRef.current - 1) * 1000;
          refetchTimeoutRef.current = setTimeout(fetchData, delayMs);
        } else {
          setError(error);
          setIsError(true);
          setData(null);
        }
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [queryFn, enabled, retry, data, staleTime]);

  useEffect(() => {
    fetchData();

    return () => {
      if (refetchTimeoutRef.current) {
        clearTimeout(refetchTimeoutRef.current);
      }
    };
  }, dependencies);

  // Set up refetch interval if specified
  useEffect(() => {
    if (!refetchInterval || !enabled) return;

    const intervalId = setInterval(fetchData, refetchInterval);

    return () => clearInterval(intervalId);
  }, [refetchInterval, enabled, fetchData]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refetch = useCallback(async () => {
    retryCountRef.current = 0;
    lastFetchTimeRef.current = 0;
    await fetchData();
  }, [fetchData]);

  return {
    data,
    isLoading,
    isError,
    error,
    refetch,
  };
}

/**
 * Hook for mutations (create, update, delete)
 */
interface UseSuppabseMutationOptions {
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
}

interface UseSupabaseMutationReturn<T, S> {
  mutate: (data: T) => Promise<S>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  data: S | null;
  reset: () => void;
}

export function useSupabaseMutation<T, S>(
  mutationFn: (data: T) => Promise<S>,
  options: UseSuppabseMutationOptions = {}
): UseSupabaseMutationReturn<T, S> {
  const { onSuccess, onError } = options;

  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<S | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const mutate = useCallback(
    async (input: T): Promise<S> => {
      try {
        setIsLoading(true);
        setIsError(false);
        setError(null);

        const result = await mutationFn(input);

        if (isMountedRef.current) {
          setData(result);
          setError(null);
          setIsError(false);
          onSuccess?.(result);
        }

        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Mutation failed');

        if (isMountedRef.current) {
          setError(error);
          setIsError(true);
          setData(null);
          onError?.(error);
        }

        throw error;
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [mutationFn, onSuccess, onError]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setIsError(false);
    setIsLoading(false);
  }, []);

  return {
    mutate,
    isLoading,
    isError,
    error,
    data,
    reset,
  };
}
