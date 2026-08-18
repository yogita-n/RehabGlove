/**
 * LiveStats — Real-time stats cards showing finger bend, rep count, score, and assist status.
 */
import { useMemo } from 'react';

export default function LiveStats({ liveState, exerciseUpdate }) {
  const flex = liveState?.norm_flex || {};
  const repCount = liveState?.rep_count || exerciseUpdate?.repCount || 0;
  const totalReps = liveState?.total_reps || exerciseUpdate?.totalReps || 0;
  const score = liveState?.score_live || exerciseUpdate?.score || 0;
  const assistRequired = liveState?.assist_required || false;
  const exerciseState = liveState?.exercise_state || 'idle';
  const battery = liveState?.battery || null;

  const stateColor = useMemo(() => {
    if (exerciseState === 'idle') return 'var(--color-text-muted)';
    if (exerciseState.includes('hold')) return 'var(--color-amber)';
    if (exerciseState === 'rep_complete') return 'var(--color-emerald)';
    return 'var(--color-teal)';
  }, [exerciseState]);

  const scoreColor = score > 0.7 ? 'var(--color-emerald)' : score > 0.4 ? 'var(--color-amber)' : 'var(--color-rose)';

  return (
    <div className="live-stats-panel">
      {/* Top stats row */}
      <div className="stats-grid">
        <div className="card animate-in animate-in-delay-1">
          <div className="card-header">
            <span className="card-title">Repetitions</span>
            <span className="badge badge-teal">{exerciseState}</span>
          </div>
          <div className="card-value">
            {repCount}<span style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text-muted)' }}>/{totalReps}</span>
          </div>
          <div className="progress-bar" style={{ marginTop: 'var(--space-3)' }}>
            <div
              className="progress-fill"
              style={{ width: `${totalReps > 0 ? (repCount / totalReps) * 100 : 0}%` }}
            />
          </div>
        </div>

        <div className="card animate-in animate-in-delay-2">
          <div className="card-header">
            <span className="card-title">Live Score</span>
          </div>
          <div className="card-value" style={{ color: scoreColor }}>
            {Math.round(score * 100)}%
          </div>
        </div>

        <div className="card animate-in animate-in-delay-3">
          <div className="card-header">
            <span className="card-title">Assist</span>
          </div>
          <div className="card-value" style={{ fontSize: 'var(--font-size-xl)' }}>
            {assistRequired ? (
              <span className="badge badge-amber" style={{ fontSize: 'var(--font-size-sm)' }}>⚡ ACTIVE</span>
            ) : (
              <span className="badge badge-emerald" style={{ fontSize: 'var(--font-size-sm)' }}>✓ OK</span>
            )}
          </div>
        </div>

        {battery !== null && (
          <div className="card animate-in animate-in-delay-4">
            <div className="card-header">
              <span className="card-title">Battery</span>
            </div>
            <div className="card-value" style={{ color: battery > 30 ? 'var(--color-emerald)' : 'var(--color-rose)' }}>
              {battery}%
            </div>
          </div>
        )}
      </div>

      {/* Finger bend bars */}
      <div className="card animate-in" style={{ animationDelay: '0.25s', opacity: 0 }}>
        <div className="card-header">
          <span className="card-title">Finger Flexion</span>
          <span className="badge badge-blue">{liveState?.source || 'waiting'}</span>
        </div>
        <div className="finger-bars">
          {['thumb', 'index', 'middle', 'ring', 'pinky'].map((finger) => (
            <div key={finger} className="finger-row">
              <span className="finger-label">{finger}</span>
              <div className="finger-bar-track">
                <div
                  className={`finger-bar-fill ${finger}`}
                  style={{ width: `${(flex[finger] || 0) * 100}%` }}
                />
              </div>
              <span className="finger-value">{Math.round((flex[finger] || 0) * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
