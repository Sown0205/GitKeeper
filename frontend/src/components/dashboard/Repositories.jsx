import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { Checkbox } from "@/components/ui/checkbox";
import ScanButton from "@/components/scans/ScanButton";
import { ScanResult } from "@/components/scans/ScanList";
import { getPlan } from "@/lib/plans";
import { formatAgo, latestByRepository } from "@/lib/scans";

const Repositories = ({ user, repositories, scans, scanning, onScan, onSync, syncing, onSelectionSaved }) => {
  const saved = useMemo(() => new Set(repositories.filter((r) => r.selected).map((r) => r.id)), [repositories]);
  const [changes, setChanges] = useState({});
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const latest = useMemo(() => latestByRepository(scans), [scans]);

  const isSelected = (id) => changes[id] ?? saved.has(id);
  const selected = repositories.filter((r) => isSelected(r.id)).map((r) => r.id);
  const changed = repositories.some((r) => isSelected(r.id) !== saved.has(r.id));
  const plan = getPlan(user.tier);
  const overLimit = selected.length > plan.maxRepos;

  const needle = query.trim().toLowerCase();
  const visible = repositories.filter((r) =>
    `${r.full_name} ${r.description ?? ""}`.toLowerCase().includes(needle));

  const save = async () => {
    setSaving(true);
    try {
      await api.post("/repositories/select", { repository_ids: selected });
      onSelectionSaved(selected);
      setChanges({});
      toast.success("Selection saved");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Couldn't save your selection. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <h1 className="gk-title">Repositories</h1>
          <p className="mt-2 text-gk-haze">
            {selected.length}{plan.maxRepos === Infinity ? "" : ` of ${plan.maxRepos}`} selected on the {plan.name} plan
          </p>
        </div>
        <button type="button" onClick={onSync} disabled={syncing} className="gk-button gk-button-quiet gk-button-small" data-testid="sync-repos-btn">
          {syncing && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {syncing ? "Syncing…" : "Sync from GitHub"}
        </button>
      </div>

      {repositories.length === 0 ? (
        <p className="mt-12 text-gk-haze">No repositories yet. Sync from GitHub to bring them in.</p>
      ) : (
        <>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a repository"
            aria-label="Find a repository"
            className="gk-input mt-8 max-w-md"
          />
          {visible.length === 0 && <p className="mt-10 text-gk-haze">No repository matches "{query.trim()}".</p>}
          <ul className="mt-6">
            {visible.map((repo) => {
              const scan = latest[repo.id]?.any;
              return (
                <li key={repo.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 border-t border-gk-line py-4 md:grid-cols-[auto_minmax(0,1fr)_11rem_7.5rem]">
                  <label className="-m-3 flex p-3">
                    <Checkbox
                      checked={isSelected(repo.id)}
                      onCheckedChange={(value) => setChanges({ ...changes, [repo.id]: value === true })}
                      aria-label={`Select ${repo.full_name}`}
                      className="h-5 w-5 rounded border-[#5b7a83] shadow-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    />
                  </label>
                  <div className="min-w-0">
                    <p className="flex items-baseline gap-3">
                      <Link to={`/repository/${repo.id}`} title={repo.full_name} className="gk-focus truncate rounded font-semibold text-gk-fog hover:text-cyan-300">
                        {repo.full_name}
                      </Link>
                      {repo.private && <span className="shrink-0 text-sm text-gk-haze">Private</span>}
                    </p>
                    {repo.description && <p className="truncate text-sm text-gk-haze" title={repo.description}>{repo.description}</p>}
                  </div>
                  <div className="col-start-2 flex items-center justify-between gap-4 md:contents">
                    <div className="text-[0.9375rem]">
                      <ScanResult scan={scan} />
                      {scan && <p className="text-sm text-gk-haze">{formatAgo(scan.started_at)}</p>}
                    </div>
                    <div className="md:text-right">
                      <ScanButton
                        scanning={scanning.has(repo.id)}
                        onClick={() => onScan(repo.id)}
                        aria-label={`Scan ${repo.full_name}`}
                        data-testid={`scan-repo-${repo.id}`}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {changed && (
        <div className="sticky bottom-4 z-10 mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#35535c] bg-gk-panel p-4 shadow-[0_12px_32px_rgb(0_0_0/0.55)]">
          <p role="status">
            {overLimit
              ? <>The {plan.name} plan allows {plan.maxRepos} repositories, and you've selected {selected.length}. <Link to="/pricing" className="gk-link">See plans</Link></>
              : "You've changed which repositories are selected."}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setChanges({})} className="gk-button gk-button-quiet gk-button-small">Undo</button>
            <button type="button" onClick={save} disabled={saving || overLimit} className="gk-button gk-button-primary gk-button-small" data-testid="save-selection-btn">
              {saving ? "Saving…" : "Save selection"}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default Repositories;
