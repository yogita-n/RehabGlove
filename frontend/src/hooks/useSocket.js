/**
 * Custom hook for Socket.IO connection to the backend.
 * Provides live state, exercise updates, and session events.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const BACKEND_URL = 'http://localhost:3001';

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [liveState, setLiveState] = useState(null);
  const [exerciseUpdate, setExerciseUpdate] = useState(null);
  const [sessionEvent, setSessionEvent] = useState(null);
  const [assistEvent, setAssistEvent] = useState(null);

  useEffect(() => {
    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      console.log('🌐 Socket.IO connected');
    });

    socket.on('disconnect', () => {
      setConnected(false);
      console.log('🌐 Socket.IO disconnected');
    });

    socket.on('liveState', (state) => {
      setLiveState(state);
    });

    socket.on('exerciseUpdate', (update) => {
      setExerciseUpdate(update);
    });

    socket.on('sessionEvent', (event) => {
      setSessionEvent(event);
    });

    socket.on('assistTriggered', (data) => {
      setAssistEvent(data);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const emit = useCallback((event, data) => {
    if (socketRef.current) {
      socketRef.current.emit(event, data);
    }
  }, []);

  return {
    connected,
    liveState,
    exerciseUpdate,
    sessionEvent,
    assistEvent,
    emit,
  };
}

export default useSocket;
