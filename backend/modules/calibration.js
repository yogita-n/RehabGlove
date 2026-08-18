/**
 * Module 3 — Calibration & Normalization
 * 
 * Converts raw ADC flex values (0–4095) into normalized 0.0–1.0 finger-bend %.
 * Smooths IMU values with exponential moving average.
 */
const config = require('../config');

class Calibration {
  constructor() {
    // Per-finger calibration profiles (ADC min/max)
    this.profiles = { ...config.calibration };

    // IMU smoothing state
    this.smoothedIMU = { pitch: 0, roll: 0, yaw: 0 };
    this.imuInitialized = false;
    this.alpha = config.imuSmoothingAlpha;
  }

  /**
   * Process a raw telemetry packet into a normalized/processed state packet.
   * Input: raw packet from ingestion (Section 7.2 format)
   * Output: processed packet (Section 7.3 format)
   */
  process(rawPacket) {
    const normFlex = this._normalizeFlexValues(rawPacket.raw_flex);
    const handPose = this._smoothIMU(rawPacket.imu || { pitch: 0, roll: 0, yaw: 0 });

    return {
      device_id: rawPacket.device_id,
      session_id: rawPacket.session_id || null,
      exercise_id: rawPacket.exercise_id || null,
      timestamp: rawPacket.timestamp,
      source: 'backend',
      norm_flex: normFlex,
      hand_pose: handPose,
      battery: rawPacket.battery || null,
      mode: rawPacket.mode || 'active',
      _raw: rawPacket.raw_flex, // keep raw for debugging
    };
  }

  /**
   * Normalize raw ADC values into 0.0–1.0 range per finger.
   * 0.0 = fully extended (open), 1.0 = fully flexed (closed)
   */
  _normalizeFlexValues(rawFlex) {
    const norm = {};
    const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];

    for (const finger of fingers) {
      const raw = rawFlex[finger] || 0;
      const { min, max } = this.profiles[finger];

      // Clamp and normalize
      let value = (raw - min) / (max - min);
      value = Math.max(0, Math.min(1, value));

      // Round to 2 decimal places
      norm[finger] = Math.round(value * 100) / 100;
    }

    return norm;
  }

  /**
   * Smooth IMU readings with exponential moving average.
   * Reduces jitter while keeping response snappy.
   */
  _smoothIMU(imu) {
    if (!this.imuInitialized) {
      this.smoothedIMU = { ...imu };
      this.imuInitialized = true;
      return { ...imu };
    }

    const a = this.alpha;
    this.smoothedIMU.pitch = a * this.smoothedIMU.pitch + (1 - a) * imu.pitch;
    this.smoothedIMU.roll = a * this.smoothedIMU.roll + (1 - a) * imu.roll;
    this.smoothedIMU.yaw = a * this.smoothedIMU.yaw + (1 - a) * imu.yaw;

    return {
      pitch: Math.round(this.smoothedIMU.pitch * 10) / 10,
      roll: Math.round(this.smoothedIMU.roll * 10) / 10,
      yaw: Math.round(this.smoothedIMU.yaw * 10) / 10,
    };
  }

  /**
   * Update calibration profile for a specific finger.
   * Used when switching from simulator to real hardware.
   */
  updateProfile(finger, min, max) {
    if (this.profiles[finger]) {
      this.profiles[finger] = { min, max };
      console.log(`📐 Calibration updated: ${finger} → [${min}, ${max}]`);
    }
  }

  /**
   * Auto-calibrate from a batch of raw readings.
   * Useful for initial setup with real hardware.
   */
  autoCalibrate(readings) {
    const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];

    for (const finger of fingers) {
      const values = readings.map((r) => r.raw_flex[finger]).filter(Boolean);
      if (values.length > 10) {
        const min = Math.min(...values);
        const max = Math.max(...values);
        if (max - min > 100) {
          this.profiles[finger] = { min, max };
        }
      }
    }

    console.log('📐 Auto-calibration complete:', this.profiles);
  }
}

module.exports = Calibration;
