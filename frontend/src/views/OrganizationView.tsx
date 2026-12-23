import { useState, type FormEvent } from 'react';
import { ActionResult, Field, Loaded, PageHeader, SelectField } from '../components/ui';
import { useOrganizationController } from '../controllers/controllers';
import { USER_ROLES, type NewUserDto, type TeamDto } from '../model/dto';
import { roleLabels } from '../model/labels';
import { validateUser } from '../model/rules';

type Controller = ReturnType<typeof useOrganizationController>;

export function OrganizationView() {
  const controller = useOrganizationController();
  return (
    <>
      <PageHeader title="Echipe și utilizatori" />
      <ActionResult action={controller.action} />
      <Loaded loader={controller}>
        {({ teams, users }) => (
          <>
            <div className="grid two">
              <section className="card">
                <h2>Echipe</h2>
                <table>
                  <thead><tr><th>Nume</th><th>Membri</th></tr></thead>
                  <tbody>
                    {teams.map((team) => (
                      <tr key={team.id}>
                        <td>{team.name}</td>
                        <td>{users.filter((user) => user.teamId === team.id).length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <section className="card">
                <h2>Utilizatori</h2>
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>Nume</th><th>E-mail</th><th>Rol</th><th>Echipă</th></tr></thead>
                    <tbody>
                      {users.map((user) => (
                        <tr key={user.id}>
                          <td>{user.username}</td>
                          <td>{user.email}</td>
                          <td>{roleLabels[user.role]}</td>
                          <td>{teams.find((team) => team.id === user.teamId)?.name ?? '–'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
            {controller.canManage && (
              <div className="grid two">
                <TeamForm controller={controller} />
                <UserForm controller={controller} teams={teams} />
              </div>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

function TeamForm({ controller }: { controller: Controller }) {
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const error = name.trim() ? undefined : 'Numele echipei este obligatoriu';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!error && await controller.createTeam(name)) {
      setName('');
      setSubmitted(false);
    }
  };

  return (
    <form className="card form" aria-label="Echipă nouă" onSubmit={(e) => void submit(e)} noValidate>
      <h2>Echipă nouă</h2>
      <Field label="Nume" error={submitted ? error : undefined}>
        {(field) => <input {...field} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <button type="submit" className="primary" disabled={controller.action.busy}>Creează echipa</button>
    </form>
  );
}

const emptyUser: NewUserDto = { username: '', email: '', role: 'RESOURCE_OWNER', teamId: null };

function UserForm({ controller, teams }: { controller: Controller; teams: TeamDto[] }) {
  const [form, setForm] = useState(emptyUser);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateUser(form) : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateUser(form)).length > 0) return;
    if (await controller.createUser(form)) {
      setForm(emptyUser);
      setSubmitted(false);
    }
  };

  return (
    <form className="card form" aria-label="Utilizator nou" onSubmit={(e) => void submit(e)} noValidate>
      <h2>Utilizator nou</h2>
      <Field label="Nume de utilizator" error={errors.username}>
        {(field) => (
          <input {...field} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        )}
      </Field>
      <Field label="E-mail" error={errors.email}>
        {(field) => (
          <input {...field} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        )}
      </Field>
      <SelectField label="Rol" value={form.role} options={USER_ROLES} labels={roleLabels}
        onChange={(value) => value && setForm({ ...form, role: value })} />
      <SelectField label="Echipă" value={form.teamId === null ? '' : String(form.teamId)} empty="Fără echipă"
        options={teams.map((team) => String(team.id))} error={errors.teamId}
        labels={Object.fromEntries(teams.map((team) => [String(team.id), team.name]))}
        onChange={(value) => setForm({ ...form, teamId: value ? Number(value) : null })} />
      <button type="submit" className="primary" disabled={controller.action.busy}>Creează utilizatorul</button>
    </form>
  );
}
