/**
 * Rehab Glove Backend — Main Server
 * 
 * Wires together all modules:
 *   Ingestion → Calibration → Exercise Engine → Broadcast + Firestore
 *                                             → Assist-Control → MQTT
 * 
 * Also serves REST API endpoints for exercise listing, session history, etc.
 * 
 * For development: an embedded simulator feeds packets directly into the 
 * ingestion pipeline (no MQTT broker needed). When real hardware is ready,
 * MQTT ingestion is also available and will work alongside the simulator.
 */
const express = require('express');
const http = require('http');
const cors = require('cors');
const config = require('./config');

// Import modules
const Ingestion = require('./modules/ingestion');
const Calibration = require('./modules/calibration');
const ExerciseEngine = require('./modules/exerciseEngine');
const AssistControl = require('./modules/assistControl');
const Broadcast = require('./modules/broadcast');
const FirestorePersistence = require('./modules/firestore');

// ─── Initialize ───────────────────────────────────────────

const app = express();
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'] }));
app.use(express.json());

const server = http.createServer(app);

// Module instances
const ingestion = new Ingestion();
const calibration = new Calibration();
const exerciseEngine = new ExerciseEngine();
const assistControl = new AssistControl(ingestion);
const broadcast = new Broadcast();
const persistence = new FirestorePersistence();

// Active session tracking
let activeSessionId = null;
let sessionStartTime = null;
let frameCount = 0;

// ─── Embedded Simulator ───────────────────────────────────

/**
 * Built-in simulator that feeds packets directly to the ingestion pipeline.
 * No MQTT broker required for development.
 */
class EmbeddedSimulator {
  constructor(ingestionModule) {
    this.ingestion = ingestionModule;
    this.interval = null;
    this.frame = 0;
    this.exerciseId = 'open_close_v1';
    this.deviceId = config.defaultDeviceId;
    this.rate = config.simulatorRate;
    this.sessionId = `sess_sim_${Date.now()}`;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.frame = 0;

    console.log(`🧤 Embedded simulator started (${this.rate} Hz, exercise: ${this.exerciseId})`);

    this.interval = setInterval(() => {
      const t = this.frame / this.rate;
      const packet = this._generatePacket(t);

      // Feed directly into ingestion pipeline
      this.ingestion.emit('rawPacket', packet);

      // Log every 5 seconds
      if (this.frame % (this.rate * 5) === 0 && this.frame > 0) {
        const flex = packet.raw_flex;
        console.log(
          `  [sim ${t.toFixed(0)}s] thumb:${flex.thumb} idx:${flex.index} mid:${flex.middle} | mode:${this.exerciseId}`
        );
      }

      this.frame++;
    }, 1000 / this.rate);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
      this.running = false;
      console.log('🧤 Embedded simulator stopped');
    }
  }

  setExercise(exerciseId) {
    this.exerciseId = exerciseId;
    console.log(`🧤 Simulator exercise changed to: ${exerciseId}`);
  }

  _generatePacket(t) {
    const flex = this._simulateFlex(t);
    return {
      device_id: this.deviceId,
      session_id: this.sessionId,
      exercise_id: this.exerciseId,
      timestamp: new Date().toISOString(),
      source: 'simulator',
      raw_flex: flex,
      imu: this._simulateIMU(t),
      battery: Math.max(20, 95 - Math.floor(this.frame / 1000)),
      mode: 'active',
    };
  }

  _simulateFlex(t) {
    const period = 4.0;
    const phase = (t % period) / period;

    switch (this.exerciseId) {
      case 'grasp_release_v1': return this._graspRelease(phase);
      case 'pinch_v1': return this._pinch(phase);
      default: return this._openClose(phase);
    }
  }

  _openClose(phase) {
    const wave = Math.sin(phase * Math.PI * 2) * 0.5 + 0.5;
    return {
      thumb:  this._adc(wave, 1800, 3200),
      index:  this._adc(wave, 1900, 3300),
      middle: this._adc(wave, 1850, 3250),
      ring:   this._adc(wave, 1750, 3150),
      pinky:  this._adc(wave, 1700, 3100),
    };
  }

  _graspRelease(phase) {
    let wave;
    if (phase < 0.3) wave = phase / 0.3;
    else if (phase < 0.6) wave = 1.0;
    else wave = 1.0 - (phase - 0.6) / 0.4;
    wave = Math.max(0, Math.min(1, wave));
    return {
      thumb:  this._adc(wave, 1800, 3200),
      index:  this._adc(wave * 1.05, 1900, 3300),
      middle: this._adc(wave * 1.03, 1850, 3250),
      ring:   this._adc(wave * 0.97, 1750, 3150),
      pinky:  this._adc(wave * 0.90, 1700, 3100),
    };
  }

  _pinch(phase) {
    const wave = Math.sin(phase * Math.PI * 2) * 0.5 + 0.5;
    return {
      thumb:  this._adc(wave, 1800, 3200),
      index:  this._adc(wave * 0.95, 1900, 3300),
      middle: this._adc(0.1 + Math.random() * 0.05, 1850, 3250),
      ring:   this._adc(0.08 + Math.random() * 0.05, 1750, 3150),
      pinky:  this._adc(0.05 + Math.random() * 0.04, 1700, 3100),
    };
  }

  _adc(wave, min, max) {
    const clamped = Math.max(0, Math.min(1, wave));
    const raw = min + clamped * (max - min);
    const noise = (Math.random() - 0.5) * 40;
    return Math.round(raw + noise);
  }

  _simulateIMU(t) {
    return {
      pitch: Math.round((10 + Math.sin(t * 0.3) * 5 + (Math.random() - 0.5) * 2) * 10) / 10,
      roll:  Math.round((-4 + Math.cos(t * 0.2) * 3 + (Math.random() - 0.5) * 1.5) * 10) / 10,
      yaw:   Math.round((15 + Math.sin(t * 0.1) * 8 + (Math.random() - 0.5) * 2) * 10) / 10,
    };
  }

  getStatus() {
    return { running: this.running, exerciseId: this.exerciseId, frame: this.frame };
  }
}

