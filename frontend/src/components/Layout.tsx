import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { useSession } from '../controllers/session';
import { roleLabels } from '../model/labels';
import { canReadAudit } from '../model/rules';

/** Cadrul paginilor de după autentificare; fără utilizator trimite la /login și ține minte pagina cerută. */
export function Layout() {
  const { user, restoring, logout } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  // Întâi mergem la panou: următorul utilizator nu trebuie trimis la pagina celui dinainte.
  const leave = async () => {
    await navigate('/');
    logout();
  };

  if (restoring) return <p className="muted login">Se încarcă…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">CloudGuard</div>
        <nav aria-label="Meniu principal">
          <NavLink to="/" end>Panou</NavLink>
          <NavLink to="/resources">Resurse</NavLink>
          <NavLink to="/violations">Încălcări</NavLink>
          <NavLink to="/frameworks">Cadre și politici</NavLink>
          <NavLink to="/organization">Echipe și utilizatori</NavLink>
          {canReadAudit(user) && <NavLink to="/audit">Jurnal de audit</NavLink>}
        </nav>
        <div className="account">
          <strong data-testid="current-user">{user.username}</strong>
          <span className="muted">{roleLabels[user.role]}</span>
          <button type="button" onClick={() => void leave()}>Ieși din cont</button>
        </div>
      </aside>
      <main><Outlet /></main>
    </div>
  );
}
