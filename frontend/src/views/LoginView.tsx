import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { ErrorAlert, Field } from '../components/ui';
import { useSession } from '../controllers/session';
import { useAction } from '../controllers/useAction';

export function LoginView() {
  const { user, restoring, login } = useSession();
  const action = useAction();
  const [username, setUsername] = useState('');
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';

  if (restoring) return <p className="muted login">Se încarcă…</p>;
  if (user) return <Navigate to={from} replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run(() => login(username));
  };

  return (
    <main className="login">
      <form className="card" onSubmit={submit} noValidate>
        <h1>CloudGuard</h1>
        <p className="muted">Conformitatea resurselor cloud, pe echipe și politici.</p>
        <ErrorAlert error={action.error} />
        <Field label="Nume de utilizator">
          {(field) => (
            <input {...field} value={username} autoFocus autoComplete="username"
              onChange={(e) => setUsername(e.target.value)} />
          )}
        </Field>
        <button type="submit" className="primary" disabled={action.busy}>Intră în cont</button>
      </form>
    </main>
  );
}
