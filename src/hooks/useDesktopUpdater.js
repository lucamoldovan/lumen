import { useCallback, useEffect, useState } from 'react';
import { createUpdaterErrorStatus, INITIAL_UPDATER_STATUS } from '../core/desktopUpdater.js';

/**
 * Owns the desktop release-check lifecycle so the console view does not
 * coordinate updater subscriptions or asynchronous update actions itself.
 * Browser preview builds remain usable without the Electron preload API.
 */
export function useDesktopUpdater(desktopApi = globalThis.window?.lumenDesktop) {
  const [updateStatus, setUpdateStatus] = useState(INITIAL_UPDATER_STATUS);
  const [updateBusy, setUpdateBusy] = useState(false);

  useEffect(() => {
    if (!desktopApi?.isDesktop) return undefined;
    let active = true;
    desktopApi.getUpdateStatus()
      .then(status => { if (active && status) setUpdateStatus(status); })
      .catch(() => {});
    const unsubscribe = desktopApi.onUpdateStatus(status => {
      if (active && status) setUpdateStatus(status);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [desktopApi]);

  const runUpdateAction = useCallback(async action => {
    if (!desktopApi?.isDesktop || typeof action !== 'function') return null;
    setUpdateBusy(true);
    try {
      const result = await action();
      if (result) setUpdateStatus(result);
      return result ?? null;
    } catch (error) {
      setUpdateStatus(current => createUpdaterErrorStatus(current, error));
      return null;
    } finally {
      setUpdateBusy(false);
    }
  }, [desktopApi]);

  return { updateStatus, updateBusy, runUpdateAction };
}
