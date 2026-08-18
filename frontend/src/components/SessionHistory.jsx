/**
 * SessionHistory — Table of past sessions with scores and stats.
 */
import { useSession } from '../context/SessionContext';

export default function SessionHistory() {
  const { sessionHistory } = useSession();

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' +
           d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const getScoreBadge = (score) => {
    if (score >= 0.7) return 'badge-emerald';
    if (score >= 0.4) return 'badge-amber';
    return 'badge-rose';
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Session History</span>
        <span className="badge badge-blue">{sessionHistory.length} sessions</span>
      </div>

      {sessionHistory.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: 'var(--space-8)',
          color: 'var(--color-text-muted)',
          fontSize: 'var(--font-size-sm)',
        }}>
          <div style={{ fontSize: '2rem', marginBottom: 'var(--space-3)' }}>📋</div>
          No sessions yet. Start an exercise to begin tracking.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="history-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Exercise</th>
                <th>Reps</th>
                <th>Score</th>
                <th>Assists</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sessionHistory.map((s, i) => (
                <tr key={s.id || i}>
                  <td>{formatDate(s.startTime)}</td>
                  <td style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>
                    {s.exerciseId?.replace(/_v\d+/, '').replace(/_/g, ' ') || '—'}
                  </td>
                  <td>
                    {s.completionCount || 0}/{s.totalReps || 0}
                  </td>
                  <td>
                    <span className={`badge ${getScoreBadge(s.aggregateScore)}`}>
                      {Math.round((s.aggregateScore || 0) * 100)}%
                    </span>
                  </td>
                  <td>{s.assistCount || 0}</td>
                  <td>
                    <span className={`badge ${s.status === 'completed' ? 'badge-emerald' : 'badge-amber'}`}>
                      {s.status || 'unknown'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
