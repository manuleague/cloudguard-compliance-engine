import { useId, type ReactNode } from 'react';
import { ApiError } from '../api/httpClient';
import type { Action } from '../controllers/useAction';
import type { Loader } from '../controllers/useLoader';
import type { ExceptionStatus, Severity, ViolationStatus } from '../model/dto';
import { exceptionStatusLabels, severityLabels, violationStatusLabels } from '../model/labels';

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <div className="row">{children}</div>
    </header>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const details = error instanceof ApiError ? error.errors : [];
  const message = error instanceof Error ? error.message : 'A apărut o eroare neașteptată';
  return (
    <div className="alert alert-error" role="alert">
      {details.length > 1
        ? <ul>{details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
        : details[0] ?? message}
    </div>
  );
}

/** Rezultatul ultimei acțiuni: mesaj de succes sau eroarea de la API. */
export function ActionResult({ action }: { action: Action }) {
  return (
    <>
      <ErrorAlert error={action.error} />
      {action.success && <div className="alert alert-success" role="status">{action.success}</div>}
    </>
  );
}

/** Afișează datele unui loader, sau starea de încărcare / eroare. Datele vechi rămân pe ecran la reîncărcare. */
export function Loaded<T>({ loader, children }: { loader: Loader<T>; children: (data: T) => ReactNode }) {
  if (loader.error) {
    return (
      <>
        <ErrorAlert error={loader.error} />
        <button type="button" onClick={() => void loader.reload()}>Încearcă din nou</button>
      </>
    );
  }
  if (loader.data === undefined) return <p className="muted">Se încarcă…</p>;
  return <>{children(loader.data)}</>;
}

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}

/** Eticheta, controlul și mesajul de eroare, legate între ele pentru cititoarele de ecran. */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error !== undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <small id={`${id}-note`} className={error ? 'field-error' : 'muted'}>{note}</small>}
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  label: string;
  value: T | '';
  options: readonly T[];
  labels?: Record<T, string>;
  /** Textul opțiunii goale; fără el, o valoare este mereu aleasă. */
  empty?: string;
  error?: string;
  disabled?: boolean;
  onChange: (value: T | '') => void;
}

export function SelectField<T extends string>(props: SelectFieldProps<T>) {
  const { label, value, options, labels, empty, error, disabled, onChange } = props;
  return (
    <Field label={label} error={error}>
      {(field) => (
        <select {...field} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as T | '')}>
          {empty !== undefined && <option value="">{empty}</option>}
          {options.map((option) => <option key={option} value={option}>{labels?.[option] ?? option}</option>)}
        </select>
      )}
    </Field>
  );
}

const severityIcons: Record<Severity, string> = { CRITICAL: '▲', HIGH: '◆', MEDIUM: '●', LOW: '○' };

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className="badge">
      <span className={`severity-${severity.toLowerCase()}`} aria-hidden="true">{severityIcons[severity]}</span>
      {severityLabels[severity]}
    </span>
  );
}

export function StatusBadge({ status }: { status: ViolationStatus }) {
  return <span className={`badge status-${status.toLowerCase()}`}>{violationStatusLabels[status]}</span>;
}

export function ExceptionBadge({ status }: { status: ExceptionStatus }) {
  return <span className="badge">{exceptionStatusLabels[status]}</span>;
}

/** Bară orizontală pentru o valoare din [0, max]; numărul exact este scris lângă bară. */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max === 0 ? 0 : Math.min(100, (value / max) * 100);
  return (
    <div className="meter" title={`${label}: ${value}`}>
      <div className="meter-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max}
        aria-valuenow={value}>
        <div className="meter-fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="meter-value">{value.toLocaleString('ro-RO')}</span>
    </div>
  );
}
