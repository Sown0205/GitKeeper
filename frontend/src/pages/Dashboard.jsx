import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Folder, Search, RefreshCw, Play, BarChart3, ChevronRight, Loader2
} from "lucide-react";
import api from "@/lib/api";
import Header from "@/components/layout/Header";

const Dashboard = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState('overview');
  const [repositories, setRepositories] = useState([]);
  const [scans, setScans] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedRepos, setSelectedRepos] = useState(new Set());
  const [syncing, setSyncing] = useState(false);
  const [scanning, setScanning] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [reposRes, scansRes, statsRes] = await Promise.all([
          api.get('/repositories'),
          api.get('/scans'),
          api.get('/dashboard/stats')
        ]);
        setRepositories(reposRes.data);
        setScans(scansRes.data);
        setStats(statsRes.data);
        setSelectedRepos(new Set(reposRes.data.filter(r => r.selected).map(r => r.id)));
      } catch (e) { toast.error('Failed to load data'); }
    };
    fetchData();
  }, []);

  const syncRepositories = async () => {
    setSyncing(true);
    try {
      await api.post('/repositories/sync');
      const res = await api.get('/repositories');
      setRepositories(res.data);
      toast.success('Repositories synced!');
    } catch (e) { toast.error('Sync failed'); }
    finally { setSyncing(false); }
  };

  const toggleRepoSelection = (id) => {
    const newSelection = new Set(selectedRepos);
    if (newSelection.has(id)) newSelection.delete(id);
    else newSelection.add(id);
    setSelectedRepos(newSelection);
  };

  const saveSelection = async () => {
    try {
      await api.post('/repositories/select', { repository_ids: Array.from(selectedRepos) });
      toast.success('Selection saved!');
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to save selection'); }
  };

  const startScan = async (repoId) => {
    setScanning(repoId);
    try {
      const result = await api.post(`/scan/${repoId}`);
      toast.success(`Scan complete: ${result.data.secrets_found} secrets found`);
      const scansRes = await api.get('/scans');
      setScans(scansRes.data);
    } catch (e) { toast.error(e.response?.data?.detail || 'Scan failed'); }
    finally { setScanning(null); }
  };

  return (
    <div className="min-h-screen bg-black">
      <div className="scanlines pointer-events-none" />
      <Header user={user} onLogout={onLogout} />
      <div className="container mx-auto px-20 py-8">
        <div className="flex gap-2 mb-8 border-b border-cyan-400/20 pb-4">
          {[{ id: 'overview', label: 'Dashboard', icon: BarChart3 }, { id: 'repositories', label: 'Repositories', icon: Folder }, { id: 'scans', label: 'Scan History', icon: Search }].map(({ id, label, icon: Icon }) => (
            <Button key={id} variant="ghost" onClick={() => setActiveView(id)} className={activeView === id ? 'bg-cyan-400/20 text-cyan-400 border border-cyan-400/50' : 'text-gray-500 hover:text-cyan-400'} data-testid={`tab-${id}`}><Icon className="h-4 w-4 mr-2" />{label}</Button>
          ))}
        </div>

        {activeView === 'overview' && stats && (
          <div className="space-y-8">
            <div className="grid md:grid-cols-4 gap-4">
              {[{ label: 'Repositories', value: stats.total_repositories, color: 'cyan' }, { label: 'Total Scans', value: stats.total_scans, color: 'green' }, { label: 'Files Scanned', value: stats.total_files_scanned, color: 'yellow' }, { label: 'Secrets Found', value: stats.total_secrets_found, color: 'red' }].map((s) => (
                <Card key={s.label} className="bg-black border border-gray-800"><CardContent className="py-6"><div className={`text-${s.color}-400 text-sm`}>{s.label}</div><div className={`text-4xl font-bold text-${s.color}-400`}>{s.value}</div></CardContent></Card>
              ))}
            </div>
            <Card className="bg-black border border-gray-800">
              <CardHeader><CardTitle className="text-white">Recent Scans</CardTitle></CardHeader>
              <CardContent>
                {scans.length === 0 ? <p className="text-gray-500">No scans yet</p> : scans.slice(0, 5).map((scan) => (
                  <div key={scan.id} className="flex items-center justify-between p-4 bg-gray-900/50 border border-gray-800 rounded mb-5 cursor-pointer hover:border-cyan-400/30" onClick={() => navigate(`/scan/${scan.id}`)} data-testid={`scan-${scan.id}`}>
                    <div><p className="text-cyan-400">{scan.repository_name}</p><p className="text-gray-600 text-sm">{new Date(scan.started_at).toLocaleString()}</p></div>
                    <Badge className={scan.secrets_found > 0 ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}>{scan.secrets_found} secrets</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {activeView === 'repositories' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div><h2 className="text-2xl font-bold text-cyan-400">Repositories</h2><p className="text-gray-600 text-sm">Select targets for scanning</p></div>
              <div className="flex gap-2">
                <Button onClick={syncRepositories} disabled={syncing} variant="outline" className="border-cyan-400/50 text-cyan-400 bg-transparent" data-testid="sync-repos-btn">{syncing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}Sync</Button>
                <Button onClick={saveSelection} className="bg-cyan-400 text-black" data-testid="save-selection-btn">Save</Button>
              </div>
            </div>
            {repositories.map((repo) => (
              <Card key={repo.id} className="bg-black border border-gray-800 hover:border-cyan-400/30">
                <CardContent className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Checkbox checked={selectedRepos.has(repo.id)} onCheckedChange={() => toggleRepoSelection(repo.id)} className="border-cyan-400" />
                    <div onClick={() => navigate(`/repository/${repo.id}`)} className="cursor-pointer">
                      <p className="text-cyan-400 hover:underline">{repo.full_name}</p>
                      <p className="text-gray-600 text-sm">{repo.description || 'No description'}</p>
                    </div>
                  </div>
                  <Button onClick={() => startScan(repo.id)} disabled={scanning === repo.id} className="bg-transparent border border-green-400/50 text-green-400 hover:bg-green-400 hover:text-black" data-testid={`scan-repo-${repo.id}`}>
                    {scanning === repo.id ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}Scan
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeView === 'scans' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-cyan-400">Scan History</h2>
            {scans.map((scan) => (
              <Card key={scan.id} className="bg-black border border-gray-800 hover:border-cyan-400/30 cursor-pointer" onClick={() => navigate(`/scan/${scan.id}`)}>
                <CardContent className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`h-3 w-3 rounded-full ${scan.status === 'completed' ? 'bg-green-500' : scan.status === 'failed' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                    <div><p className="text-cyan-400">{scan.repository_name}</p><p className="text-gray-600 text-sm">{new Date(scan.started_at).toLocaleString()} • {scan.files_scanned} files</p></div>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge className={scan.secrets_found > 0 ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}>{scan.secrets_found} found</Badge>
                    <ChevronRight className="h-5 w-5 text-gray-600" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
