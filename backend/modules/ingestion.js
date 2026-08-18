/**
 * Module 2 — Ingestion
 * 
 * Subscribes to MQTT topics for both real glove and simulator.
 * Validates incoming packets and emits them to the processing pipeline.
 */
const mqtt = require('mqtt');
const { EventEmitter } = require('events');
const config = require('../config');

class Ingestion extends EventEmitter {
  constructor() {
    super();
    this.client = null;
    this.isConnected = false;
    this.packetCount = 0;
    this.lastPacketTime = null;
  }

  /**
   * Connect to MQTT broker and subscribe to telemetry topics.
   */
  start() {
    console.log(`📡 Connecting to MQTT broker: ${config.mqtt.brokerUrl}`);

    this.client = mqtt.connect(config.mqtt.brokerUrl, {
      clientId: config.mqtt.clientId,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 30000, // retry every 30s quietly
    });

    this.client.on('connect', () => {
      this.isConnected = true;
      console.log('📡 MQTT connected');

      // Subscribe to both real device and simulator topics
      const topics = [
        config.mqtt.topics.rawTelemetry,
        config.mqtt.topics.simRawTelemetry,
      ];

      topics.forEach((topic) => {
        this.client.subscribe(topic, { qos: 0 }, (err) => {
          if (err) {
            console.error(`  ✗ Failed to subscribe to ${topic}:`, err.message);
          } else {
            console.log(`  ✓ Subscribed to ${topic}`);
          }
        });
      });
    });

    this.client.on('message', (topic, message) => {
      try {
        const packet = JSON.parse(message.toString());

        // Determine source from topic
        if (topic.startsWith('sim/')) {
          packet.source = 'simulator';
        } else {
          packet.source = packet.source || 'device';
        }

        // Validate packet
        if (this._validatePacket(packet)) {
          this.packetCount++;
          this.lastPacketTime = Date.now();
          this.emit('rawPacket', packet);
        }
      } catch (err) {
        // Silently skip malformed messages (common on public brokers)
      }
    });

    this.client.on('error', (err) => {
      console.error('📡 MQTT error:', err.message);
    });

    this.client.on('reconnect', () => {
      console.log('📡 MQTT reconnecting...');
    });

    this.client.on('close', () => {
      this.isConnected = false;
    });
  }

  /**
   * Publish a message to an MQTT topic.
   */
  publish(topic, payload) {
    if (this.client && this.isConnected) {
      this.client.publish(topic, JSON.stringify(payload), { qos: 0 });
    }
  }

  /**
   * Validate incoming packet has required fields.
   */
  _validatePacket(packet) {
    if (!packet.device_id || !packet.timestamp) return false;
    if (!packet.raw_flex) return false;

    const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];
    for (const finger of fingers) {
      if (typeof packet.raw_flex[finger] !== 'number') return false;
    }

    // IMU is optional but should be an object if present
    if (packet.imu && typeof packet.imu !== 'object') return false;

    return true;
  }

  /**
   * Get connection status for device status display.
   */
  getStatus() {
    return {
      connected: this.isConnected,
      packetCount: this.packetCount,
      lastPacketTime: this.lastPacketTime,
      broker: config.mqtt.brokerUrl,
    };
  }

  /**
   * Disconnect from MQTT broker.
   */
  stop() {
    if (this.client) {
      this.client.end();
      this.isConnected = false;
      console.log('📡 MQTT disconnected');
    }
  }
}

module.exports = Ingestion;