const simulator = new EmbeddedSimulator(ingestion);

// ─── Wire the Pipeline ───────────────────────────────────

/**
 * Pipeline: Raw Packet → Calibrate → Exercise Engine → Broadcast + Persist
 */
ingestion.on('rawPacket', (rawPacket) => {
  // Step 4: Calibrate & normalize
  const processed = calibration.process(rawPacket);

  // Step 5: Feed exercise engine
  const augmented = exerciseEngine.process(processed);

  // Step 6: Broadcast to frontend
  broadcast.emitLiveState(augmented);

  // Step 9: Check assist control
  if (augmented.assist_required) {
    const cmd = assistControl.evaluate(augmented);
    if (cmd) {
      broadcast.emitAssistTriggered(cmd);
    }
  }

  frameCount++;

  // Log throughput every 5 seconds
  if (frameCount % (config.simulatorRate * 5) === 0) {
    const elapsed = (Date.now() - (sessionStartTime || Date.now())) / 1000;
    console.log(`⚡ Pipeline: ${frameCount} frames processed (${Math.round(frameCount / Math.max(1, elapsed))} fps)`);
  }
});

// Exercise engine events → persist to Firestore
exerciseEngine.on('repComplete', async (data) => {
  broadcast.emitExerciseUpdate({
    type: 'rep_complete',
    ...data,
    ...exerciseEngine.getState(),
  });

  if (activeSessionId) {
    await persistence.logEvent(activeSessionId, {
      type: 'rep_complete',
      data,
    });
  }
});

exerciseEngine.on('exerciseComplete', async (data) => {
  broadcast.emitExerciseUpdate({
    type: 'exercise_complete',
    ...data,
  });

  broadcast.emitSessionEvent({
    type: 'exercise_complete',
    ...data,
  });
});

exerciseEngine.on('assistNeeded', async (data) => {
  if (activeSessionId) {
    await persistence.logEvent(activeSessionId, {
      type: 'assist_triggered',
      data,
    });
  }
});

// ─── REST API ─────────────────────────────────────────────

/**
 * GET /api/status — System status overview
 */
app.get('/api/status', (req, res) => {
  res.json({
    server: 'running',
    mqtt: ingestion.getStatus(),
    simulator: simulator.getStatus(),
    exercise: exerciseEngine.getState(),
    broadcast: broadcast.getStatus(),
    assist: assistControl.getStats(),
    activeSessionId,
    uptime: process.uptime(),
  });
});

