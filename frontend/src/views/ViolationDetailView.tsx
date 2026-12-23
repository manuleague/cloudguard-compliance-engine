import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ActionResult, ExceptionBadge, Field, Loaded, PageHeader, SeverityBadge, StatusBadge } from '../components/ui';
import { useViolationController } from '../controllers/controllers';
import { actionLabel, expectedValueLabel, formatDate, formatDateTime, ruleLabels } from '../model/labels';
import { isOverdue, isoDateInDays, validateJustification } from '../model/rules';

export function ViolationDetailView({ id }: { id: number }) {
  const controller = useViolationController(id);
  return (
    <Loaded loader={controller}>
      {({ violation, resource, policy, history, can }) => (
        <>
          <PageHeader title={`Încălcarea #${violation.id}`}>
            <SeverityBadge severity={violation.severity} />
            <StatusBadge status={violation.status} />
          </PageHeader>
          <ActionResult action={controller.action} />
          <div className="grid two">
            <section className="card">
              <h2>Detalii</h2>
              <dl>
                <dt>Resursă</dt><dd><Link to={`/resources/${resource.id}`}>{resource.name}</Link></dd>
                <dt>Politică</dt><dd><code>{policy.code}</code> {policy.title}</dd>
                <dt>Regula</dt>
                <dd>{ruleLabels[policy.ruleAttribute]}: {expectedValueLabel(policy.expectedValue)}</dd>
                <dt>Detectată</dt><dd>{formatDateTime(violation.detectedAt)}</dd>
                <dt>Termen SLA</dt>
                <dd>
                  {formatDateTime(violation.slaDueAt)}
                  {isOverdue(violation) && <strong className="overdue"> depășit</strong>}
                </dd>
                <dt>Responsabil</dt><dd>{violation.assignedTo ?? '–'}</dd>
                {violation.resolvedAt && (
                  <>
                    <dt>Rezolvată</dt>
                    <dd>{formatDateTime(violation.resolvedAt)} (după {violation.timeToResolveHours} ore)</dd>
                    <dt>Justificare</dt><dd>{violation.resolution}</dd>
                  </>
                )}
              </dl>
            </section>
            <section className="card">
              <h2>Ce urmează</h2>
              {can.startReview && (
                <>
                  <p>Preia încălcarea ca să devii responsabil de ea.</p>
                  <button type="button" className="primary" disabled={controller.action.busy}
                    onClick={() => void controller.startReview()}>Începe analiza</button>
                </>
              )}
              {can.resolve && (
                <ResolutionForm busy={controller.action.busy} canRequestException={can.requestException}
                  onResolve={controller.resolve} onRequest={controller.requestException} />
              )}
              {!Object.values(can).some(Boolean) && (
                <p className="muted">
                  {violation.active ? 'Nu ai o acțiune disponibilă la acest pas.' : 'Fluxul s-a încheiat.'}
                </p>
              )}
              {violation.riskException && (
                <>
                  <h3>Excepție de risc <ExceptionBadge status={violation.riskException.status} /></h3>
                  <dl>
                    <dt>Justificare</dt><dd>{violation.riskException.justification}</dd>
                    <dt>Valabilă până la</dt><dd>{formatDate(violation.riskException.validUntil)}</dd>
                    {violation.riskException.decidedBy && (
                      <><dt>Decisă de</dt><dd>{violation.riskException.decidedBy}</dd></>
                    )}
                  </dl>
                </>
              )}
              {can.decideException && (
                <div className="row">
                  <button type="button" className="primary" disabled={controller.action.busy}
                    onClick={() => void controller.approve()}>Aprobă excepția</button>
                  <button type="button" disabled={controller.action.busy}
                    onClick={() => void controller.reject()}>Respinge</button>
                </div>
              )}
            </section>
          </div>
          {history && (
            <section className="card">
              <h2>Istoric</h2>
              <ol className="history">
                {history.map((entry) => (
                  <li key={entry.id}>
                    {formatDateTime(entry.occurredAt)}: {actionLabel(entry.action)} ({entry.username})
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </Loaded>
  );
}

interface ResolutionFormProps {
  busy: boolean;
  canRequestException: boolean;
  onResolve: (justification: string) => Promise<boolean>;
  onRequest: (justification: string, validUntil: string) => Promise<boolean>;
}

/** US-04 și FR-07: rezolvare sau cerere de excepție, ambele cu justificare (V4). */
function ResolutionForm({ busy, canRequestException, onResolve, onRequest }: ResolutionFormProps) {
  const [mode, setMode] = useState<'resolve' | 'exception'>('resolve');
  const [justification, setJustification] = useState('');
  const [validUntil, setValidUntil] = useState(() => isoDateInDays(90));
  const [submitted, setSubmitted] = useState(false);
  const exception = canRequestException && mode === 'exception';

  const textError = validateJustification(justification);
  const dateError = exception && !(validUntil >= isoDateInDays(1)) ? 'Alege o dată din viitor' : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (textError || dateError) return;
    void (exception ? onRequest(justification.trim(), validUntil) : onResolve(justification.trim()));
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {canRequestException && (
        <fieldset className="row">
          <legend>Cum închizi încălcarea?</legend>
          <label className="check">
            <input type="radio" name="mode" checked={mode === 'resolve'} onChange={() => setMode('resolve')} />
            Am remediat problema
          </label>
          <label className="check">
            <input type="radio" name="mode" checked={mode === 'exception'} onChange={() => setMode('exception')} />
            Cer o excepție de risc
          </label>
        </fieldset>
      )}
      <Field label="Justificare" error={submitted ? textError : undefined} hint="Minimum 20 de caractere">
        {(field) => (
          <textarea {...field} rows={4} value={justification} onChange={(e) => setJustification(e.target.value)} />
        )}
      </Field>
      {!exception && (
        <p className="muted">
          Corectează și configurația resursei, altfel următoarea evaluare detectează din nou problema.
        </p>
      )}
      {exception && (
        <Field label="Valabilă până la" error={submitted ? dateError : undefined}>
          {(field) => (
            <input {...field} type="date" min={isoDateInDays(1)} value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)} />
          )}
        </Field>
      )}
      <button type="submit" className="primary" disabled={busy}>
        {exception ? 'Trimite cererea' : 'Marchează ca rezolvată'}
      </button>
    </form>
  );
}
