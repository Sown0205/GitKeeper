import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import api from "@/lib/api";
import AppPage, { LoadError, Loading } from "@/components/layout/AppPage";
import Overview from "@/components/dashboard/Overview";
import Repositories from "@/components/dashboard/Repositories";
import Scans from "@/components/dashboard/Scans";
import { describeResult, plural } from "@/lib/scans";

const VIEWS = { overview: Overview, repositories: Repositories, scans: Scans };

const Dashboard = ({ user, onLogout }) => {
  const { view = "overview" } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [scanning, setScanning] = useState(new Set());

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [repositories, scans, stats] = await Promise.all([
        api.get("/repositories"),
        api.get("/scans"),
        api.get("/dashboard/stats"),
      ]);
      setData({ repositories: repositories.data, scans: scans.data, stats: stats.data });
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const syncRepositories = async () => {
    setSyncing(true);
    try {
      await api.post("/repositories/sync");
      const { data: repositories } = await api.get("/repositories");
      setData((current) => ({ ...current, repositories }));
      toast.success(`${plural(repositories.length, "repository", "repositories")} synced`);
    } catch {
      toast.error("Couldn't sync with GitHub. Try again in a minute.");
    } finally {
      setSyncing(false);
    }
  };

  const startScan = async (repoId) => {
    setScanning((current) => new Set(current).add(repoId));
    let result = null;
    try {
      ({ data: result } = await api.post(`/scan/${repoId}`));
      const name = data.repositories.find((r) => r.id === repoId).name;
      const notify = result.status === "incomplete" ? toast.warning : toast.success;
      notify(`${name}: ${describeResult(result)}`, {
        action: { label: "View", onClick: () => navigate(`/scan/${result.scan_id}`) },
      });
    } catch (e) {
      toast.error(e.response?.data?.detail || "The scan didn't finish. Try again.");
    }
    try {
      // Failed scans are recorded too, so refresh either way.
      const [scans, stats] = await Promise.all([api.get("/scans"), api.get("/dashboard/stats")]);
      setData((current) => ({ ...current, scans: scans.data, stats: stats.data }));
    } catch {
      toast.error("Couldn't refresh your scans. Reload the page to see the latest.");
    }
    setScanning((current) => {
      const next = new Set(current);
      next.delete(repoId);
      return next;
    });
  };

  const markSelected = (ids) => setData((current) => ({
    ...current,
    repositories: current.repositories.map((r) => ({ ...r, selected: ids.includes(r.id) })),
  }));

  const View = VIEWS[view];
  if (!View) return <Navigate to="/dashboard" replace />;

  return (
    <AppPage user={user} onLogout={onLogout}>
      {data ? (
        <View
          user={user}
          {...data}
          scanning={scanning}
          syncing={syncing}
          onScan={startScan}
          onSync={syncRepositories}
          onSelectionSaved={markSelected}
        />
      ) : failed ? (
        <LoadError onRetry={load}>Couldn't load your repositories and scans.</LoadError>
      ) : (
        <Loading>Loading your repositories and scans</Loading>
      )}
    </AppPage>
  );
};

export default Dashboard;
