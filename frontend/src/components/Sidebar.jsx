/**
 * Sidebar — Navigation with device status indicator and branding.
 */
import { NavLink } from 'react-router-dom';
import { useSession } from '../context/SessionContext';

const navItems = [
  { path: '/', label: 'Patient View', icon: '🏥', desc: '3D Hand + Live Session' },
  { path: '/therapist', label: 'Therapist View', icon: '📊', desc: 'History & Analytics' },
];

export default function Sidebar() {
  const { systemStatus, sessionActive } = useSession();
  const mqttConnected = systemStatus?.mqtt?.connected;
  const clients = systemStatus?.broadcast?.connectedClients || 0;

  return (
    <aside className="sidebar">
      <div className="sidebar-inner">
        {/* Logo */}
        <div className="sidebar-brand">
          <div className="brand-icon">🧤</div>
          <div>
            <div className="brand-name">RehabGlove</div>
            <div className="brand-sub">Stroke Rehabilitation</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              end={item.path === '/'}
            >
              <span className="nav-icon">{item.icon}</span>
              <div className="nav-text">
                <span className="nav-label">{item.label}</span>
                <span className="nav-desc">{item.desc}</span>
              </div>
            </NavLink>
          ))}
        </nav>

        {/* Status */}
        <div className="sidebar-status">
          <div className="status-row">
            <span className={`status-dot ${mqttConnected ? 'connected' : 'disconnected'}`} />
            <span className="status-label">MQTT</span>
            <span className="status-value">{mqttConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
          <div className="status-row">
            <span className={`status-dot ${clients > 0 ? 'connected' : 'disconnected'}`} />
            <span className="status-label">Clients</span>
            <span className="status-value">{clients}</span>
          </div>
          {sessionActive && (
            <div className="status-row">
              <span className="status-dot connected" />
              <span className="status-label">Session</span>
              <span className="status-value badge badge-teal" style={{padding: '2px 8px'}}>Active</span>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .sidebar {
          position: fixed;
          top: 0;
          left: 0;
          width: var(--sidebar-width);
          height: 100vh;
          background: rgba(10, 14, 26, 0.95);
          backdrop-filter: blur(20px);
          border-right: 1px solid var(--color-border);
          z-index: 100;
          display: flex;
          flex-direction: column;
        }

        .sidebar-inner {
          display: flex;
          flex-direction: column;
          height: 100%;
          padding: var(--space-6) var(--space-4);
        }

        .sidebar-brand {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: var(--space-2) var(--space-3);
          margin-bottom: var(--space-8);
        }

        .brand-icon {
          font-size: 1.8rem;
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--color-teal-dim);
          border-radius: var(--radius-md);
        }

        .brand-name {
          font-size: var(--font-size-lg);
          font-weight: 800;
          color: var(--color-text-primary);
          letter-spacing: -0.01em;
        }

        .brand-sub {
          font-size: var(--font-size-xs);
          color: var(--color-text-muted);
          margin-top: -2px;
        }

        .sidebar-nav {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: var(--space-2);
        }

        .nav-item {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          border-radius: var(--radius-md);
          color: var(--color-text-secondary);
          transition: all var(--transition-fast);
          text-decoration: none;
        }

        .nav-item:hover {
          background: var(--color-bg-glass-hover);
          color: var(--color-text-primary);
        }

        .nav-item.active {
          background: var(--color-teal-dim);
          color: var(--color-teal);
        }

        .nav-icon {
          font-size: 1.1rem;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .nav-text {
          display: flex;
          flex-direction: column;
        }

        .nav-label {
          font-size: var(--font-size-sm);
          font-weight: 600;
        }

        .nav-desc {
          font-size: var(--font-size-xs);
          color: var(--color-text-muted);
          margin-top: -1px;
        }

        .sidebar-status {
          border-top: 1px solid var(--color-border);
          padding-top: var(--space-4);
          display: flex;
          flex-direction: column;
          gap: var(--space-3);
        }

        .status-row {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          font-size: var(--font-size-xs);
        }

        .status-label {
          color: var(--color-text-muted);
          width: 50px;
        }

        .status-value {
          color: var(--color-text-secondary);
          margin-left: auto;
        }
      `}</style>
    </aside>
  );
}
