import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { SEVERITIES } from "@/components/common/SeverityBadge";
import ScanButton from "@/components/scans/ScanButton";
import ScanList, { ScanResult } from "@/components/scans/ScanList";
import { formatAgo, latestByRepository, plural } from "@/lib/scans";

// Severity counts need one request per scan, so only the top rows load them.
const MAX_BREAKDOWNS = 8;

const Overview = ({ repositories, scans, stats, scanning, onScan, onSync, syncing }) => {
  const [breakdowns, setBreakdowns] = useState({});

  const { attention, leaking, total, unresolved, unscanned } = useMemo(() => {
    const latest = latestByRepository(scans);
    const rows = repositories.map((repo) => ({ repo, ...latest[repo.id] }));
    const withSecrets = rows
      .filter((r) => r.result?.secrets_found > 0)
      .sort((a, b) => b.result.secrets_found - a.result.secrets_found);
    const unresolved = rows.filter((r) => ["failed", "incomplete"].includes(r.any?.status) && !(r.result?.secrets_found > 0));
    return {
      attention: [...withSecrets, ...unresolved],
      unresolved: unresolved.length,
      leaking: withSecrets.length,
      total: withSecrets.reduce((sum, r) => sum + r.result.secrets_found, 0),
      unscanned: rows.filter((r) => !r.any).length,
    };
  }, [repositories, scans]);

  const wanted = attention.filter((r) => r.result?.secrets_found > 0).slice(0, MAX_BREAKDOWNS).map((r) => r.result.id).join();
  useEffect(() => {
    let cancelled = false;
    wanted.split(",").filter(Boolean).forEach(async (id) => {
      try {
        const { data } = await api.get(`/scans/${id}/details`);
        if (!cancelled) setBreakdowns((current) => ({ ...current, [id]: data.summary }));
      } catch { /* The row still shows its total. */ }
    });
    return () => { cancelled = true; };
  }, [wanted]);

  if (repositories.length === 0) {
    return (
      <section className="max-w-2xl py-6">
        <h1 className="gk-title">Bring in your repositories</h1>
        <p className="mt-3 text-gk-haze">GitKeeper reads the list from your GitHub account. Nothing is scanned until you ask for it.</p>
        <button type="button" onClick={onSync} disabled={syncing} className="gk-button gk-button-primary mt-7">
          {syncing ? "Syncing…" : "Sync from GitHub"}
        </button>
      </section>
    );
  }

  if (scans.length === 0) {
    return (
      <section className="max-w-2xl py-6">
        <h1 className="gk-title">Run your first scan</h1>
        <p className="mt-3 text-gk-haze">You have {plural(repositories.length, "repository", "repositories")} synced and none scanned. Pick one to start.</p>
        <Link to="/dashboard/repositories" className="gk-button gk-button-primary mt-7">Choose a repository</Link>
      </section>
    );
  }

  return (
    <>
      <h1 className="gk-title">
        {total > 0
          ? `${plural(total, "secret")} in ${plural(leaking, "repository", "repositories")}`
          : unresolved > 0
            ? `${plural(unresolved, "repository", "repositories")} couldn't be fully checked`
            : "No secrets in your latest scans"}
      </h1>
      <p className="mt-3 max-w-2xl text-gk-haze">
        From the latest finished scan of each repository.{" "}
        {plural(stats.total_scans, "scan")} so far, covering {plural(stats.total_files_scanned, "file")}.
      </p>

      {attention.length > 0 && (
        <section className="mt-12">
          <h2 className="gk-subtitle">Needs attention</h2>
          <ul className="mt-4 border-t border-gk-line">
            {attention.map(({ repo, any, result }) => {
              const shown = result?.secrets_found > 0 ? result : any;
              const summary = breakdowns[shown.id];
              return (
                <li key={repo.id} className="grid items-center gap-x-6 gap-y-3 border-b border-gk-line py-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.5fr)_16rem]">
                  <div className="min-w-0">
                    <Link to={`/repository/${repo.id}`} className="gk-focus block truncate rounded text-lg font-semibold text-gk-fog hover:text-cyan-300" title={repo.full_name}>
                      {repo.full_name}
                    </Link>
                    <p className="text-sm text-gk-haze">
                      Scanned {formatAgo(shown.started_at)}
                      {any.status === "failed" && shown !== any && ". A newer scan failed"}
                      {any.status === "incomplete" && shown !== any && ". A newer scan didn't check every file"}
                    </p>
                  </div>
                  <div>
                    <ScanResult scan={shown} />
                    {summary && (
                      <p className="flex flex-wrap gap-x-4 text-sm">
                        {SEVERITIES.filter((s) => summary[`${s}_count`] > 0).map((s) => (
                          <span key={s} data-severity={s} className="text-[color:var(--severity)]">{summary[`${s}_count`]} {s}</span>
                        ))}
                      </p>
                    )}
                    {shown.status !== "completed" && shown.error_message && <p className="break-words text-sm text-gk-haze">{shown.error_message}</p>}
                  </div>
                  <div className="flex gap-2 md:justify-end">
                    {shown.status !== "failed" && (
                      <Link to={`/scan/${shown.id}`} className="gk-button gk-button-small gk-button-primary">{shown.secrets_found > 0 ? "View findings" : "View scan"}</Link>
                    )}
                    <ScanButton scanning={scanning.has(repo.id)} onClick={() => onScan(repo.id)}>Scan again</ScanButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-14">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="gk-subtitle">Recent scans</h2>
          <Link to="/dashboard/scans" className="gk-link text-[0.9375rem]">See all scans</Link>
        </div>
        <ScanList scans={scans.slice(0, 5)} />
      </section>

      {unscanned > 0 && (
        <p className="mt-8 text-gk-haze">
          {plural(unscanned, "repository has", "repositories have")} never been scanned.{" "}
          <Link to="/dashboard/repositories" className="gk-link">Choose what to scan</Link>
        </p>
      )}
    </>
  );
};

export default Overview;
