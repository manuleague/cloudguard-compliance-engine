import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ActionResult, Loaded, Meter, PageHeader, SelectField } from '../components/ui';
import { ViolationTable } from '../components/ViolationTable';
import { useResourceController } from '../controllers/controllers';
import { environmentLabels, resourceTypeLabels, yesNo } from '../model/labels';

export function ResourceDetailView({ id }: { id: number }) {
  const controller = useResourceController(id);
  const navigate = useNavigate();
  const [policyCode, setPolicyCode] = useState('');
  const [confirming, setConfirming] = useState(false);

  const remove = async () => {
    if (await controller.remove()) void navigate('/resources');
    else setConfirming(false);
  };
  const assign = async () => {
    if (await controller.assignPolicy(policyCode)) setPolicyCode('');
  };

  return (
    <Loaded loader={controller}>
      {({ resource, violations, teamName, assignable }) => (
        <>
          <PageHeader title={resource.name}>
            {controller.canEdit && !confirming && (
              <>
                <Link className="button" to={`/resources/${id}/edit`}>Modifică</Link>
                <button type="button" onClick={() => setConfirming(true)}>Șterge</button>
              </>
            )}
            {confirming && (
              <>
                <span>Ștergi definitiv resursa?</span>
                <button type="button" className="danger" disabled={controller.action.busy}
                  onClick={() => void remove()}>Da, șterge</button>
                <button type="button" onClick={() => setConfirming(false)}>Renunță</button>
              </>
            )}
          </PageHeader>
          <ActionResult action={controller.action} />
          <div className="grid two">
            <section className="card">
              <h2>Date și configurație</h2>
              <dl>
                <dt>ID extern</dt><dd><code>{resource.externalId}</code></dd>
                <dt>Tip</dt><dd>{resourceTypeLabels[resource.resourceType]}</dd>
                <dt>Mediu</dt><dd>{environmentLabels[resource.environment]}</dd>
                <dt>Furnizor</dt><dd>{resource.provider}</dd>
                <dt>Echipă</dt><dd>{teamName}</dd>
                <dt>Criptare</dt><dd>{yesNo(resource.configuration.encryptionEnabled)}</dd>
                <dt>Acces public</dt><dd>{yesNo(resource.configuration.publicAccess)}</dd>
                <dt>Porturi deschise</dt><dd>{resource.configuration.openPorts.join(', ') || 'niciunul'}</dd>
                <dt>Scor (0–100)</dt>
                <dd><Meter value={resource.complianceScore} max={100} label="Scorul de conformitate" /></dd>
              </dl>
            </section>
            <section className="card">
              <h2>Politici asociate</h2>
              {resource.policyCodes.length === 0
                ? <p className="empty">Resursa nu are politici, deci evaluarea nu o verifică.</p>
                : <ul className="codes">{resource.policyCodes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>}
              {controller.canAssign && (assignable.length === 0
                ? <p className="muted">Nu mai există politici de asociat pentru acest tip de resursă.</p>
                : (
                  <div className="row end">
                    <SelectField label="Politică nouă" value={policyCode} empty="Alege politica"
                      options={assignable.map((p) => p.code)}
                      labels={Object.fromEntries(assignable.map((p) => [p.code, `${p.code} – ${p.title}`]))}
                      onChange={setPolicyCode} />
                    <button type="button" className="primary" disabled={!policyCode || controller.action.busy}
                      onClick={() => void assign()}>Asociază</button>
                  </div>
                ))}
            </section>
          </div>
          <section className="card">
            <h2>Încălcări</h2>
            <ViolationTable violations={violations} empty="Resursa nu are încălcări înregistrate." />
          </section>
        </>
      )}
    </Loaded>
  );
}
