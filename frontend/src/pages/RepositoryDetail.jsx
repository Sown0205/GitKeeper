import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import AppPage, { LoadError, Loading } from "@/components/layout/AppPage";
import ScanButton from "@/components/scans/ScanButton";
import ScanList from "@/components/scans/ScanList";
import { describeResult, formatAgo, isFinished, plural, withChanges } from "@/lib/scans";

const headline = (scans) => {
  const latest = scans.find(isFinished);
  if (!latest) return "No finished scans yet";
  if (latest.status === "incomplete") {
    const found = latest.secrets_found === 0 ? "" : `${plural(latest.secrets_found, "secret")} so far. `;
    return `${found}The latest scan didn't check every file, ${formatAgo(latest.started_at)}`;
  }
  const result = latest.secrets_found === 0 ? "No secrets" : plural(latest.secrets_found, "secret");
  return `${result} in the latest scan, ${formatAgo(latest.started_at)}`;
};

const RepositoryDetail = ({ user, onLogout }) => {
  const { repoId } = useParams();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response = await api.get(`/repositories/${repoId}`);
      setData(response.data);
    } catch {
      setFailed(true);
    }
  }, [repoId]);

  useEffect(() => { setData(null); load(); }, [load]);

  const startScan = async () => {
    setScanning(true);
    try {
      const { data: result } = await api.post(`/scan/${repoId}`);
      const text = describeResult(result);
      const notify = result.status === "incomplete" ? toast.warning : toast.success;
      notify(text[0].toUpperCase() + text.slice(1));
    } catch (e) {
      toast.error(e.response?.data?.detail || "The scan didn't finish. Try again.");
    }
    await load();
    setScanning(false);
  };

  if (!data) {
    return (
      <AppPage user={user} onLogout={onLogout}>
        {failed
          ? <LoadError onRetry={load}>Couldn't load this repository.</LoadError>
          : <Loading>Loading repository</Loading>}
      </AppPage>
    );
  }

  const { repository, stats, scan_history: history } = data;
  const facts = [
    { label: "Branch scanned", value: <code>{repository.default_branch}</code> },
    { label: "Visibility", value: repository.private ? "Private" : "Public" },
    { label: "Scan on push", value: repository.has_webhook ? "On" : <Link to="/settings" className="gk-link">Off, set up</Link> },
    { label: "Scans so far", value: stats.total_scans.toLocaleString() },
  ];

  return (
    <AppPage user={user} onLogout={onLogout}>
      <Link to="/dashboard/repositories" className="gk-link text-[0.9375rem]">All repositories</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0 max-w-3xl">
          <h1 className="gk-title">{repository.full_name}</h1>
          {repository.description && <p className="mt-3 text-gk-haze">{repository.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`https://github.com/${repository.full_name}`} target="_blank" rel="noopener noreferrer" className="gk-button gk-button-quiet gk-button-small">
            Open on GitHub <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <ScanButton primary scanning={scanning} onClick={startScan} data-testid="run-scan-btn">Scan now</ScanButton>
        </div>
      </div>

      <dl className="mt-9 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-gk-line py-5 md:grid-cols-4">
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-gk-haze">{label}</dt>
            <dd className="mt-0.5 truncate">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-12">
        <h2 className="gk-subtitle">{headline(history)}</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-gk-haze">Run a scan to check every file on <code>{repository.default_branch}</code>.</p>
        ) : (
          <>
            <div className="mt-5"><ScanList scans={withChanges(history)} showRepository={false} /></div>
            {stats.total_scans > history.length && <p className="mt-4 text-sm text-gk-haze">Showing the last {history.length} of {stats.total_scans} scans.</p>}
          </>
        )}
      </section>
    </AppPage>
  );
};

export default RepositoryDetail;
