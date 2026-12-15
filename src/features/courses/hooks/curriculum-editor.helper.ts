/** Executes a curriculum mutation returning `{ ok, data }`, applying onSuccess and unified error handling. */
export async function runCurriculumMutation(params: {
  request: () => Promise<{ ok: boolean; data?: { success?: boolean; error?: string } | null }>;
  fallbackError: string;
  networkError: string;
  setError: (msg: string | null) => void;
  onSuccess: () => Promise<void>;
}) {
  const { request, fallbackError, networkError, setError, onSuccess } = params;
  setError(null);
  try {
    const { ok, data } = await request();
    if (ok && data?.success) {
      await onSuccess();
      return true;
    }
    setError(data?.error || fallbackError);
    return false;
  } catch {
    setError(networkError);
    return false;
  }
}
