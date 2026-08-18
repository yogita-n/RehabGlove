/**
 * Module 5 — Realtime Broadcast
 * 
 * Socket.IO server for pushing processed state to the frontend in real time.
 * Emits: liveState, exerciseUpdate, sessionEvent, assistTriggered
 */
const { Server } = require('socket.io');

class Broadcast {
  constructor() {
    this.io = null;
    this.connectedClients = 0;
  }

  /**
   * Attach Socket.IO to the HTTP server.
   */
  attach(httpServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
        methods: ['GET', 'POST'],
      },
      pingInterval: 10000,
      pingTimeout: 5000,
    });

    this.io.on('connection', (socket) => {
      this.connectedClients++;
      console.log(`🌐 Client connected (${this.connectedClients} total): ${socket.id}`);

      socket.on('disconnect', () => {
        this.connectedClients--;
        console.log(`🌐 Client disconnected (${this.connectedClients} total): ${socket.id}`);
      });

      // Handle client requests for current state
      socket.on('getExerciseState', (callback) => {
        if (typeof callback === 'function') {
          callback(this._lastExerciseState || null);
        }
      });
    });

    console.log('🌐 Socket.IO broadcast ready');
  }

  /**
   * Broadcast live processed state to all connected clients.
   * Called every frame (~20 Hz).
   */
  emitLiveState(state) {
    if (this.io) {
      this.io.emit('liveState', state);
    }
  }

  /**
   * Broadcast exercise state update (state change, rep, etc.).
   */
  emitExerciseUpdate(update) {
    this._lastExerciseState = update;
    if (this.io) {
      this.io.emit('exerciseUpdate', update);
    }
  }

  /**
   * Broadcast a session event (session started, ended, milestone).
   */
  emitSessionEvent(event) {
    if (this.io) {
      this.io.emit('sessionEvent', event);
    }
  }

  /**
   * Broadcast assist trigger notification.
   */
  emitAssistTriggered(data) {
    if (this.io) {
      this.io.emit('assistTriggered', data);
    }
  }

  /**
   * Get connection info for status display.
   */
  getStatus() {
    return {
      connectedClients: this.connectedClients,
    };
  }
}

module.exports = Broadcast;
