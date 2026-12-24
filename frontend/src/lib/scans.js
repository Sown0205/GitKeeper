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

/** An incomplete scan ended without reading every file, so finding nothing doesn't mean the repository is clean. */
export const isFinished = (scan) => scan.status === "completed" || scan.status === "incomplete";

/** One line for the message shown when a scan ends. */
export const describeResult = ({ status, secrets_found: found }) => {
  if (status === "incomplete") {
    return found === 0 ? "not every file could be checked" : `${plural(found, "secret")} found, but not every file could be checked`;
  }
  return found === 0 ? "no secrets found" : `${plural(found, "secret")} found`;
};

/**
 * For each repository, `any` is the latest scan and `result` is the one to report from: the latest
 * completed scan, or the latest scan of all if that was incomplete and still found more.
 */
export const latestByRepository = (scans) => {
  const latest = {};
  [...scans].sort(newestFirst).forEach((scan) => {
    const entry = (latest[scan.repository_id] ??= { any: scan, result: null });
    if (!entry.result && scan.status === "completed") entry.result = scan;
  });
  Object.values(latest).forEach((entry) => {
    if (entry.any.status === "incomplete" && entry.any.secrets_found > (entry.result?.secrets_found ?? 0)) entry.result = entry.any;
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
