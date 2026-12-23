import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import api from "@/lib/api";
import AppPage, { LoadError, Loading } from "@/components/layout/AppPage";
import ConfirmDelete from "@/components/common/ConfirmDelete";
import { getPlan } from "@/lib/plans";
import { formatDate } from "@/lib/scans";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const utcHour = (hour) => `${String(hour).padStart(2, "0")}:00 UTC`;
const localHour = (hour) => {
  const date = new Date();
  date.setUTCHours(hour, 0, 0, 0);
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
};

const describeSchedule = ({ schedule_type: type, schedule_hour: hour, schedule_day: day }) => {
  const at = `at ${utcHour(hour)}`;
  if (type === "weekly") return `Every ${WEEKDAYS[day ?? 0]} ${at}`;
  if (type === "monthly") return `Day ${day || 1} of each month ${at}`;
  return `Every day ${at}`;
};

const Section = ({ title, description, children }) => (
  <section className="grid gap-x-16 gap-y-6 border-t border-gk-line py-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
    <div>
      <h2 className="gk-subtitle">{title}</h2>
      <p className="mt-2 max-w-md text-[0.9375rem] text-gk-haze">{description}</p>
    </div>
    <div className="min-w-0 max-w-2xl">{children}</div>
  </section>
);

const Field = ({ label, children }) => (
  <label className="block min-w-0">
    <span className="mb-1.5 block text-sm text-gk-haze">{label}</span>
    {children}
  </label>
);

const RepositorySelect = ({ repositories, value, onChange }) => (
  <Field label="Repository">
    <select className="gk-input" value={value} onChange={(e) => onChange(e.target.value)} required>
      <option value="">Choose a repository</option>
      {repositories.map((r) => <option key={r.id} value={r.id}>{r.full_name}</option>)}
    </select>
  </Field>
);

const Item = ({ title, detail, children }) => (
  <li className="flex items-center justify-between gap-4 border-b border-gk-line py-3.5 first:border-t">
    <div className="min-w-0">
      <p className="truncate font-medium" title={title}>{title}</p>
      {detail && <p className="text-sm text-gk-haze">{detail}</p>}
    </div>
    {children}
  </li>
);

