// Limits and prices mirror PAYMENT_TIERS in backend/config/settings.py.
export const PLANS = [
  { id: "free", name: "Free", price: "$0", terms: "No card needed", maxRepos: 3, maxWebhooks: 1, schedules: "Yes", support: "Email alerts" },
  { id: "pro", name: "Pro", price: "$10", terms: "One-time payment", maxRepos: Infinity, maxWebhooks: 3, schedules: "Yes", support: "Priority email alerts" },
  { id: "ultimate", name: "Ultimate", price: "$20", terms: "One-time payment", maxRepos: Infinity, maxWebhooks: Infinity, schedules: "Yes", support: "Priority support" },
];

export const getPlan = (tier) => PLANS.find((p) => p.id === tier) ?? PLANS[0];

const limit = (n) => (n === Infinity ? "Unlimited" : String(n));

export const PLAN_ROWS = [
  { label: "Repositories", value: (p) => limit(p.maxRepos) },
  { label: "Push webhooks", value: (p) => limit(p.maxWebhooks) },
  { label: "Scheduled scans", value: (p) => p.schedules },
  { label: "Alerts and support", value: (p) => p.support },
];
