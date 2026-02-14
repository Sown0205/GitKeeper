import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft, Trash2, Loader2, Terminal, Zap, Webhook, Calendar, Mail, Send, CreditCard
} from "lucide-react";
import api from "@/lib/api";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import Header from "@/components/layout/Header";

const SettingsPage = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [webhooks, setWebhooks] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [repositories, setRepositories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [scheduleType, setScheduleType] = useState('daily');
  const [scheduleHour, setScheduleHour] = useState('0');
  const [scheduleDay, setScheduleDay] = useState('0');
  const [testingEmail, setTestingEmail] = useState(false);
  const [creatingWebhook, setCreatingWebhook] = useState(false);
  const [webhookDialogOpen, setWebhookDialogOpen] = useState(false);
  const [deleteWebhookId, setDeleteWebhookId] = useState(null);
  const [deletingWebhook, setDeletingWebhook] = useState(false);

  const [creatingSchedule, setCreatingSchedule] = useState(false);
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [deleteScheduleId, setDeleteScheduleId] = useState(null);
  const [deletingSchedule, setDeletingSchedule] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [webhooksRes, schedulesRes, reposRes] = await Promise.all([
          api.get('/webhooks'),
          api.get('/scheduled-scans'),
          api.get('/repositories')
        ]);
        setWebhooks(webhooksRes.data);
        setSchedules(schedulesRes.data);
        setRepositories(reposRes.data);
      } catch (e) { toast.error('Failed to load settings'); }
      finally { setLoading(false); }
    };
    fetchData();
  }, []);

  const setupWebhook = async () => {
    if (!selectedRepo) { toast.error('Select a repository'); return; }
    setCreatingWebhook(true);
    try {
      await api.post('/webhooks/setup', { repository_id: selectedRepo });
      toast.success('Webhook created!');
      const res = await api.get('/webhooks');
      setWebhooks(res.data);
      setWebhookDialogOpen(false);
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to create webhook'); }
    finally { setCreatingWebhook(false); }
  };

  const deleteWebhook = async (id) => {
    setDeletingWebhook(true);
    try {
      await api.delete(`/webhooks/${id}`);
      toast.success('Webhook deleted');
      setWebhooks(webhooks.filter(w => w.id !== id));
      setDeleteWebhookId(null);
    } catch { toast.error('Failed to delete'); }
    finally { setDeletingWebhook(false); }
  };

  const createSchedule = async () => {
    if (!selectedRepo) { toast.error('Select a repository'); return; }
    setCreatingSchedule(true);
    try {
      await api.post('/scheduled-scans', {
        repository_id: selectedRepo,
        schedule_type: scheduleType,
        schedule_hour: parseInt(scheduleHour),
        schedule_day: scheduleType !== 'daily' ? parseInt(scheduleDay) : null
      });
      toast.success('Schedule created!');
      const res = await api.get('/scheduled-scans');
      setSchedules(res.data);
      setScheduleDialogOpen(false);
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to create schedule'); }
    finally { setCreatingSchedule(false); }
  };

  const deleteSchedule = async (id) => {
    setDeletingSchedule(true);
    try {
      await api.delete(`/scheduled-scans/${id}`);
      toast.success('Schedule deleted');
      setSchedules(schedules.filter(s => s.id !== id));
      setDeleteScheduleId(null);
    } catch { toast.error('Failed to delete'); }
    finally { setDeletingSchedule(false); }
  };

  const testEmail = async () => {
    setTestingEmail(true);
    try {
      await api.post('/test-email');
      toast.success('Test email sent! Check your inbox.');
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to send test email'); }
    finally { setTestingEmail(false); }
  };

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center flex-col gap-5">
      <Terminal className="h-12 w-12 animate-pulse text-cyan-400" />
      <p className="text-cyan-400 animate-pulse">Fetch current settings...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-black">
      <div className="scanlines pointer-events-none" />
      <Header user={user} onLogout={onLogout} />
      <div className="container mx-auto px-20 py-8">
        <Button variant="ghost" onClick={() => navigate('/dashboard')} className="text-gray-500 hover:text-cyan-400 mb-6"><ArrowLeft className="h-5 w-5 mr-2" /> Back</Button>
        <h1 className="text-3xl font-bold text-white mb-8">Settings</h1>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Webhooks */}
          <Card className="bg-black border border-gray-800">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-cyan-400 flex items-center gap-2"><Webhook className="h-5 w-5" /> GitHub Webhooks</CardTitle>
                  <CardDescription className="text-gray-500">Auto-scan on push events</CardDescription>
                </div>
                <Badge className="bg-gray-700 text-gray-300">{user.tier === 'free' ? '1 max' : user.tier === 'pro' ? '3 max' : 'Unlimited'}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Select value={selectedRepo} onValueChange={setSelectedRepo}>
                  <SelectTrigger className="bg-gray-900 border-gray-700 text-white"><SelectValue placeholder="Select repository" /></SelectTrigger>
                  <SelectContent className="bg-gray-900 border-gray-700">
                    {repositories.map(r => <SelectItem key={r.id} value={r.id} className="text-white">{r.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <AlertDialog open={webhookDialogOpen} onOpenChange={setWebhookDialogOpen}>
                  <AlertDialogTrigger asChild>
                    <Button onClick={() => setWebhookDialogOpen(true)} className="bg-cyan-400 text-black"><Webhook className="h-4 w-4" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Create webhook?</AlertDialogTitle>
                      <AlertDialogDescription>Set up a GitHub webhook for the selected repository to auto-trigger scans.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="flex gap-2 mt-4 justify-end">
                      <AlertDialogCancel disabled={creatingWebhook}>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => setupWebhook()} disabled={creatingWebhook} className={creatingWebhook ? 'opacity-75 cursor-not-allowed' : ''}>
                        {creatingWebhook ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Creating...
                          </>
                        ) : 'Create'}
                      </AlertDialogAction>
                    </div>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              {webhooks.map(w => (
                <div key={w.id} className="flex items-center justify-between p-3 bg-gray-900/50 rounded border border-gray-800">
                  <span className="text-cyan-400">{w.repository_name}</span>
                  <>
                    <AlertDialog open={deleteWebhookId === w.id} onOpenChange={(open) => { if (open) setDeleteWebhookId(w.id); else setDeleteWebhookId(null); }}>
                      <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteWebhookId(w.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></Button>
                        </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete webhook?</AlertDialogTitle>
                          <AlertDialogDescription>Remove the webhook for {w.repository_name}. This cannot be undone.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <div className="flex gap-2 mt-4 justify-end">
                          <AlertDialogCancel disabled={deletingWebhook && deleteWebhookId === w.id}>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteWebhook(w.id)} disabled={deletingWebhook && deleteWebhookId === w.id} className={deletingWebhook && deleteWebhookId === w.id ? 'opacity-75 cursor-not-allowed' : ''}>
                            {deletingWebhook && deleteWebhookId === w.id ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Deleting...
                              </>
                            ) : 'Delete'}
                          </AlertDialogAction>
                        </div>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Scheduled Scans */}
          <Card className="bg-black border border-gray-800">
            <CardHeader><CardTitle className="text-cyan-400 flex items-center gap-2"><Calendar className="h-5 w-5" /> Scheduled Scans</CardTitle><CardDescription className="text-gray-500">Automate recurring scans</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <Select value={scheduleType} onValueChange={setScheduleType}>
                <SelectTrigger className="bg-gray-900 border-gray-700 text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-gray-900 border-gray-700">
                  <SelectItem value="daily" className="text-white">Daily</SelectItem>
                  <SelectItem value="weekly" className="text-white">Weekly</SelectItem>
                  <SelectItem value="monthly" className="text-white">Monthly</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Select value={scheduleHour} onValueChange={setScheduleHour}>
                  <SelectTrigger className="bg-gray-900 border-gray-700 text-white"><SelectValue placeholder="Hour" /></SelectTrigger>
                  <SelectContent className="bg-gray-900 border-gray-700">
                    {[...Array(24)].map((_, i) => <SelectItem key={i} value={String(i)} className="text-white">{i}:00 UTC</SelectItem>)}
                  </SelectContent>
                </Select>
                <AlertDialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
                  <AlertDialogTrigger asChild>
                    <Button onClick={() => setScheduleDialogOpen(true)} className="bg-cyan-400 text-black"><Calendar className="h-4 w-4" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Create scheduled scan?</AlertDialogTitle>
                      <AlertDialogDescription>Create a {scheduleType} scan for the selected repository at {scheduleHour}:00 UTC.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="flex gap-2 mt-4 justify-end">
                      <AlertDialogCancel disabled={creatingSchedule}>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => createSchedule()} disabled={creatingSchedule} className={creatingSchedule ? 'opacity-75 cursor-not-allowed' : ''}>
                        {creatingSchedule ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Creating...
                          </>
                        ) : 'Create'}
                      </AlertDialogAction>
                    </div>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              {schedules.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 bg-gray-900/50 rounded border border-gray-800">
                  <div>
                    <span className="text-cyan-400">{s.repository_name}</span>
                    <span className="text-gray-500 text-sm ml-2">{s.schedule_type} @ {s.schedule_hour}:00</span>
                  </div>
                  <>
                    <AlertDialog open={deleteScheduleId === s.id} onOpenChange={(open) => { if (open) setDeleteScheduleId(s.id); else setDeleteScheduleId(null); }}>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteScheduleId(s.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete scheduled scan?</AlertDialogTitle>
                          <AlertDialogDescription>Remove the scheduled scan for {s.repository_name}.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <div className="flex gap-2 mt-4 justify-end">
                          <AlertDialogCancel disabled={deletingSchedule && deleteScheduleId === s.id}>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteSchedule(s.id)} disabled={deletingSchedule && deleteScheduleId === s.id} className={deletingSchedule && deleteScheduleId === s.id ? 'opacity-75 cursor-not-allowed' : ''}>
                            {deletingSchedule && deleteScheduleId === s.id ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Deleting...
                              </>
                            ) : 'Delete'}
                          </AlertDialogAction>
                        </div>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Email Notifications */}
          <Card className="bg-black border border-gray-800">
            <CardHeader><CardTitle className="text-cyan-400 flex items-center gap-2"><Mail className="h-5 w-5" /> Email Alerts</CardTitle><CardDescription className="text-gray-500">Get notified when secrets are found</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gray-900/50 rounded border border-gray-800">
                <p className="text-gray-400 text-sm mb-2">Registered email:</p>
                <p className="text-cyan-400">{user.email || 'No email on file'}</p>
              </div>
              <Button onClick={testEmail} disabled={testingEmail || !user.email} className="w-full bg-cyan-400 text-black">
                {testingEmail ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                Send Test Email
              </Button>
            </CardContent>
          </Card>

          {/* Account Tier */}
          <Card className="bg-black border border-gray-800">
            <CardHeader><CardTitle className="text-cyan-400 flex items-center gap-2"><CreditCard className="h-5 w-5" /> Account Tier</CardTitle><CardDescription className="text-gray-500">Your current plan</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gray-900/50 rounded border border-gray-800">
                <p className="text-gray-400 text-sm mb-2">Current tier:</p>
                <Badge className={user.tier === 'ultimate' ? 'bg-purple-500/20 text-purple-400' : user.tier === 'pro' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-gray-500/20 text-gray-400'}>
                  {user.tier?.toUpperCase() || 'FREE'}
                </Badge>
              </div>
              {user.tier !== 'ultimate' && (
                <Button onClick={() => navigate('/pricing')} className="w-full bg-gradient-to-r from-cyan-500 to-purple-500 text-white">
                  <Zap className="h-4 w-4 mr-2" />
                  Upgrade Plan
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
