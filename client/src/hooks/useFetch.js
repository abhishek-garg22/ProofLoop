import { useCallback, useEffect, useRef, useState } from "react";

// Loads data when a screen opens or when `requestKey` changes (a new page, a new filter).
//
//   const { data, error, loading, reload, setData } = useFetch(
//     () => listMyJobs({ status, page }),
//     `${status}:${page}`
//   );
//
// - `requestKey` identifies the request: change it to load again.
// - `loading` is true until the response for the CURRENT key has arrived. Earlier data
//   stays available meanwhile, so a list can stay on screen (dimmed) while the next page loads.
// - Responses that arrive for an outdated key are ignored.
// - `reload()` repeats the same request (for a Retry button).
// - `setData()` replaces the data (for example with a job returned by an update).
export function useFetch(fetcher, requestKey = "") {
  const fetcherRef = useRef(fetcher);
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState({ id: null, data: null, error: null });

  // Always call the latest version of the fetcher without restarting the request.
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const id = `${requestKey}#${reloadCount}`;

  useEffect(() => {
    let cancelled = false;

    fetcherRef
      .current()
      .then((data) => {
        if (!cancelled) setResult({ id, data, error: null });
      })
      .catch((error) => {
        if (!cancelled) setResult({ id, data: null, error });
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  const setData = useCallback(
    (next) =>
      setResult((current) => ({
        ...current,
        data: typeof next === "function" ? next(current.data) : next,
      })),
    [],
  );

  const loading = result.id !== id;

  return {
    data: result.data,
    error: loading ? null : result.error,
    loading,
    reload,
    setData,
  };
}
