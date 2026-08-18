/**
 * Module 1 — Device Simulator
 * 
 * Standalone mock glove that publishes realistic sensor packets to MQTT.
 * Mimics realistic flex/IMU behavior for each exercise type.
 * 
 * Usage:
 *   node simulator/gloveSimulator.js                    # default open-close
 *   node simulator/gloveSimulator.js grasp_release_v1   # grasp exercise
 *   node simulator/gloveSimulator.js pinch_v1           # pinch exercise
 */
const mqtt = require('mqtt');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const DEVICE_ID = process.env.DEFAULT_DEVICE_ID || 'glove_01';
const PUBLISH_RATE = parseInt(process.env.SIMULATOR_PUBLISH_RATE_HZ, 10) || 20;
const TOPIC = `sim/${DEVICE_ID}/telemetry/raw`;

// Which exercise to simulate (from CLI arg or default)
const exerciseId = process.argv[2] || 'open_close_v1';

// ─── Simulation State ─────────────────────────────────────

let frame = 0;
let sessionId = `sess_sim_${Date.now()}`;

// ─── Flex Simulation Curves ───────────────────────────────

/**
 * Generate realistic flex sensor values for a given exercise and time.
 * Returns raw ADC values (1700–3300 range) that the backend will normalize.
 */
function simulateFlex(exerciseId, t) {
  // Cycle period in seconds for one full rep
  const period = 4.0;
  const phase = (t % period) / period; // 0–1 within one rep cycle

  switch (exerciseId) {
    case 'open_close_v1':
      return simulateOpenClose(phase);

    case 'grasp_release_v1':
      return simulateGraspRelease(phase);

    case 'pinch_v1':
      return simulatePinch(phase);

    default:
      return simulateOpenClose(phase);
  }
}

/**
 * Open–Close: All fingers move together in a smooth sine wave.
 */
function simulateOpenClose(phase) {
  // 0–0.5: closing (low ADC → high ADC), 0.5–1.0: opening (high → low)
  const wave = Math.sin(phase * Math.PI * 2) * 0.5 + 0.5;

  return {
    thumb:  adcValue(wave, 1800, 3200),
    index:  adcValue(wave, 1900, 3300),
    middle: adcValue(wave, 1850, 3250),
    ring:   adcValue(wave, 1750, 3150),
    pinky:  adcValue(wave, 1700, 3100),
  };
}

/**
 * Grasp–Release: Quick grasp, hold, slow release.
 */
function simulateGraspRelease(phase) {
  let wave;
  if (phase < 0.3) {
    // Quick grasp (0 → 1)
    wave = phase / 0.3;
  } else if (phase < 0.6) {
    // Hold at max
    wave = 1.0;
  } else {
    // Slow release (1 → 0)
    wave = 1.0 - (phase - 0.6) / 0.4;
  }

  wave = Math.max(0, Math.min(1, wave));

  return {
    thumb:  adcValue(wave, 1800, 3200),
    index:  adcValue(wave * 1.05, 1900, 3300), // Index slightly more
    middle: adcValue(wave * 1.03, 1850, 3250),
    ring:   adcValue(wave * 0.97, 1750, 3150),
    pinky:  adcValue(wave * 0.90, 1700, 3100), // Pinky slightly less
  };
}

/**
 * Thumb–Index Pinch: Only thumb and index move significantly.
 */
function simulatePinch(phase) {
  const wave = Math.sin(phase * Math.PI * 2) * 0.5 + 0.5;

  return {
    thumb:  adcValue(wave, 1800, 3200),
    index:  adcValue(wave * 0.95, 1900, 3300),
    middle: adcValue(0.1 + Math.random() * 0.05, 1850, 3250), // Mostly still
    ring:   adcValue(0.08 + Math.random() * 0.05, 1750, 3150),
    pinky:  adcValue(0.05 + Math.random() * 0.04, 1700, 3100),
  };
}

/**
 * Convert a 0–1 wave value to a raw ADC value with realistic noise.
 */
function adcValue(wave, min, max) {
  const clamped = Math.max(0, Math.min(1, wave));
  const raw = min + clamped * (max - min);
  const noise = (Math.random() - 0.5) * 40; // ±20 ADC noise
  return Math.round(raw + noise);
}

/**
 * Simulate IMU readings with gentle drift.
 */
function simulateIMU(t) {
  return {
    pitch: Math.round((10 + Math.sin(t * 0.3) * 5 + (Math.random() - 0.5) * 2) * 10) / 10,
    roll:  Math.round((-4 + Math.cos(t * 0.2) * 3 + (Math.random() - 0.5) * 1.5) * 10) / 10,
    yaw:   Math.round((15 + Math.sin(t * 0.1) * 8 + (Math.random() - 0.5) * 2) * 10) / 10,
  };
}

// ─── MQTT Connection & Publishing ─────────────────────────

console.log('');
console.log('╔══════════════════════════════════════════════╗');
console.log('║        🧤 GLOVE SIMULATOR — RUNNING         ║');
console.log('╠══════════════════════════════════════════════╣');
console.log(`║  Exercise:  ${exerciseId.padEnd(32)}║`);
console.log(`║  Device:    ${DEVICE_ID.padEnd(32)}║`);
console.log(`║  Topic:     ${TOPIC.padEnd(32)}║`);
console.log(`║  Rate:      ${(PUBLISH_RATE + ' Hz').padEnd(32)}║`);
console.log(`║  Broker:    ${BROKER_URL.slice(0, 32).padEnd(32)}║`);
console.log('╚══════════════════════════════════════════════╝');
console.log('');

const client = mqtt.connect(BROKER_URL, {
  clientId: `rehab_sim_${Date.now()}`,
  clean: true,
  connectTimeout: 10000,
  reconnectPeriod: 5000,
});

let publishInterval = null;

client.on('connect', () => {
  console.log('📡 Simulator connected to MQTT broker');
  console.log(`   Publishing to: ${TOPIC}`);
  console.log(`   Rate: ${PUBLISH_RATE} Hz (every ${Math.round(1000 / PUBLISH_RATE)}ms)`);
  console.log('');

  publishInterval = setInterval(() => {
    const t = frame / PUBLISH_RATE; // Time in seconds

    const packet = {
      device_id: DEVICE_ID,
      session_id: sessionId,
      exercise_id: exerciseId,
      timestamp: new Date().toISOString(),
      source: 'simulator',
      raw_flex: simulateFlex(exerciseId, t),
      imu: simulateIMU(t),
      battery: Math.max(20, 95 - Math.floor(frame / 1000)), // Slow drain
      mode: 'active',
    };

    client.publish(TOPIC, JSON.stringify(packet), { qos: 0 });

    // Log every 2 seconds
    if (frame % (PUBLISH_RATE * 2) === 0) {
      const flex = packet.raw_flex;
      console.log(
        `  [${t.toFixed(1)}s] thumb:${flex.thumb} idx:${flex.index} mid:${flex.middle} ring:${flex.ring} pnk:${flex.pinky} | bat:${packet.battery}%`
      );
    }

    frame++;
  }, 1000 / PUBLISH_RATE);
});

client.on('error', (err) => {
  console.error('📡 Simulator MQTT error:', err.message);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🧤 Simulator shutting down...');
  if (publishInterval) clearInterval(publishInterval);
  client.end();
  process.exit(0);
});

process.on('SIGTERM', () => {
  if (publishInterval) clearInterval(publishInterval);
  client.end();
  process.exit(0);
});
