/**
 * TherapistView — Therapist-facing page.
 * Session history, progress charts, patient overview.
 */
import SessionHistory from '../components/SessionHistory';
import ProgressCharts from '../components/ProgressCharts';
import { useSession } from '../context/SessionContext';

export default function TherapistView() {
  const { sessionHistory, systemStatus } = useSession();

  // Compute aggregate stats
  const totalSessions = sessionHistory.length;
  const avgScore = totalSessions > 0
    ? sessionHistory.reduce((sum, s) => sum + (s.aggregateScore || 0), 0) / totalSessions
    : 0;
  const totalReps = sessionHistory.reduce((sum, s) => sum + (s.completionCount || 0), 0);
  const totalAssists = sessionHistory.reduce((sum, s) => sum + (s.assistCount || 0), 0);

  return (
    <div>
      <div className="page-header">
        <h1>Therapist Dashboard</h1>
        <p>Session analytics, progress tracking, and patient overview</p>
      </div>

      {/* Aggregate stats */}
      <div className="stats-grid">
        <div className="card animate-in animate-in-delay-1">
          <div className="card-title">Total Sessions</div>
          <div className="card-value" style={{ marginTop: 'var(--space-2)' }}>{totalSessions}</div>
        </div>
        <div className="card animate-in animate-in-delay-2">
          <div className="card-title">Average Score</div>
          <div className="card-value" style={{
            marginTop: 'var(--space-2)',
            color: avgScore > 0.7 ? 'var(--color-emerald)' : avgScore > 0.4 ? 'var(--color-amber)' : 'var(--color-rose)',
          }}>
            {Math.round(avgScore * 100)}%
          </div>
        </div>
        <div className="card animate-in animate-in-delay-3">
          <div className="card-title">Total Reps</div>
          <div className="card-value" style={{ marginTop: 'var(--space-2)', color: 'var(--color-blue)' }}>
            {totalReps}
          </div>
        </div>
        <div className="card animate-in animate-in-delay-4">
          <div className="card-title">Assists Triggered</div>
          <div className="card-value" style={{ marginTop: 'var(--space-2)', color: 'var(--color-amber)' }}>
            {totalAssists}
          </div>
        </div>
      </div>

      {/* Charts + History */}
      <div className="main-grid">
        <div>
          <ProgressCharts />
        </div>
        <div>
          <SessionHistory />
        </div>
      </div>
    </div>
  );
}
