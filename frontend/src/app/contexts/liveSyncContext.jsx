import { useEffect } from 'react';
import { useAuth } from './authContext';
import { connectSocket, disconnectSocket } from '../services/socket';
import { bindBFCacheRestore } from '../utils/navigationSession';
import { scheduleSharedLiveRefresh } from '../utils/liveRefresh';

/** One socket connection per logged-in session; listing events bridge to DOM. */
export function LiveSyncProvider({ children }) {
  const { user } = useAuth();

  useEffect(() => {
    connectSocket(user?.id);
    return () => disconnectSocket();
  }, [user?.id]);

  useEffect(() => bindBFCacheRestore(() => scheduleSharedLiveRefresh(0)), []);

  return children;
}
