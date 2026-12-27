export const INITIAL_UPDATER_STATUS = Object.freeze({
  state: 'checking',
  currentVersion: '—',
  message: 'Checking update status…',
});

export function createUpdaterErrorStatus(currentStatus, error) {
  const message = error instanceof Error ? error.message : String(error ?? 'Unknown updater error');
  return {
    ...(currentStatus && typeof currentStatus === 'object' ? currentStatus : INITIAL_UPDATER_STATUS),
    state: 'error',
    message,
  };
}
