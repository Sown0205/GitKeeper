import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle, Terminal, Bug, FileCode } from "lucide-react";
import api from "@/lib/api";
import Header from "@/components/layout/Header";
import { SeverityBadge, getSecretTypeLabel } from "@/components/common/SeverityBadge";

const ScanDetail = ({ user, onLogout }) => {
  const { scanId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('severity');

  useEffect(() => {
    api.get(`/scans/${scanId}/details`)
      .then(r => setData(r.data))
      .catch(() => { toast.error('Failed'); navigate('/dashboard'); })
      .finally(() => setLoading(false));
  }, [scanId, navigate]);

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center flex-col gap-5">
      <Terminal className="h-12 w-12 animate-pulse text-cyan-400" />
      <p className="text-cyan-400 animate-pulse">Gathering scan results...</p>
    </div>
  );

  const { scan, repository, summary, findings_by_severity, findings_by_type } = data;

  return (
    <div className="min-h-screen bg-black">
      <div className="scanlines pointer-events-none" />
      <Header user={user} onLogout={onLogout} />
      <div className="container mx-auto px-20 py-8">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" onClick={() => navigate(-1)} className="text-gray-500 hover:text-cyan-400"><ArrowLeft className="h-5 w-5" /></Button>
          <div><h1 className="text-2xl font-bold text-white">Scan Results</h1><p className="text-gray-500">{repository.full_name} • {new Date(scan.started_at).toLocaleString()}</p></div>
        </div>
        <div className="grid md:grid-cols-5 gap-4 mb-8">
          <Card className="bg-black border border-gray-800"><CardContent className="py-4 text-center"><div className="text-gray-500 text-sm">Files</div><div className="text-2xl font-bold text-cyan-400">{scan.files_scanned}</div></CardContent></Card>
          <Card className="bg-black border border-red-500/30"><CardContent className="py-4 text-center"><div className="text-gray-500 text-sm">Critical</div><div className="text-2xl font-bold text-red-400">{summary.critical_count}</div></CardContent></Card>
          <Card className="bg-black border border-orange-500/30"><CardContent className="py-4 text-center"><div className="text-gray-500 text-sm">High</div><div className="text-2xl font-bold text-orange-400">{summary.high_count}</div></CardContent></Card>
          <Card className="bg-black border border-yellow-500/30"><CardContent className="py-4 text-center"><div className="text-gray-500 text-sm">Medium</div><div className="text-2xl font-bold text-yellow-400">{summary.medium_count}</div></CardContent></Card>
          <Card className="bg-black border border-blue-500/30"><CardContent className="py-4 text-center"><div className="text-gray-500 text-sm">Low</div><div className="text-2xl font-bold text-blue-400">{summary.low_count}</div></CardContent></Card>
        </div>

        {summary.total_findings === 0 ? (
          <Card className="bg-black border border-green-500/30"><CardContent className="py-12 text-center"><CheckCircle className="h-16 w-16 text-green-400 mx-auto mb-4" /><h3 className="text-2xl font-bold text-green-400">All Clear!</h3></CardContent></Card>
        ) : (
          <>
            <div className="flex gap-2 mb-6">
              <Button variant="ghost" onClick={() => setActiveTab('severity')} className={activeTab === 'severity' ? 'bg-cyan-400/20 text-cyan-400 border border-cyan-400/50' : 'text-gray-500'}>By Severity</Button>
              <Button variant="ghost" onClick={() => setActiveTab('type')} className={activeTab === 'type' ? 'bg-cyan-400/20 text-cyan-400 border border-cyan-400/50' : 'text-gray-500'}>By Type</Button>
            </div>
            {activeTab === 'severity' && ['critical', 'high', 'medium', 'low'].map(sev => findings_by_severity[sev]?.length > 0 && (
              <Card key={sev} className="bg-black border border-gray-800 mb-4">
                <CardHeader><CardTitle className="flex items-center gap-2"><SeverityBadge severity={sev} /><span className="text-white capitalize">{sev} ({findings_by_severity[sev].length})</span></CardTitle></CardHeader>
                <CardContent>
                  {findings_by_severity[sev].map((f) => (
                    <div key={f.id} className="p-4 bg-gray-900/50 rounded border border-gray-800 mb-5">
                      <div className="flex items-center gap-2 mb-2"><Bug className="h-4 w-4 text-cyan-400" /><span className="text-white">{getSecretTypeLabel(f.secret_type)}</span></div>
                      <p className="text-gray-500 text-sm mb-2"><FileCode className="h-4 w-4 inline mr-1" />{f.file_path}:{f.line_number}</p>
                      <code className="block bg-black p-3 rounded text-red-400 text-sm font-mono">{f.masked_secret}</code>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
            {activeTab === 'type' && Object.entries(findings_by_type).map(([type, findings]) => (
              <Card key={type} className="bg-black border border-gray-800 mb-4">
                <CardHeader><CardTitle className="flex justify-between"><span className="text-white">{getSecretTypeLabel(type)}</span><Badge className="bg-cyan-400/20 text-cyan-400">{findings.length}</Badge></CardTitle></CardHeader>
                <CardContent>
                  {findings.map((f) => (
                    <div key={f.id} className="p-4 bg-gray-900/50 rounded border border-gray-800 mb-5">
                      <div className="flex justify-between mb-2"><p className="text-gray-400 text-sm"><FileCode className="h-4 w-4 inline mr-1" />{f.file_path}:{f.line_number}</p><SeverityBadge severity={f.severity} /></div>
                      <code className="block bg-black p-3 rounded text-red-400 text-sm font-mono">{f.masked_secret}</code>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export default ScanDetail;
