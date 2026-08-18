/**
 * ExercisePanel — Exercise selector and session start/stop controls.
 */
import { useSession } from '../context/SessionContext';

const exerciseIcons = {
  'open_close_v1': { icon: '✊', bg: 'var(--color-teal-dim)' },
  'grasp_release_v1': { icon: '🤏', bg: 'var(--color-blue-dim)' },
  'pinch_v1': { icon: '👌', bg: 'var(--color-purple-dim)' },
};

export default function ExercisePanel() {
  const {
    exercises,
    selectedExercise,
    setSelectedExercise,
    sessionActive,
    startSession,
    stopSession,
  } = useSession();

  const handleStart = () => {
    if (selectedExercise) {
      startSession(selectedExercise.id);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Exercises</span>
        <span className="badge badge-blue">{exercises.length} available</span>
      </div>

      <div className="exercise-list">
        {exercises.map((ex) => {
          const { icon, bg } = exerciseIcons[ex.id] || { icon: '🏋️', bg: 'var(--color-bg-glass)' };
          return (
            <div
              key={ex.id}
              className={`exercise-item ${selectedExercise?.id === ex.id ? 'active' : ''}`}
              onClick={() => !sessionActive && setSelectedExercise(ex)}
              style={{ opacity: sessionActive && selectedExercise?.id !== ex.id ? 0.4 : 1 }}
            >
              <div className="exercise-icon" style={{ background: bg }}>
                {icon}
              </div>
              <div className="exercise-info">
                <div className="exercise-name">{ex.name}</div>
                <div className="exercise-desc">{ex.type} · {ex.recommendedReps} reps</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Session controls */}
      <div style={{ marginTop: 'var(--space-5)', display: 'flex', gap: 'var(--space-3)' }}>
        {!sessionActive ? (
          <button
            className="btn btn-primary btn-lg"
            onClick={handleStart}
            disabled={!selectedExercise}
            style={{ flex: 1 }}
          >
            ▶ Start Session
          </button>
        ) : (
          <button
            className="btn btn-danger btn-lg"
            onClick={stopSession}
            style={{ flex: 1 }}
          >
            ■ Stop Session
          </button>
        )}
      </div>

      {selectedExercise && (
        <div style={{
          marginTop: 'var(--space-4)',
          padding: 'var(--space-3)',
          background: 'var(--color-bg-glass)',
          borderRadius: 'var(--radius-md)',
          fontSize: 'var(--font-size-xs)',
          color: 'var(--color-text-muted)',
          lineHeight: 1.6,
        }}>
          {selectedExercise.description}
        </div>
      )}
    </div>
  );
}
