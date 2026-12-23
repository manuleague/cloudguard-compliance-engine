import { Link, useParams, type RouteObject } from 'react-router';
import type { ReactNode } from 'react';
import { Layout } from './components/Layout';
import { PageHeader } from './components/ui';
import { AuditView } from './views/AuditView';
import { DashboardView } from './views/DashboardView';
import { FrameworksView } from './views/FrameworksView';
import { LoginView } from './views/LoginView';
import { OrganizationView } from './views/OrganizationView';
import { ResourceDetailView } from './views/ResourceDetailView';
import { ResourceFormView } from './views/ResourceFormView';
import { ResourcesView } from './views/ResourcesView';
import { ViolationDetailView } from './views/ViolationDetailView';
import { ViolationsView } from './views/ViolationsView';

function NotFoundView() {
  return (
    <>
      <PageHeader title="Pagina nu există" />
      <Link to="/">Înapoi la panou</Link>
    </>
  );
}

/** Citește :id din adresă; `key` reia pagina de la zero când se trece la alt id. */
function WithId({ children }: { children: (id: number) => ReactNode }) {
  const { id = '' } = useParams();
  return /^\d+$/.test(id) ? <div key={id}>{children(Number(id))}</div> : <NotFoundView />;
}

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginView /> },
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <DashboardView /> },
      { path: 'resources', element: <ResourcesView /> },
      { path: 'resources/new', element: <ResourceFormView key="new" /> },
      { path: 'resources/:id', element: <WithId>{(id) => <ResourceDetailView id={id} />}</WithId> },
      { path: 'resources/:id/edit', element: <WithId>{(id) => <ResourceFormView id={id} />}</WithId> },
      { path: 'violations', element: <ViolationsView /> },
      { path: 'violations/:id', element: <WithId>{(id) => <ViolationDetailView id={id} />}</WithId> },
      { path: 'frameworks', element: <FrameworksView /> },
      { path: 'organization', element: <OrganizationView /> },
      { path: 'audit', element: <AuditView /> },
      { path: '*', element: <NotFoundView /> },
    ],
  },
];
