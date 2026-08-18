/**
 * Module 4 — Exercise Engine
 * 
 * Rules-based state machine for tracking exercise progress.
 * Handles the 3 launch exercises: open-close, grasp-release, thumb-index pinch.
 * Tracks state, repetitions, scoring, hold conditions, and assist need.
 */
const { EventEmitter } = require('events');
const exercises = require('../data/exercises.json');

class ExerciseEngine extends EventEmitter {
  constructor() {
    super();

    // Exercise library keyed by ID
    this.exerciseLibrary = {};
    exercises.forEach((ex) => {
      this.exerciseLibrary[ex.id] = ex;
    });

    // Active session state
    this.activeExercise = null;
    this.state = 'idle';
    this.repCount = 0;
    this.totalReps = 0;
    this.score = 0;
    this.scoreAccumulator = 0;
    this.holdStartTime = null;
    this.assistCheckTime = null;
    this.assistRequired = false;
    this.sessionActive = false;
    this.lastProcessedState = null;
  }

  /**
   * Get available exercises.
   */
  getExercises() {
    return exercises;
  }

  /**
   * Start a new exercise session.
   */
  startExercise(exerciseId) {
    const ex = this.exerciseLibrary[exerciseId];
    if (!ex) {
      console.error(`❌ Unknown exercise: ${exerciseId}`);
      return false;
    }

    this.activeExercise = ex;
    this.state = 'idle';
    this.repCount = 0;
    this.totalReps = ex.recommendedReps;
    this.score = 0;
    this.scoreAccumulator = 0;
    this.holdStartTime = null;
    this.assistCheckTime = Date.now();
    this.assistRequired = false;
    this.sessionActive = true;

    console.log(`🏋️ Exercise started: ${ex.name} (${ex.recommendedReps} reps)`);
    this.emit('exerciseStarted', { exerciseId, name: ex.name, totalReps: this.totalReps });
    return true;
  }

  /**
   * Stop the current exercise session.
   */
  stopExercise() {
    if (!this.sessionActive) return null;

    const summary = {
      exerciseId: this.activeExercise?.id,
      exerciseName: this.activeExercise?.name,
      repsCompleted: this.repCount,
      totalReps: this.totalReps,
      finalScore: this.score,
      completionRate: this.totalReps > 0 ? this.repCount / this.totalReps : 0,
    };

    this.sessionActive = false;
    this.state = 'idle';
    this.activeExercise = null;

    console.log(`🏋️ Exercise stopped. Reps: ${summary.repsCompleted}/${summary.totalReps}, Score: ${summary.finalScore}`);
    this.emit('exerciseStopped', summary);
    return summary;
  }

  /**
   * Process a calibrated/normalized state and advance the exercise state machine.
   * This is called every frame (~20 Hz).
   * 
   * Returns the augmented state with exercise info.
   */
  process(processedPacket) {
    if (!this.sessionActive || !this.activeExercise) {
      // No active exercise — pass through with defaults
      return {
        ...processedPacket,
        exercise_state: 'idle',
        rep_count: 0,
        assist_required: false,
        score_live: 0,
      };
    }

    const ex = this.activeExercise;
    const flex = processedPacket.norm_flex;
    const now = Date.now();

    // Check finger positions against targets
    const isOpen = this._checkPosition(flex, ex.targets.open, ex.activeFingers, 'open');
    const isClosed = this._checkPosition(flex, ex.targets.close, ex.activeFingers, 'close');

    // Calculate live score (proximity to current target)
    const liveScore = this._calculateScore(flex, ex);

    // State machine transitions
    this._advanceState(isOpen, isClosed, now, ex);

    // Check assist condition
    this._checkAssist(now, ex, liveScore);

    // Build augmented state
    const augmented = {
      ...processedPacket,
      exercise_id: ex.id,
      exercise_state: this.state,
      rep_count: this.repCount,
      total_reps: this.totalReps,
      assist_required: this.assistRequired,
      score_live: Math.round(liveScore * 100) / 100,
    };

    this.lastProcessedState = augmented;
    return augmented;
  }

  /**
   * Check if all active fingers meet a position threshold.
   */
  _checkPosition(flex, targets, activeFingers, direction) {
    for (const finger of activeFingers) {
      const target = targets[finger];
      if (!target) continue;

      if (direction === 'open') {
        if (flex[finger] > (target.max || 0.20)) return false;
      } else if (direction === 'close') {
        if (flex[finger] < (target.min || 0.75)) return false;
      }
    }
    return true;
  }

  /**
   * Calculate live score as average proximity to current target.
   */
  _calculateScore(flex, ex) {
    const targetState = this.state.includes('open') || this.state.includes('releas') ? 'open' : 'close';
    const targets = ex.targets[targetState] || ex.targets.close;

    let totalProximity = 0;
    let count = 0;

    for (const finger of ex.activeFingers) {
      const target = targets[finger];
      if (!target) continue;

      const targetValue = targetState === 'open' ? (target.max || 0.20) : (target.min || 0.75);
      const proximity = 1 - Math.abs(flex[finger] - targetValue);
      totalProximity += Math.max(0, proximity);
      count++;
    }

    return count > 0 ? totalProximity / count : 0;
  }

