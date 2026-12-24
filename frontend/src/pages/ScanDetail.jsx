import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import api from "@/lib/api";
import AppPage, { LoadError, Loading } from "@/components/layout/AppPage";
import { SEVERITIES, SeverityBadge, getSecretTypeLabel } from "@/components/common/SeverityBadge";
import { formatDate, formatDuration, isFinished, plural } from "@/lib/scans";

const GROUPINGS = [
  { id: "severity", label: "By severity", key: (f) => f.severity },
  { id: "file", label: "By file", key: (f) => f.file_path },
  { id: "type", label: "By kind", key: (f) => f.secret_type },
];

const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");
const githubLine = (repository, finding) =>
  `https://github.com/${repository.full_name}/blob/${encodePath(repository.default_branch)}/${encodePath(finding.file_path)}#L${finding.line_number}`;

const titleFor = (scan, count) => {
  if (scan.status === "failed") return "This scan failed";
  if (scan.status === "incomplete") return count === 0 ? "Not fully checked" : `${plural(count, "secret")} found so far`;
  if (scan.status !== "completed") return "This scan is still running";
  return count === 0 ? "No secrets found" : `${plural(count, "secret")} found`;
};

const Finding = ({ finding, repository, grouping }) => (
  <li className="grid gap-x-8 gap-y-1.5 border-t border-gk-line py-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] md:items-center">
    <div className="min-w-0">
      <p className="gk-code break-words text-[0.9375rem] text-gk-fog">
        {grouping === "file" ? `Line ${finding.line_number}` : <>{finding.file_path}<span className="text-cyan-400">:{finding.line_number}</span></>}
      </p>
      <p className="gk-code truncate text-sm text-gk-haze">{finding.masked_secret}</p>
    </div>
    <div className="flex flex-wrap gap-x-4 text-[0.9375rem]">
      {grouping !== "type" && <span>{getSecretTypeLabel(finding.secret_type)}</span>}
      {grouping !== "severity" && <SeverityBadge severity={finding.severity} />}
    </div>
    <a
      href={githubLine(repository, finding)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${finding.file_path} line ${finding.line_number} on GitHub`}
      className="gk-link inline-flex items-center gap-1.5 justify-self-start py-1.5 text-[0.9375rem]"
    >
      Open line <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  </li>
);

const ScanDetail = ({ user, onLogout }) => {
  const { scanId } = useParams();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [grouping, setGrouping] = useState("severity");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response = await api.get(`/scans/${scanId}/details`);
      setData(response.data);
    } catch {
      setFailed(true);
    }
  }, [scanId]);

  useEffect(() => { setData(null); load(); }, [load]);

  const groups = useMemo(() => {
    if (!data) return [];
    // Most severe first, then by place, so every grouping leads with what matters.
    const findings = SEVERITIES.flatMap((severity) =>
      [...(data.findings_by_severity[severity] ?? [])]
        .map((f) => ({ ...f, severity }))
        .sort((a, b) => a.file_path.localeCompare(b.file_path) || a.line_number - b.line_number));
    const { key } = GROUPINGS.find((g) => g.id === grouping);
    const byKey = new Map();
    findings.forEach((f) => byKey.set(key(f), [...(byKey.get(key(f)) ?? []), f]));
    return [...byKey];
  }, [data, grouping]);

  if (!data) {
    return (
      <AppPage user={user} onLogout={onLogout}>
        {failed
          ? <LoadError onRetry={load}>Couldn't load this scan.</LoadError>
          : <Loading>Loading scan results</Loading>}
      </AppPage>
    );
  }

  const { scan, repository, summary } = data;
  const duration = formatDuration(scan.duration_seconds);
  const finished = isFinished(scan);

  return (
    <AppPage user={user} onLogout={onLogout}>
      <Link to={`/repository/${repository.id}`} className="gk-link break-words text-[0.9375rem]">{repository.full_name}</Link>
      <h1 className="gk-title mt-4">{titleFor(scan, summary.total_findings)}</h1>
      <p className="mt-3 text-gk-haze">
        {formatDate(scan.started_at)}
        {finished && `. ${plural(scan.files_scanned, "file")} checked${duration ? ` in ${duration}` : ""}.`}
      </p>

      {scan.status === "failed" && (
        <div className="mt-8 max-w-2xl">
          <p>{scan.error_message || "GitKeeper didn't record a reason."}</p>
          <p className="mt-2 text-gk-haze">A failed scan doesn't mean the repository is clean. Run it again from the repository page.</p>
          <Link to={`/repository/${repository.id}`} className="gk-button gk-button-primary gk-button-small mt-6">Go to repository</Link>
        </div>
      )}

      {scan.status === "incomplete" && (
        <div className="mt-8 max-w-2xl" data-testid="scan-incomplete">
          <p>{scan.error_message}</p>
          <p className="mt-2 text-gk-haze">
            {summary.total_findings === 0
              ? "Nothing matched in the files that were checked, but the others could still hold secrets."
              : "The files that weren't checked could hold more secrets."}
          </p>
          <Link to={`/repository/${repository.id}`} className="gk-button gk-button-quiet gk-button-small mt-6">Go to repository</Link>
        </div>
      )}

      {!finished && scan.status !== "failed" && (
        <button type="button" onClick={load} className="gk-button gk-button-quiet gk-button-small mt-8">Check again</button>
      )}

      {scan.status === "completed" && summary.total_findings === 0 && (
        <p className="mt-8 max-w-2xl text-gk-haze">
          Nothing on <code>{repository.default_branch}</code> matched. This covers the current files only, not older commits.
        </p>
      )}

      {summary.total_findings > 0 && (
        <>
          <dl className="mt-9 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-gk-line py-5 sm:grid-cols-4">
            {SEVERITIES.map((severity) => {
              const count = summary[`${severity}_count`];
              return (
                <div key={severity} data-severity={count > 0 ? severity : undefined} className="flex flex-col-reverse">
                  <dt className="text-sm capitalize text-gk-haze">{severity}</dt>
                  <dd className="font-display text-3xl font-extrabold tabular-nums" style={{ color: count > 0 ? "var(--severity)" : "#6f8a92" }}>{count}</dd>
                </div>
              );
            })}
          </dl>

          <p className="mt-8 max-w-2xl">
            Revoke and replace each key at its provider first, then take it out of the code. Deleting the line alone leaves it in the git history.
          </p>

          <div className="gk-tabs -ml-1 mt-10" role="group" aria-label="Group findings">
            {GROUPINGS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={grouping === id} onClick={() => setGrouping(id)} className="gk-tab">{label}</button>
            ))}
          </div>

          {groups.map(([key, findings]) => (
            <section key={key} className="mt-8">
              <h2 className="gk-subtitle mb-3 flex items-baseline gap-3 break-words">
                {grouping === "severity" && <SeverityBadge severity={key} />}
                {grouping === "file" && <span className="gk-code min-w-0 break-words text-base font-medium">{key}</span>}
                {grouping === "type" && getSecretTypeLabel(key)}
                <span className="text-base font-normal tabular-nums text-gk-haze">{findings.length}</span>
              </h2>
              <ul>{findings.map((f) => <Finding key={f.id} finding={f} repository={repository} grouping={grouping} />)}</ul>
            </section>
          ))}
        </>
      )}
    </AppPage>
  );
};

export default ScanDetail;
