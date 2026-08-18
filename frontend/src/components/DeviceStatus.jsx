/**
 * DeviceStatus — Connection indicator, battery, data source, mode display.
 */
import { useSession } from '../context/SessionContext';

export default function DeviceStatus({ liveState }) {
  const { systemStatus } = useSession();

  const mqtt = systemStatus?.mqtt || {};
  const exercise = systemStatus?.exercise || {};
  const assist = systemStatus?.assist || {};
  const uptime = systemStatus?.uptime || 0;

  const formatUptime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Device Status</span>
        <span className={`status-dot ${mqtt.connected ? 'connected' : 'disconnected'}`} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <StatusRow label="MQTT" value={mqtt.connected ? 'Connected' : 'Disconnected'} color={mqtt.connected ? 'var(--color-emerald)' : 'var(--color-rose)'} />
        <StatusRow label="Source" value={liveState?.source || 'waiting'} color="var(--color-blue)" />
        <StatusRow label="Mode" value={liveState?.mode || 'idle'} color="var(--color-amber)" />
        <StatusRow label="Device" value={liveState?.device_id || '—'} />
        <StatusRow label="Packets" value={mqtt.packetCount?.toLocaleString() || '0'} />
        <StatusRow label="Uptime" value={formatUptime(uptime)} />
        <StatusRow label="Assists" value={assist.assistCount?.toString() || '0'} color={assist.assistCount > 0 ? 'var(--color-amber)' : undefined} />
      </div>
    </div>
  );
}

function StatusRow({ label, value, color }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: 'var(--font-size-xs)',
      padding: 'var(--space-2) 0',
      borderBottom: '1px solid rgba(255,255,255,0.03)',
    }}>
      <span style={{ color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </span>
      <span style={{ color: color || 'var(--color-text-secondary)', fontWeight: 600 }}>
        {value}
      </span>
    </div>
  );
}
