import { Link, useSearchParams } from 'react-router';
import { Loaded, Meter, PageHeader, SelectField } from '../components/ui';
import { useResourcesController } from '../controllers/controllers';
import { useAuthenticated } from '../controllers/session';
import { ENVIRONMENTS, PROVIDERS, type CloudProvider, type Environment } from '../model/dto';
import { environmentLabels, resourceTypeLabels } from '../model/labels';
import { canCreateResource } from '../model/rules';

export function ResourcesView() {
  const { user } = useAuthenticated();
  // Filtrele stau în adresă, ca pagina să poată fi reîncărcată sau trimisă mai departe.
  const [params, setParams] = useSearchParams();
  const environment = ENVIRONMENTS.find((value) => value === params.get('environment'));
  const provider = PROVIDERS.find((value) => value === params.get('provider'));
  const team = params.get('team') ?? undefined;
  const { resources, teams } = useResourcesController({ environment, provider, team });

  const setFilter = (name: string, value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set(name, value); else next.delete(name);
    return next;
  }, { replace: true });

  return (
    <>
      <PageHeader title="Resurse cloud">
        {canCreateResource(user) && <Link className="button primary" to="/resources/new">Adaugă resursă</Link>}
      </PageHeader>
      <div className="filters">
        <SelectField<Environment> label="Mediu" value={environment ?? ''} options={ENVIRONMENTS}
          labels={environmentLabels} empty="Toate" onChange={(value) => setFilter('environment', value)} />
        <SelectField<CloudProvider> label="Furnizor" value={provider ?? ''} options={PROVIDERS} empty="Toți"
          onChange={(value) => setFilter('provider', value)} />
        <SelectField label="Echipă" value={team ?? ''} options={teams.map((t) => t.name)} empty="Toate"
          onChange={(value) => setFilter('team', value)} />
      </div>
      <Loaded loader={resources}>
        {(list) => (list.length === 0
          ? <p className="empty">Nicio resursă pentru filtrele alese.</p>
          : (
            <div className="table-scroll card">
              <table>
                <thead>
                  <tr>
                    <th>Nume</th><th>ID extern</th><th>Tip</th><th>Mediu</th><th>Furnizor</th><th>Echipă</th>
                    <th>Politici</th><th>Scor (0–100)</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((resource) => (
                    <tr key={resource.id}>
                      <td><Link to={`/resources/${resource.id}`}>{resource.name}</Link></td>
                      <td><code>{resource.externalId}</code></td>
                      <td>{resourceTypeLabels[resource.resourceType]}</td>
                      <td>{environmentLabels[resource.environment]}</td>
                      <td>{resource.provider}</td>
                      <td>{teams.find((t) => t.id === resource.teamId)?.name ?? '–'}</td>
                      <td>{resource.policyCodes.length}</td>
                      <td><Meter value={resource.complianceScore} max={100} label={`Scorul ${resource.name}`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </Loaded>
    </>
  );
}
