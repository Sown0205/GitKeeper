import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Play, Loader2, Terminal, GitBranch } from "lucide-react";
import api from "@/lib/api";
import Header from "@/components/layout/Header";

const RepositoryDetail = ({ user, onLogout }) => {
  const { repoId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    api.get(`/repositories/${repoId}`)
      .then(r => setData(r.data))
      .catch(() => { toast.error('Failed'); navigate('/dashboard'); })
      .finally(() => setLoading(false));
  }, [repoId, navigate]);

  const startScan = async () => {
    setScanning(true);
    try {
      await api.post(`/scan/${repoId}`);
      toast.success('Scan complete!');
      const r = await api.get(`/repositories/${repoId}`);
      setData(r.data);
    } catch {
      toast.error('Scan failed');
    } finally {
      setScanning(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center flex-col gap-5">
      <Terminal className="h-12 w-12 animate-pulse text-cyan-400" />
      <p className="text-cyan-400 animate-pulse">Gathering current repo information...</p>
    </div>
  ); 

  const { repository, stats, scan_history } = data;

  return (
    <div className="min-h-screen bg-black">
      <div className="scanlines pointer-events-none" />
      <Header user={user} onLogout={onLogout} />
      <div className="container mx-auto px-20 py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate('/dashboard')} className="text-gray-500 hover:text-cyan-400"><ArrowLeft className="h-5 w-5" /></Button>
            <div><h1 className="text-2xl font-bold text-white">{repository.full_name}</h1><p className="text-gray-500">{repository.description || 'No description'}</p></div>
          </div>
          <Button onClick={startScan} disabled={scanning} className="bg-cyan-400 text-black" data-testid="run-scan-btn">{scanning ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}Run Scan</Button>
        </div>
        <div className="grid md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-black border border-gray-800"><CardContent className="py-4"><div className="text-gray-500 text-sm">Scans</div><div className="text-3xl font-bold text-cyan-400">{stats.total_scans}</div></CardContent></Card>
          <Card className="bg-black border border-gray-800"><CardContent className="py-4"><div className="text-gray-500 text-sm">Files</div><div className="text-3xl font-bold text-yellow-400">{stats.total_files_scanned}</div></CardContent></Card>
          <Card className="bg-black border border-gray-800"><CardContent className="py-4"><div className="text-gray-500 text-sm">Secrets</div><div className="text-3xl font-bold text-red-400">{stats.total_secrets_found}</div></CardContent></Card>
          <Card className="bg-black border border-gray-800"><CardContent className="py-4"><div className="text-gray-500 text-sm">Branch</div><div className="text-xl font-bold text-green-400 flex items-center gap-2"><GitBranch className="h-5 w-5" />{repository.default_branch}</div></CardContent></Card>
        </div>
        <Card className="bg-black border border-gray-800">
          <CardHeader><CardTitle className="text-white">Scan History</CardTitle></CardHeader>
          <CardContent>
            {scan_history.length === 0 ? <p className="text-gray-500">No scans yet</p> : scan_history.map((scan) => (
              <div key={scan.id} className="flex items-center justify-between p-4 bg-gray-900/50 border border-gray-800 rounded mb-5 cursor-pointer hover:border-cyan-400/30" onClick={() => navigate(`/scan/${scan.id}`)}>
                <div><p className="text-white">{new Date(scan.started_at).toLocaleString()}</p><p className="text-gray-500 text-sm">{scan.files_scanned} files</p></div>
                <Badge className={scan.secrets_found > 0 ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}>{scan.secrets_found} secrets</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RepositoryDetail;
