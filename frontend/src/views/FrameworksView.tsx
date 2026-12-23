import { useState, type FormEvent } from 'react';
import { ActionResult, Field, Loaded, PageHeader, SelectField, SeverityBadge } from '../components/ui';
import { useFrameworksController } from '../controllers/controllers';
import {
  OBLIGATION_LEVELS, RESOURCE_TYPES, RULE_ATTRIBUTES, SEVERITIES,
  type FrameworkDto, type FrameworkWriteDto, type PolicyWriteDto, type RuleAttribute,
} from '../model/dto';
import { expectedValueLabel, obligationLabels, resourceTypeLabels, ruleLabels, severityLabels } from '../model/labels';
import { validateFramework, validatePolicy } from '../model/rules';

type Controller = ReturnType<typeof useFrameworksController>;

export function FrameworksView() {
  const controller = useFrameworksController();
  return (
    <>
      <PageHeader title="Cadre și politici" />
      <ActionResult action={controller.action} />
      <Loaded loader={controller}>
        {(frameworks) => (
          <>
            {frameworks.length === 0 && <p className="empty">Nu există încă niciun cadru de conformitate.</p>}
            {frameworks.map((framework) => <FrameworkCard key={framework.id} framework={framework} />)}
            {controller.canDefine && (
              <div className="grid two">
                <FrameworkForm controller={controller} />
                {frameworks.length > 0 && <PolicyForm controller={controller} codes={frameworks.map((f) => f.code)} />}
              </div>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

function FrameworkCard({ framework }: { framework: FrameworkDto }) {
  return (
    <section className="card">
      <h2>{framework.code} – {framework.name} <span className="badge">{obligationLabels[framework.obligationLevel]}</span></h2>
      {framework.policies.length === 0 ? <p className="empty">Cadrul nu are încă politici.</p> : (
        <div className="table-scroll">
          <table>
            <thead><tr><th>Cod</th><th>Titlu</th><th>Se aplică la</th><th>Regula</th><th>Severitate de bază</th></tr></thead>
            <tbody>
              {framework.policies.map((policy) => (
                <tr key={policy.code}>
                  <td><code>{policy.code}</code></td>
                  <td>{policy.title}</td>
                  <td>{resourceTypeLabels[policy.applicableType]}</td>
                  <td>{ruleLabels[policy.ruleAttribute]}: {expectedValueLabel(policy.expectedValue)}</td>
                  <td><SeverityBadge severity={policy.baseSeverity} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const emptyFramework: FrameworkWriteDto = { code: '', name: '', obligationLevel: 'MANDATORY' };

function FrameworkForm({ controller }: { controller: Controller }) {
  const [form, setForm] = useState(emptyFramework);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateFramework(form) : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateFramework(form)).length > 0) return;
    if (await controller.createFramework(form)) {
      setForm(emptyFramework);
      setSubmitted(false);
    }
  };

  return (
    <form className="card form" aria-label="Cadru nou" onSubmit={(e) => void submit(e)} noValidate>
      <h2>Cadru nou</h2>
      <Field label="Cod" error={errors.code} hint="Ex. ISO27001">
        {(field) => <input {...field} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />}
      </Field>
      <Field label="Denumire" error={errors.name}>
        {(field) => <input {...field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
      </Field>
      <SelectField label="Obligativitate" value={form.obligationLevel} options={OBLIGATION_LEVELS}
        labels={obligationLabels} onChange={(value) => value && setForm({ ...form, obligationLevel: value })} />
      <button type="submit" className="primary" disabled={controller.action.busy}>Definește cadrul</button>
    </form>
  );
}

const emptyPolicy: PolicyWriteDto = {
  code: '', title: '', ruleAttribute: 'encryptionEnabled', expectedValue: 'true', applicableType: 'DATABASE',
  baseSeverity: 'MEDIUM',
};

const defaultExpected: Record<RuleAttribute, string> = { encryptionEnabled: 'true', publicAccess: 'false', openPorts: '' };

function PolicyForm({ controller, codes }: { controller: Controller; codes: string[] }) {
  const [frameworkCode, setFrameworkCode] = useState(codes[0] ?? '');
  const [form, setForm] = useState(emptyPolicy);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validatePolicy(form) : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validatePolicy(form)).length > 0) return;
    if (await controller.addPolicy(frameworkCode, form)) {
      setForm(emptyPolicy);
      setSubmitted(false);
    }
  };

  return (
    <form className="card form" aria-label="Politică nouă" onSubmit={(e) => void submit(e)} noValidate>
      <h2>Politică nouă</h2>
      <SelectField label="Cadru" value={frameworkCode} options={codes} onChange={setFrameworkCode} />
      <Field label="Cod" error={errors.code} hint="Format CADRU-DOMENIU-NNN, ex. NIS2-ENC-002">
        {(field) => <input {...field} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />}
      </Field>
      <Field label="Titlu" error={errors.title}>
        {(field) => <input {...field} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
      </Field>
      <SelectField label="Se aplică la" value={form.applicableType} options={RESOURCE_TYPES} labels={resourceTypeLabels}
        onChange={(value) => value && setForm({ ...form, applicableType: value })} />
      <SelectField label="Atribut verificat" value={form.ruleAttribute} options={RULE_ATTRIBUTES} labels={ruleLabels}
        onChange={(value) => value && setForm({ ...form, ruleAttribute: value, expectedValue: defaultExpected[value] })} />
      {form.ruleAttribute === 'openPorts' ? (
        <Field label="Valoare așteptată" error={errors.expectedValue} hint="Porturile permise, ex. 80, 443">
          {(field) => (
            <input {...field} value={form.expectedValue}
              onChange={(e) => setForm({ ...form, expectedValue: e.target.value })} />
          )}
        </Field>
      ) : (
        <SelectField label="Valoare așteptată" value={form.expectedValue} options={['true', 'false']}
          labels={{ true: 'Da', false: 'Nu' }} onChange={(value) => setForm({ ...form, expectedValue: value })} />
      )}
      <SelectField label="Severitate de bază" value={form.baseSeverity} options={SEVERITIES} labels={severityLabels}
        onChange={(value) => value && setForm({ ...form, baseSeverity: value })} />
      <button type="submit" className="primary" disabled={controller.action.busy}>Adaugă politica</button>
    </form>
  );
}
