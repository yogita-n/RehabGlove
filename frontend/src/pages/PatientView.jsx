/**
 * PatientView — Main patient-facing page.
 * 3D hand visualization (large), live stats sidebar, exercise controls.
 */
import HandScene from '../components/HandScene';
import LiveStats from '../components/LiveStats';
import ExercisePanel from '../components/ExercisePanel';
import DeviceStatus from '../components/DeviceStatus';
import useSocket from '../hooks/useSocket';

export default function PatientView() {
  const { connected, liveState, exerciseUpdate, assistEvent } = useSocket();

  return (
    <div>
      <div className="page-header">
        <h1>Patient Session</h1>
        <p>
          Real-time hand tracking and guided exercise therapy
          {connected ? (
            <span className="badge badge-emerald" style={{ marginLeft: 12 }}>● Connected</span>
          ) : (
            <span className="badge badge-rose" style={{ marginLeft: 12 }}>○ Disconnected</span>
          )}
        </p>
      </div>

      {/* Stats row */}
      <LiveStats liveState={liveState} exerciseUpdate={exerciseUpdate} />

      {/* Main content: 3D scene + sidebar */}
      <div className="main-grid">
        <div className="card" style={{ padding: 0, overflow: 'hidden', minHeight: 450 }}>
          <HandScene liveState={liveState} />
        </div>

        <div className="side-stack">
          <ExercisePanel />
          <DeviceStatus liveState={liveState} />
        </div>
      </div>

      {/* Assist notification */}
      {assistEvent && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          background: 'var(--color-amber-dim)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: 'var(--radius-lg)',
          padding: 'var(--space-4) var(--space-6)',
          zIndex: 1000,
          animation: 'fadeInUp 0.3s ease-out',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
        }}>
          <span style={{ fontSize: '1.5rem' }}>⚡</span>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--color-amber)', fontSize: 'var(--font-size-sm)' }}>
              Assist Activated
            </div>
            <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
              Servo assistance engaged for guided movement
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