const SettingsPage = ({ user, onLogout }) => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [webhookRepo, setWebhookRepo] = useState("");
  const [schedule, setSchedule] = useState({ repo: "", type: "weekly", hour: "0", day: "0" });
  const [pending, setPending] = useState(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [webhooks, schedules, repositories] = await Promise.all([
        api.get("/webhooks"),
        api.get("/scheduled-scans"),
        api.get("/repositories"),
      ]);
      setData({ webhooks: webhooks.data, schedules: schedules.data, repositories: repositories.data });
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  /** Runs one action at a time and reports how it went. Resolves true on success. */
  const run = async (name, action, success, failure) => {
    setPending(name);
    try {
      await action();
      toast.success(success);
      return true;
    } catch (e) {
      toast.error(e.response?.data?.detail || failure);
      return false;
    } finally {
      setPending(null);
    }
  };

  const refresh = async (key, path) => {
    const response = await api.get(path);
    setData((current) => ({ ...current, [key]: response.data }));
  };

  const drop = (key, id) => setData((current) => ({ ...current, [key]: current[key].filter((item) => item.id !== id) }));

  const addWebhook = async (event) => {
    event.preventDefault();
    const added = await run("webhook", async () => {
      await api.post("/webhooks/setup", { repository_id: webhookRepo });
      await refresh("webhooks", "/webhooks");
    }, "Scan on push is on", "Couldn't add the webhook. Try again.");
    if (added) setWebhookRepo("");
  };

  const addSchedule = async (event) => {
    event.preventDefault();
    const added = await run("schedule", async () => {
      await api.post("/scheduled-scans", {
        repository_id: schedule.repo,
        schedule_type: schedule.type,
        schedule_hour: Number(schedule.hour),
        schedule_day: schedule.type === "daily" ? null : Number(schedule.day),
      });
      await refresh("schedules", "/scheduled-scans");
    }, "Schedule added", "Couldn't add the schedule. Try again.");
    if (added) setSchedule((current) => ({ ...current, repo: "" }));
  };

  if (!data) {
    return (
      <AppPage user={user} onLogout={onLogout}>
        {failed
          ? <LoadError onRetry={load}>Couldn't load your settings.</LoadError>
          : <Loading>Loading settings</Loading>}
      </AppPage>
    );
  }

  const { webhooks, schedules, repositories } = data;
  const plan = getPlan(user.tier);
  const webhooksFull = webhooks.length >= plan.maxWebhooks;
  const without = (items) => repositories.filter((r) => !items.some((i) => i.repository_id === r.id));

  return (
    <AppPage user={user} onLogout={onLogout}>
      <h1 className="gk-title mb-10">Settings</h1>

      <Section title="Scan on push" description="GitHub tells GitKeeper about each push, and GitKeeper scans the repository. This adds a webhook to it.">
        {webhooks.length > 0 && (
          <ul className="mb-6">
            {webhooks.map((w) => (
              <Item key={w.id} title={w.repository_name}>
                <ConfirmDelete
                  label={`Remove scan on push for ${w.repository_name}`}
                  title="Stop scanning on push?"
                  description={`GitKeeper will remove its webhook from ${w.repository_name}. Past scans stay.`}
                  action="Remove webhook"
                  onConfirm={async () => {
                    const removed = await run("remove", () => api.delete(`/webhooks/${w.id}`), "Webhook removed", "Couldn't remove the webhook. Try again.");
                    if (removed) drop("webhooks", w.id);
                    return removed;
                  }}
                />
              </Item>
            ))}
          </ul>
        )}
        {webhooksFull ? (
          <p className="text-gk-haze">
            The {plan.name} plan covers {plan.maxWebhooks} {plan.maxWebhooks === 1 ? "repository" : "repositories"} here, and you've used {plan.maxWebhooks === 1 ? "it" : "them all"}.{" "}
            <Link to="/pricing" className="gk-link">See plans</Link>
          </p>
        ) : (
          <form onSubmit={addWebhook} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <RepositorySelect repositories={without(webhooks)} value={webhookRepo} onChange={setWebhookRepo} />
            <button type="submit" disabled={pending === "webhook"} className="gk-button gk-button-primary gk-button-small !min-h-11">
              {pending === "webhook" ? "Turning on…" : "Turn on"}
            </button>
          </form>
        )}
      </Section>

      <Section title="Scheduled scans" description="Scan a repository on a regular basis, whether or not anyone pushes to it.">
        {schedules.length > 0 && (
          <ul className="mb-6">
            {schedules.map((s) => (
              <Item key={s.id} title={s.repository_name} detail={`${describeSchedule(s)}${s.next_run ? `. Next on ${formatDate(s.next_run)}, your time` : ""}`}>
                <ConfirmDelete
                  label={`Remove the schedule for ${s.repository_name}`}
                  title="Remove this schedule?"
                  description={`${s.repository_name} will no longer be scanned automatically on this schedule. Past scans stay.`}
                  action="Remove schedule"
                  onConfirm={async () => {
                    const removed = await run("remove", () => api.delete(`/scheduled-scans/${s.id}`), "Schedule removed", "Couldn't remove the schedule. Try again.");
                    if (removed) drop("schedules", s.id);
                    return removed;
                  }}
                />
              </Item>
            ))}
          </ul>
        )}
        <form onSubmit={addSchedule} className="space-y-4">
          <RepositorySelect repositories={without(schedules)} value={schedule.repo} onChange={(repo) => setSchedule({ ...schedule, repo })} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="How often">
              <select
                className="gk-input"
                value={schedule.type}
                onChange={(e) => setSchedule({ ...schedule, type: e.target.value, day: e.target.value === "monthly" ? "1" : "0" })}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
            {schedule.type !== "daily" && (
              <Field label={schedule.type === "weekly" ? "Day (UTC)" : "Day of the month"}>
                <select className="gk-input" value={schedule.day} onChange={(e) => setSchedule({ ...schedule, day: e.target.value })}>
                  {schedule.type === "weekly"
                    ? WEEKDAYS.map((name, i) => <option key={name} value={i}>{name}</option>)
                    : Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
              </Field>
            )}
            <Field label="Time">
              <select className="gk-input" value={schedule.hour} onChange={(e) => setSchedule({ ...schedule, hour: e.target.value })}>
                {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{utcHour(i)}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="submit" disabled={pending === "schedule"} className="gk-button gk-button-primary gk-button-small">
              {pending === "schedule" ? "Adding…" : "Add schedule"}
            </button>
            <p className="text-sm text-gk-haze">{utcHour(schedule.hour)} is {localHour(Number(schedule.hour))} your time.</p>
          </div>
        </form>
      </Section>

      <Section title="Email alerts" description="You get an email whenever a scan finds secrets.">
        {user.email ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="min-w-0 break-words font-medium">{user.email}</p>
            <button
              type="button"
              disabled={pending === "email"}
              onClick={() => run("email", () => api.post("/test-email"), "Test email sent. Check your inbox.", "Couldn't send the test email. Try again.")}
              className="gk-button gk-button-quiet gk-button-small"
            >
              {pending === "email" ? "Sending…" : "Send a test email"}
            </button>
          </div>
        ) : (
          <p className="text-gk-haze">There's no email on file. Add a primary email to your GitHub account, then log in again.</p>
        )}
      </Section>

      <Section title="Plan" description="Paid plans are one-time payments.">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p><span className="font-medium">{plan.name}</span></p>
          <Link to="/pricing" className="gk-button gk-button-quiet gk-button-small">{user.tier === "ultimate" ? "View plans" : "Compare plans"}</Link>
        </div>
      </Section>
    </AppPage>
  );
};

export default SettingsPage;
