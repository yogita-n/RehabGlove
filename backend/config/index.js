/**
 * Centralized configuration loader.
 * Reads from .env and provides sensible defaults.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

module.exports = {
  // Server
  port: parseInt(process.env.PORT, 10) || 3001,

  // MQTT
  mqtt: {
    brokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://test.mosquitto.org:1883',
    clientId: process.env.MQTT_CLIENT_ID || `rehab_backend_${Date.now()}`,
    topics: {
      rawTelemetry:       'glove/+/telemetry/raw',
      simRawTelemetry:    'sim/+/telemetry/raw',
      processedTelemetry: 'glove/{deviceId}/telemetry/processed',
      assistControl:      'glove/{deviceId}/control/assist',
      modeControl:        'glove/{deviceId}/control/mode',
      deviceStatus:       'glove/{deviceId}/status',
    },
  },

  // Firebase
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || 'your-firebase-project-id',
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './config/serviceAccountKey.json',
  },

  // Device defaults
  defaultDeviceId: process.env.DEFAULT_DEVICE_ID || 'glove_01',
  simulatorRate: parseInt(process.env.SIMULATOR_PUBLISH_RATE_HZ, 10) || 20,

  // Calibration defaults — raw ADC range per finger (typical flex sensor)
  calibration: {
    thumb:  { min: 1800, max: 3200 },
    index:  { min: 1900, max: 3300 },
    middle: { min: 1850, max: 3250 },
    ring:   { min: 1750, max: 3150 },
    pinky:  { min: 1700, max: 3100 },
  },

  // IMU smoothing factor (0 = no smoothing, 1 = full lag)
  imuSmoothingAlpha: 0.3,
};
