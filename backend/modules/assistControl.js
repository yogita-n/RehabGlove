/**
 * Module 9 — Assist-Control
 * 
 * Evaluates assist conditions from the exercise engine and generates
 * safe servo command packets to send back to the ESP32.
 */

class AssistControl {
  constructor(ingestion) {
    this.ingestion = ingestion; // For publishing MQTT commands

    // Safety limits
    this.limits = {
      maxAngle: 30,        // Max servo angle (degrees)
      maxSpeed: 0.5,       // Max speed (0–1 scale)
      maxDurationMs: 2000, // Max assist duration
      cooldownMs: 3000,    // Min time between assist commands
    };

    this.lastAssistTime = 0;
    this.assistCount = 0;
  }

  /**
   * Evaluate whether to send an assist command.
   * Called when the exercise engine signals assist is needed.
   */
  evaluate(exerciseState) {
    if (!exerciseState.assist_required) return null;

    const now = Date.now();

    // Cooldown check
    if (now - this.lastAssistTime < this.limits.cooldownMs) {
      return null;
    }

    // Generate safe servo targets based on exercise state
    const command = this._generateCommand(exerciseState);

    if (command) {
      this.lastAssistTime = now;
      this.assistCount++;

      // Publish to MQTT
      const topic = `glove/${exerciseState.device_id}/control/assist`;
      this.ingestion.publish(topic, command);

      console.log(`🦾 Assist command sent (#${this.assistCount}):`, command.command);
    }

    return command;
  }

  /**
   * Generate a servo command packet following Section 7.4 contract.
   */
  _generateCommand(state) {
    const normFlex = state.norm_flex || {};

    // Calculate assist targets — help fingers move toward the exercise target
    const servoTargets = {};
    const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];
    const isClosingPhase = state.exercise_state?.includes('clos') ||
                           state.exercise_state?.includes('grasp') ||
                           state.exercise_state?.includes('pinch');

    for (const finger of fingers) {
      const current = normFlex[finger] || 0;
      const target = isClosingPhase ? 0.75 : 0.15;
      const deficit = target - current;

      // Convert deficit to servo angle (0–maxAngle), safety-clamped
      let angle = Math.abs(deficit) * this.limits.maxAngle;
      angle = Math.min(angle, this.limits.maxAngle);
      angle = Math.round(angle);

      servoTargets[finger] = isClosingPhase ? angle : -angle;
    }

    return {
      device_id: state.device_id,
      session_id: state.session_id,
      exercise_id: state.exercise_id,
      timestamp: new Date().toISOString(),
      command: 'assist',
      servo_targets: servoTargets,
      speed: Math.min(0.35, this.limits.maxSpeed),
      duration_ms: Math.min(1200, this.limits.maxDurationMs),
      safety_stop: true,
    };
  }

  /**
   * Get assist stats for display.
   */
  getStats() {
    return {
      assistCount: this.assistCount,
      lastAssistTime: this.lastAssistTime,
      cooldownMs: this.limits.cooldownMs,
    };
  }

  /**
   * Reset assist state (e.g., between sessions).
   */
  reset() {
    this.assistCount = 0;
    this.lastAssistTime = 0;
  }
}

module.exports = AssistControl;
