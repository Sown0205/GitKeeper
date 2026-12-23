/** The API sends UTC times without a timezone marker, which browsers would read as local time. */
export const parseTime = (value) => {
  if (!value) return null;
  return new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
};

export const formatDate = (value) => {
  const date = parseTime(value);
  return date
    ? date.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
};

export const formatAgo = (value, now = Date.now()) => {
  const date = parseTime(value);
  if (!date) return "";
  const minutes = Math.max(0, Math.round((now - date) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export const formatDuration = (seconds) => {
  if (seconds == null) return null;
  const total = Math.round(seconds);
  if (total < 1) return "under a second";
  return total < 60 ? `${total} s` : `${Math.floor(total / 60)} min ${total % 60} s`;
};

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

const newestFirst = (a, b) => parseTime(b.started_at) - parseTime(a.started_at);

/** Latest scan of any status, and latest completed scan, for each repository. */
export const latestByRepository = (scans) => {
  const latest = {};
  [...scans].sort(newestFirst).forEach((scan) => {
    const entry = (latest[scan.repository_id] ??= { any: scan, completed: null });
    if (!entry.completed && scan.status === "completed") entry.completed = scan;
  });
  return latest;
};

/** Adds `change`: secrets found compared with the completed scan before it, or null. */
export const withChanges = (scans) => {
  const sorted = [...scans].sort(newestFirst);
  return sorted.map((scan, i) => {
    if (scan.status !== "completed") return { ...scan, change: null };
    const previous = sorted.slice(i + 1).find((s) => s.status === "completed");
    return { ...scan, change: previous ? scan.secrets_found - previous.secrets_found : null };
  });
};