  /**
   * Advance the exercise state machine.
   */
  _advanceState(isOpen, isClosed, now, ex) {
    const prevState = this.state;

    switch (this.state) {
      case 'idle':
        // Wait for first open position to begin
        if (isOpen) {
          this.state = this._getStateName(ex, 'opening');
          this.holdStartTime = now;
        }
        break;

      case 'opening':
      case 'releasing':
      case 'release_hold':
        if (isOpen) {
          if (!this.holdStartTime) this.holdStartTime = now;
          if (now - this.holdStartTime >= ex.holdDurationMs) {
            this.state = this._getStateName(ex, 'open_hold');
            this.holdStartTime = null;
            this.assistCheckTime = now;
          }
        } else if (isClosed) {
          this.state = this._getStateName(ex, 'closing');
          this.holdStartTime = now;
        } else {
          this.holdStartTime = null;
        }
        break;

      case 'open_hold':
        // Waiting for close movement
        if (isClosed) {
          this.state = this._getStateName(ex, 'closing');
          this.holdStartTime = now;
          this.assistCheckTime = now;
        }
        break;

      case 'closing':
      case 'grasping':
      case 'pinching':
      case 'pinch_hold':
      case 'grasp_hold':
        if (isClosed) {
          if (!this.holdStartTime) this.holdStartTime = now;
          if (now - this.holdStartTime >= ex.holdDurationMs) {
            this.state = this._getStateName(ex, 'close_hold');
            this.holdStartTime = null;
            this._completeRep(ex);
          }
        } else if (isOpen) {
          this.state = this._getStateName(ex, 'opening');
          this.holdStartTime = now;
        } else {
          this.holdStartTime = null;
        }
        break;

      case 'close_hold':
      case 'rep_complete':
        // Rep completed, waiting for next open
        if (isOpen) {
          this.state = this._getStateName(ex, 'opening');
          this.holdStartTime = now;
          this.assistCheckTime = now;
          this.assistRequired = false;
        }
        break;
    }

    // Emit state change
    if (prevState !== this.state) {
      this.emit('stateChange', { from: prevState, to: this.state, repCount: this.repCount });
    }
  }

  /**
   * Map generic state names to exercise-specific names.
   */
  _getStateName(ex, genericState) {
    const stateMap = {
      open_close_v1: {
        opening: 'opening', open_hold: 'open_hold',
        closing: 'closing', close_hold: 'close_hold',
      },
      grasp_release_v1: {
        opening: 'releasing', open_hold: 'release_hold',
        closing: 'grasping', close_hold: 'grasp_hold',
      },
      pinch_v1: {
        opening: 'releasing', open_hold: 'release_hold',
        closing: 'pinching', close_hold: 'pinch_hold',
      },
    };

    const map = stateMap[ex.id] || stateMap.open_close_v1;
    return map[genericState] || genericState;
  }

  /**
   * Complete one repetition.
   */
  _completeRep(ex) {
    this.repCount++;
    const repScore = this.score;
    this.scoreAccumulator += repScore;
    this.score = Math.round((this.scoreAccumulator / this.repCount + repScore) / 2 * 100) / 100;

    console.log(`  ✓ Rep ${this.repCount}/${this.totalReps} complete (score: ${this.score})`);

    this.emit('repComplete', {
      repNumber: this.repCount,
      totalReps: this.totalReps,
      score: this.score,
      exerciseId: ex.id,
    });

    // Auto-stop if all reps complete
    if (this.repCount >= this.totalReps) {
      this.state = 'rep_complete';
      this.emit('exerciseComplete', {
        exerciseId: ex.id,
        repsCompleted: this.repCount,
        finalScore: this.score,
      });
    }
  }

  /**
   * Check if assist is needed based on time and performance.
   */
  _checkAssist(now, ex, liveScore) {
    if (this.assistRequired) return; // Already flagged

    const timeSinceProgress = now - (this.assistCheckTime || now);

    if (timeSinceProgress > ex.assistWindowMs && liveScore < ex.failThreshold) {
      this.assistRequired = true;
      console.log(`  ⚠️ Assist required for ${ex.name}`);
      this.emit('assistNeeded', {
        exerciseId: ex.id,
        state: this.state,
        liveScore,
      });
    }
  }

  /**
   * Get current exercise state snapshot.
   */
  getState() {
    return {
      sessionActive: this.sessionActive,
      exercise: this.activeExercise ? {
        id: this.activeExercise.id,
        name: this.activeExercise.name,
        type: this.activeExercise.type,
      } : null,
      state: this.state,
      repCount: this.repCount,
      totalReps: this.totalReps,
      score: this.score,
      assistRequired: this.assistRequired,
    };
  }
}

module.exports = ExerciseEngine;
