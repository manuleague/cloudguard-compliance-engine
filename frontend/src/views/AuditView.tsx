import { useState } from 'react';
import { Loaded, PageHeader, SelectField } from '../components/ui';
import { useAuditController } from '../controllers/controllers';
import { actionLabel, entityLabel, formatDateTime } from '../model/labels';

export function AuditView() {
  const audit = useAuditController();
  const [action, setAction] = useState('');
  const [username, setUsername] = useState('');
  return (
    <>
      <PageHeader title="Jurnal de audit" />
      <Loaded loader={audit}>
        {(entries) => {
          const actions = [...new Set(entries.map((entry) => entry.action))].sort();
          const users = [...new Set(entries.map((entry) => entry.username))].sort();
          const visible = entries.filter((entry) =>
            (!action || entry.action === action) && (!username || entry.username === username));
          return (
            <>
              <div className="filters">
                <SelectField label="Acțiune" value={action} options={actions} empty="Toate" onChange={setAction}
                  labels={Object.fromEntries(actions.map((name) => [name, actionLabel(name)]))} />
                <SelectField label="Utilizator" value={username} options={users} empty="Toți" onChange={setUsername} />
              </div>
              <div className="card table-scroll">
                <table>
                  <thead>
                    <tr><th>Moment</th><th>Utilizator</th><th>Acțiune</th><th>Obiect</th><th>Adresă IP</th></tr>
                  </thead>
                  <tbody>
                    {visible.map((entry) => (
                      <tr key={entry.id}>
                        <td>{formatDateTime(entry.occurredAt)}</td>
                        <td>{entry.username}</td>
                        <td>{actionLabel(entry.action)}</td>
                        <td>{entityLabel(entry.entityType)}{entry.entityId !== undefined && ` #${entry.entityId}`}</td>
                        <td>{entry.ipAddress ?? '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visible.length === 0 && <p className="empty">Nicio înregistrare pentru filtrele alese.</p>}
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
