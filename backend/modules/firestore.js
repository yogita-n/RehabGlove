/**
 * Module 6 — Firestore Persistence
 * 
 * Handles all database operations following the schema in Section 9.
 * Stores sparse milestones and summaries — never raw telemetry frames.
 */
const { db, isFirestoreReady } = require('../config/firebase');

class FirestorePersistence {
  constructor() {
    this.ready = isFirestoreReady;
  }

  // ─── Sessions ───────────────────────────────────────────

  /**
   * Create a new therapy session document.
   */
  async createSession(sessionData) {
    try {
      const doc = {
        patientId: sessionData.patientId || 'patient_001',
        exerciseId: sessionData.exerciseId,
        deviceId: sessionData.deviceId,
        source: sessionData.source || 'simulator',
        mode: sessionData.mode || 'active',
        startTime: new Date().toISOString(),
        endTime: null,
        aggregateScore: 0,
        assistCount: 0,
        completionCount: 0,
        totalReps: sessionData.totalReps || 10,
        status: 'active',
      };

      const ref = await db.collection('sessions').add(doc);
      console.log(`💾 Session created: ${ref.id}`);
      return ref.id;
    } catch (err) {
      console.error('💾 Failed to create session:', err.message);
      return `local_${Date.now()}`;
    }
  }

  /**
   * End a session and write the summary.
   */
  async endSession(sessionId, summary) {
    try {
      await db.collection('sessions').doc(sessionId).update({
        endTime: new Date().toISOString(),
        aggregateScore: summary.finalScore || 0,
        assistCount: summary.assistCount || 0,
        completionCount: summary.repsCompleted || 0,
        status: 'completed',
      });

      // Write summary sub-document
      await db.collection('sessions').doc(sessionId)
        .collection('summary').doc('overview').set({
          exerciseId: summary.exerciseId,
          exerciseName: summary.exerciseName,
          repsCompleted: summary.repsCompleted,
          totalReps: summary.totalReps,
          finalScore: summary.finalScore,
          completionRate: summary.completionRate,
          assistCount: summary.assistCount || 0,
          duration: summary.duration || null,
          timestamp: new Date().toISOString(),
        });

      console.log(`💾 Session ended: ${sessionId}`);
    } catch (err) {
      console.error('💾 Failed to end session:', err.message);
    }
  }

  /**
   * Log a sparse session event (rep completed, assist triggered, etc.).
   */
  async logEvent(sessionId, event) {
    try {
      await db.collection('sessions').doc(sessionId)
        .collection('events').add({
          type: event.type, // 'rep_complete', 'assist_triggered', 'threshold_crossed', 'session_paused'
          data: event.data || {},
          timestamp: new Date().toISOString(),
        });
    } catch (err) {
      console.error('💾 Failed to log event:', err.message);
    }
  }

  // ─── Exercises ──────────────────────────────────────────

  /**
   * Get all exercise definitions.
   */
  async getExercises() {
    // Exercise definitions live in exercises.json; this just wraps them
    // In production, these could be Firestore documents
    return require('../data/exercises.json');
  }

  // ─── Sessions History ───────────────────────────────────

  /**
   * Get recent sessions for a patient.
   */
  async getSessionHistory(patientId = 'patient_001', limit = 20) {
    try {
      const snapshot = await db.collection('sessions')
        .where('patientId', '==', patientId)
        .orderBy('startTime', 'desc')
        .limit(limit)
        .get();

      if (snapshot.empty) return [];

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (err) {
      console.error('💾 Failed to get session history:', err.message);
      return [];
    }
  }

  // ─── Patients ───────────────────────────────────────────

  /**
   * Create or update a patient profile.
   */
  async upsertPatient(patientId, data) {
    try {
      await db.collection('patients').doc(patientId).set(data, { merge: true });
      console.log(`💾 Patient upserted: ${patientId}`);
    } catch (err) {
      console.error('💾 Failed to upsert patient:', err.message);
    }
  }

  // ─── Devices ────────────────────────────────────────────

  /**
   * Register or update a device.
   */
  async upsertDevice(deviceId, data) {
    try {
      await db.collection('devices').doc(deviceId).set({
        ...data,
        lastSeen: new Date().toISOString(),
      }, { merge: true });
    } catch (err) {
      console.error('💾 Failed to upsert device:', err.message);
    }
  }
}

module.exports = FirestorePersistence;
