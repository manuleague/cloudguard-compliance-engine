import { useSearchParams } from 'react-router';
import { Loaded, PageHeader, SelectField } from '../components/ui';
import { ViolationTable } from '../components/ViolationTable';
import { useViolationsController } from '../controllers/controllers';
import { useAuthenticated } from '../controllers/session';
import { SEVERITIES, VIOLATION_STATUSES } from '../model/dto';
import { severityLabels, violationStatusLabels } from '../model/labels';
import { canReadAudit } from '../model/rules';

export function ViolationsView() {
  const { user } = useAuthenticated();
  const [params, setParams] = useSearchParams();
  const status = VIOLATION_STATUSES.find((value) => value === params.get('status'));
  const severity = SEVERITIES.find((value) => value === params.get('severity'));
  // Lista celor cu termen depășit o pot cere doar ofițerul și auditorul (aceleași roluri ca la audit).
  const canFilterOverdue = canReadAudit(user);
  const overdue = canFilterOverdue && params.get('overdue') === '1';
  const violations = useViolationsController({ status, severity }, overdue);

  const setFilter = (name: string, value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set(name, value); else next.delete(name);
    return next;
  }, { replace: true });

  return (
    <>
      <PageHeader title="Încălcări" />
      <div className="filters">
        <SelectField label="Status" value={status ?? ''} options={VIOLATION_STATUSES} labels={violationStatusLabels}
          empty="Toate" onChange={(value) => setFilter('status', value)} />
        <SelectField label="Severitate" value={severity ?? ''} options={SEVERITIES} labels={severityLabels}
          empty="Toate" onChange={(value) => setFilter('severity', value)} />
        {canFilterOverdue && (
          <label className="check">
            <input type="checkbox" checked={overdue}
              onChange={(e) => setFilter('overdue', e.target.checked ? '1' : '')} />
            Doar cu termen depășit
          </label>
        )}
      </div>
      <Loaded loader={violations}>
        {(list) => (
          <div className="card">
            <ViolationTable violations={list} empty="Nicio încălcare pentru filtrele alese." />
          </div>
        )}
      </Loaded>
    </>
  );
}