/**
 * GET /api/exercises — List all available exercises
 */
app.get('/api/exercises', (req, res) => {
  res.json(exerciseEngine.getExercises());
});

/**
 * POST /api/session/start — Start a new exercise session
 * Body: { exerciseId, patientId?, deviceId? }
 */
app.post('/api/session/start', async (req, res) => {
  const { exerciseId, patientId, deviceId } = req.body;

  if (!exerciseId) {
    return res.status(400).json({ error: 'exerciseId is required' });
  }

  // Start exercise engine
  const started = exerciseEngine.startExercise(exerciseId);
  if (!started) {
    return res.status(400).json({ error: `Unknown exercise: ${exerciseId}` });
  }

  // Update simulator to match exercise
  simulator.setExercise(exerciseId);

  // Create Firestore session
  activeSessionId = await persistence.createSession({
    exerciseId,
    patientId: patientId || 'patient_001',
    deviceId: deviceId || config.defaultDeviceId,
    source: 'simulator',
    totalReps: exerciseEngine.totalReps,
  });

  sessionStartTime = Date.now();
  frameCount = 0;
  assistControl.reset();

  broadcast.emitSessionEvent({
    type: 'session_started',
    sessionId: activeSessionId,
    exerciseId,
  });

  res.json({
    sessionId: activeSessionId,
    exercise: exerciseEngine.getState(),
  });
});

/**
 * POST /api/session/stop — Stop the current session
 */
app.post('/api/session/stop', async (req, res) => {
  const summary = exerciseEngine.stopExercise();

  if (summary && activeSessionId) {
    summary.assistCount = assistControl.getStats().assistCount;
    summary.duration = Date.now() - (sessionStartTime || Date.now());

    await persistence.endSession(activeSessionId, summary);

    broadcast.emitSessionEvent({
      type: 'session_ended',
      sessionId: activeSessionId,
      summary,
    });
  }

  const result = {
    sessionId: activeSessionId,
    summary,
  };

  activeSessionId = null;
  sessionStartTime = null;

  res.json(result);
});

/**
 * GET /api/sessions — Get session history
 */
app.get('/api/sessions', async (req, res) => {
  const patientId = req.query.patientId || 'patient_001';
  const limit = parseInt(req.query.limit, 10) || 20;
  const sessions = await persistence.getSessionHistory(patientId, limit);
  res.json(sessions);
});

/**
 * GET /api/exercise-state — Get current exercise engine state
 */
app.get('/api/exercise-state', (req, res) => {
  res.json(exerciseEngine.getState());
});

/**
 * POST /api/simulator/exercise — Change simulator exercise
 * Body: { exerciseId }
 */
app.post('/api/simulator/exercise', (req, res) => {
  const { exerciseId } = req.body;
  if (exerciseId) {
    simulator.setExercise(exerciseId);
  }
  res.json(simulator.getStatus());
});

// ─── Start Server ─────────────────────────────────────────

broadcast.attach(server);

// Start embedded simulator (always on for development)
simulator.start();

// Try MQTT connection too (for when real hardware is available)
try {
  ingestion.start();
} catch (err) {
  console.log('📡 MQTT not available — simulator-only mode');
}

server.listen(config.port, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║      🧤 REHAB GLOVE BACKEND — RUNNING       ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║  HTTP:      http://localhost:${config.port}${' '.repeat(18 - config.port.toString().length)}║`);
  console.log(`║  Socket.IO: ws://localhost:${config.port}${' '.repeat(20 - config.port.toString().length)}║`);
  console.log('║  Simulator: Embedded (20 Hz)                 ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log('║  Endpoints:                                  ║');
  console.log('║    GET  /api/status        System status     ║');
  console.log('║    GET  /api/exercises      Exercise list    ║');
  console.log('║    POST /api/session/start  Start session    ║');
  console.log('║    POST /api/session/stop   Stop session     ║');
  console.log('║    GET  /api/sessions       Session history  ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🧤 Backend shutting down...');
  simulator.stop();
  ingestion.stop();
  server.close();
  process.exit(0);
});
