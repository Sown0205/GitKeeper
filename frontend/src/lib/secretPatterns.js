/**
 * Browser copy of SECRET_PATTERNS in backend/services/scanner.py.
 * secretPatterns.test.js fails if the two lists drift apart.
 */
export const SECRET_PATTERNS = [
  { id: "aws_access_key", group: "cloud", severity: "critical", label: "AWS Access Key ID", hint: "AKIA", pattern: /AKIA[0-9A-Z]{16}/g },
  { id: "aws_secret_key", group: "cloud", severity: "critical", label: "AWS Secret Access Key", hint: "aws_secret_access_key=", pattern: /aws[_\-]?secret[_\-]?access[_\-]?key[\s]*[=:]\s*['"]?([A-Za-z0-9/+=]{40})['"]?/gi },
  { id: "github_pat", group: "cloud", severity: "critical", label: "GitHub Personal Access Token", hint: "ghp_", pattern: /ghp_[A-Za-z0-9_]{36,}/g },
  { id: "github_oauth", group: "cloud", severity: "critical", label: "GitHub OAuth Token", hint: "gho_", pattern: /gho_[A-Za-z0-9_]{36,}/g },
  { id: "google_api_key", group: "cloud", severity: "high", label: "Google API Key", hint: "AIza", pattern: /AIza[0-9A-Za-z\-_]{35}/g },
  { id: "gcp_service_account", group: "cloud", severity: "critical", label: "GCP Service Account JSON", hint: "\"service_account\"", pattern: /"type":\s*"service_account"/g },
  { id: "stripe_live_secret", group: "payments", severity: "critical", label: "Stripe Live Secret Key", hint: "sk_live_", pattern: /sk_live_[0-9a-zA-Z]{24,}/g },
  { id: "stripe_test_secret", group: "payments", severity: "medium", label: "Stripe Test Secret Key", hint: "sk_test_", pattern: /sk_test_[0-9a-zA-Z]{24,}/g },
  { id: "mongodb_uri", group: "databases", severity: "critical", label: "MongoDB Connection String", hint: "mongodb://", pattern: /mongodb(?:\+srv)?:\/\/[^\s'"<>]+:[^\s'"<>]+@[^\s'"<>]+/g },
  { id: "postgresql_uri", group: "databases", severity: "critical", label: "PostgreSQL Connection String", hint: "postgres://", pattern: /postgres(?:ql)?:\/\/[^\s'"<>]+:[^\s'"<>]+@[^\s'"<>]+/g },
  { id: "mysql_uri", group: "databases", severity: "critical", label: "MySQL Connection String", hint: "mysql://", pattern: /mysql:\/\/[^\s'"<>]+:[^\s'"<>]+@[^\s'"<>]+/g },
  { id: "redis_uri", group: "databases", severity: "critical", label: "Redis Connection String", hint: "redis://", pattern: /redis:\/\/[^\s'"<>]*:[^\s'"<>]+@[^\s'"<>]+/g },
  { id: "slack_token", group: "messaging", severity: "high", label: "Slack Token", hint: "xoxb-", pattern: /xox[baprs]-[0-9a-zA-Z]{10,48}/g },
  { id: "slack_webhook", group: "messaging", severity: "high", label: "Slack Webhook URL", hint: "hooks.slack.com", pattern: /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+/g },
  { id: "discord_token", group: "messaging", severity: "critical", label: "Discord Bot Token", hint: "M… or N…", pattern: /[MN][A-Za-z\d]{23,}\.[\w-]{6}\.[\w-]{27}/g },
  { id: "discord_webhook", group: "messaging", severity: "high", label: "Discord Webhook URL", hint: "/api/webhooks/", pattern: /https:\/\/discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_\-]+/g },
  { id: "openai_api_key", group: "ai", severity: "critical", label: "OpenAI API Key", hint: "sk-", pattern: /sk-[A-Za-z0-9]{48}/g },
  { id: "openai_api_key_new", group: "ai", severity: "critical", label: "OpenAI Project API Key", hint: "sk-proj-", pattern: /sk-proj-[A-Za-z0-9_\-]{48,}/g },
  { id: "twilio_account_sid", group: "messaging", severity: "high", label: "Twilio Account SID", hint: "AC", pattern: /AC[a-f0-9]{32}/g },
  { id: "sendgrid_api_key", group: "messaging", severity: "critical", label: "SendGrid API Key", hint: "SG.", pattern: /SG\.[A-Za-z0-9_\-]{22}\.[A-Za-z0-9_\-]{43}/g },
  { id: "private_key", group: "generic", severity: "critical", label: "Private Key", hint: "BEGIN PRIVATE KEY", pattern: /-----BEGIN (?:RSA |DSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g },
  { id: "jwt_token", group: "generic", severity: "high", label: "JWT Token", hint: "eyJ", pattern: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g },
  { id: "generic_api_key", group: "generic", severity: "medium", label: "Generic API Key", hint: "api_key=", pattern: /api[_\-]?key[\s]*[=:]\s*['"]?([A-Za-z0-9_\-]{20,})['"]?/gi },
  { id: "generic_secret", group: "generic", severity: "medium", label: "Generic Secret", hint: "secret=", pattern: /secret[\s]*[=:]\s*['"]?([A-Za-z0-9_\-]{16,})['"]?/gi },
  { id: "generic_password", group: "generic", severity: "high", label: "Password", hint: "password=", pattern: /password[\s]*[=:]\s*['"]?([^\s'"]{8,})['"]?/gi },
];

const SEVERITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

/** Same rule as SecretScanner.mask_secret: keep four characters at each end. */
export const maskSecret = (secret, visible = 4) =>
  secret.length <= visible * 2
    ? "*".repeat(secret.length)
    : secret.slice(0, visible) + "*".repeat(secret.length - visible * 2) + secret.slice(-visible);

/** Scan text line by line. Offsets are included so callers can highlight matches. */
export const scanText = (text) => {
  const findings = [];
  let lineStart = 0;
  text.split("\n").forEach((line, i) => {
    SECRET_PATTERNS.forEach(({ id, label, severity, pattern }) => {
      for (const match of line.matchAll(pattern)) {
        const value = match[1] ?? match[0];
        const start = match.index + match[0].lastIndexOf(value);
        findings.push({
          id, label, severity,
          line: i + 1,
          start, end: start + value.length,
          offset: lineStart + start,
          masked: maskSecret(value),
        });
      }
    });
    lineStart += line.length + 1;
  });
  return findings;
};

/** Split one line into plain and secret segments. Where matches overlap, the most severe wins. */
export const segmentLine = (line, findings) => {
  const kept = [];
  [...findings]
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
    .forEach((f) => {
      if (!kept.some((k) => f.start < k.end && k.start < f.end)) kept.push(f);
    });
  kept.sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = 0;
  kept.forEach((f) => {
    if (f.start > cursor) segments.push({ text: line.slice(cursor, f.start) });
    segments.push({ text: line.slice(f.start, f.end), finding: f });
    cursor = f.end;
  });
  if (cursor < line.length) segments.push({ text: line.slice(cursor) });
  return segments;
};
