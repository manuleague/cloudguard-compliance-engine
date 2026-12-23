import { Link } from 'react-router';
import { ActionResult, Loaded, Meter, PageHeader, SeverityBadge } from '../components/ui';
import { ViolationTable } from '../components/ViolationTable';
import { useDashboardController } from '../controllers/controllers';
import { SEVERITIES } from '../model/dto';

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="card stat">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function DashboardView() {
  const controller = useDashboardController();
  return (
    <>
      <PageHeader title="Panou de conformitate">
        {controller.canAssess && (
          <button type="button" className="primary" disabled={controller.action.busy}
            onClick={() => void controller.runAssessment()}>
            {controller.action.busy ? 'Se evaluează…' : 'Rulează evaluarea'}
          </button>
        )}
      </PageHeader>
      <ActionResult action={controller.action} />
      <Loaded loader={controller}>
        {({ teams, active, overdue }) => {
          const counts = SEVERITIES.map((severity) => ({
            severity, count: active.filter((violation) => violation.severity === severity).length,
          }));
          const max = Math.max(1, ...counts.map((entry) => entry.count));
          return (
            <>
              <section className="grid stats" aria-label="Rezumat">
                <StatTile label="Resurse" value={teams.reduce((sum, team) => sum + team.resourceCount, 0)} />
                <StatTile label="Încălcări active" value={active.length} />
                <StatTile label="Termen SLA depășit" value={overdue.length} />
              </section>
              <div className="grid two">
                <section className="card">
                  <h2>Scorul mediu pe echipă</h2>
                  <div className="table-scroll"><table>
                    <thead><tr><th>Echipă</th><th>Resurse</th><th>Încălcări</th><th>Scor (0–100)</th></tr></thead>
                    <tbody>
                      {teams.map((team) => (
                        <tr key={team.teamId}>
                          <td>
                            <Link to={`/resources?team=${encodeURIComponent(team.teamName)}`}>{team.teamName}</Link>
                          </td>
                          <td>{team.resourceCount}</td>
                          <td>{team.activeViolations}</td>
                          <td>
                            {team.resourceCount === 0
                              ? <span className="muted">fără resurse</span>
                              : <Meter value={team.averageComplianceScore} max={100}
                                  label={`Scorul echipei ${team.teamName}`} />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </section>
                <section className="card">
                  <h2>Încălcări active după severitate</h2>
                  <table>
                    <tbody>
                      {counts.map(({ severity, count }) => (
                        <tr key={severity}>
                          <td><SeverityBadge severity={severity} /></td>
                          <td className="wide"><Meter value={count} max={max} label={`Severitate ${severity}`} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
              <section className="card">
                <h2>Ultimele încălcări active</h2>
                <ViolationTable violations={active.slice(0, 5)} empty="Nu există încălcări active." />
              </section>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
