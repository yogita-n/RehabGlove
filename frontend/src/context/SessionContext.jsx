/**
 * Session Context — Global state for current session.
 * Provides exercise list, session controls, and device status.
 */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const API_URL = 'http://localhost:3001/api';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [exercises, setExercises] = useState([]);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [systemStatus, setSystemStatus] = useState(null);

  // Fetch exercises on mount
  useEffect(() => {
    fetch(`${API_URL}/exercises`)
      .then((res) => res.json())
      .then((data) => {
        setExercises(data);
        if (data.length > 0) setSelectedExercise(data[0]);
      })
      .catch((err) => console.error('Failed to fetch exercises:', err));
  }, []);

  // Fetch status periodically
  useEffect(() => {
    const interval = setInterval(() => {
      fetch(`${API_URL}/status`)
        .then((res) => res.json())
        .then(setSystemStatus)
        .catch(() => {});
    }, 3000);

    // Initial fetch
    fetch(`${API_URL}/status`)
      .then((res) => res.json())
      .then(setSystemStatus)
      .catch(() => {});

    return () => clearInterval(interval);
  }, []);

  // Start session
  const startSession = useCallback(async (exerciseId) => {
    try {
      const res = await fetch(`${API_URL}/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exerciseId }),
      });
      const data = await res.json();
      setSessionId(data.sessionId);
      setSessionActive(true);
      return data;
    } catch (err) {
      console.error('Failed to start session:', err);
      return null;
    }
  }, []);

  // Stop session
  const stopSession = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/session/stop`, {
        method: 'POST',
      });
      const data = await res.json();
      setSessionActive(false);
      setSessionId(null);

      // Refresh history
      fetchHistory();

      return data;
    } catch (err) {
      console.error('Failed to stop session:', err);
      return null;
    }
  }, []);

  // Fetch session history
  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/sessions`);
      const data = await res.json();
      setSessionHistory(data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  }, []);

  // Fetch history on mount
  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const value = {
    exercises,
    selectedExercise,
    setSelectedExercise,
    sessionActive,
    sessionId,
    startSession,
    stopSession,
    sessionHistory,
    fetchHistory,
    systemStatus,
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}

export default SessionContext;
