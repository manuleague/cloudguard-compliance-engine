import { Link } from 'react-router';
import type { ViolationDto } from '../model/dto';
import { formatDateTime } from '../model/labels';
import { isOverdue } from '../model/rules';
import { SeverityBadge, StatusBadge } from './ui';

export function ViolationTable({ violations, empty }: { violations: ViolationDto[]; empty: string }) {
  if (violations.length === 0) return <p className="empty">{empty}</p>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Nr.</th><th>Resursă</th><th>Politică</th><th>Severitate</th><th>Status</th>
            <th>Termen SLA</th><th>Responsabil</th>
          </tr>
        </thead>
        <tbody>
          {violations.map((violation) => (
            <tr key={violation.id}>
              <td><Link to={`/violations/${violation.id}`}>#{violation.id}</Link></td>
              <td><Link to={`/resources/${violation.resourceId}`}>{violation.resourceName}</Link></td>
              <td><code>{violation.policyCode}</code></td>
              <td><SeverityBadge severity={violation.severity} /></td>
              <td><StatusBadge status={violation.status} /></td>
              <td>
                {formatDateTime(violation.slaDueAt)}
                {isOverdue(violation) && <strong className="overdue"> depășit</strong>}
              </td>
              <td>{violation.assignedTo ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
