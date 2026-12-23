import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorAlert, Field, PageHeader, SelectField } from '../components/ui';
import { useResourceFormController } from '../controllers/controllers';
import { useAuthenticated } from '../controllers/session';
import { ENVIRONMENTS, PROVIDERS, RESOURCE_TYPES } from '../model/dto';
import { environmentLabels, resourceTypeLabels } from '../model/labels';
import {
  canCreateResource, emptyResourceForm, toResourceForm, validateResource, type ResourceForm,
} from '../model/rules';

export function ResourceFormView({ id }: { id?: number }) {
  const { user } = useAuthenticated();
  const controller = useResourceFormController(id);
  const title = id === undefined ? 'Resursă nouă' : 'Modifică resursa';

  if (controller.error) return <><PageHeader title={title} /><ErrorAlert error={controller.error} /></>;
  if (controller.loading) return <p className="muted">Se încarcă…</p>;
  if (!canCreateResource(user) || !controller.canEdit) {
    return (
      <>
        <PageHeader title={title} />
        <p className="empty">Doar un administrator din echipa resursei poate face această operație.</p>
      </>
    );
  }
  return (
    <>
      <PageHeader title={title} />
      <Form initial={controller.data ? toResourceForm(controller.data) : emptyResourceForm} id={id}
        controller={controller} />
    </>
  );
}

interface FormProps {
  initial: ResourceForm;
  id: number | undefined;
  controller: ReturnType<typeof useResourceFormController>;
}

function Form({ initial, id, controller }: FormProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateResource(form) : {};
  const set = <K extends keyof ResourceForm>(name: K, value: ResourceForm[K]) =>
    setForm((previous) => ({ ...previous, [name]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateResource(form)).length > 0) return;
    const savedId = await controller.save(form);
    if (savedId !== undefined) void navigate(`/resources/${savedId}`);
  };

  return (
    <form className="card form" onSubmit={(e) => void submit(e)} noValidate>
      <ErrorAlert error={controller.action.error} />
      <Field label="Nume" error={errors.name}>
        {(field) => <input {...field} value={form.name} onChange={(e) => set('name', e.target.value)} />}
      </Field>
      <Field label="ID extern" error={errors.externalId}
        hint={id === undefined ? 'Identificatorul din contul cloud, ex. aws-rds-orders' : 'ID-ul extern nu se poate schimba'}>
        {(field) => (
          <input {...field} value={form.externalId} disabled={id !== undefined}
            onChange={(e) => set('externalId', e.target.value)} />
        )}
      </Field>
      <div className="grid three">
        <SelectField label="Tip" value={form.type} options={RESOURCE_TYPES} labels={resourceTypeLabels}
          onChange={(value) => value && set('type', value)} />
        <SelectField label="Mediu" value={form.environment} options={ENVIRONMENTS} labels={environmentLabels}
          onChange={(value) => value && set('environment', value)} />
        <SelectField label="Furnizor" value={form.provider} options={PROVIDERS}
          onChange={(value) => value && set('provider', value)} />
      </div>
      <label className="check">
        <input type="checkbox" checked={form.encryptionEnabled}
          onChange={(e) => set('encryptionEnabled', e.target.checked)} />
        Criptare activă
      </label>
      <label className="check">
        <input type="checkbox" checked={form.publicAccess} onChange={(e) => set('publicAccess', e.target.checked)} />
        Acces public
      </label>
      <Field label="Porturi deschise" error={errors.openPorts} hint="Separate prin virgulă, ex. 22, 443">
        {(field) => <input {...field} value={form.openPorts} onChange={(e) => set('openPorts', e.target.value)} />}
      </Field>
      <div className="row">
        <button type="submit" className="primary" disabled={controller.action.busy}>Salvează</button>
        <Link className="button" to={id === undefined ? '/resources' : `/resources/${id}`}>Renunță</Link>
      </div>
    </form>
  );
}
