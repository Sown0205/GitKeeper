import { SECRET_PATTERNS } from "@/lib/secretPatterns";

export const SEVERITIES = ["critical", "high", "medium", "low"];

export const SeverityBadge = ({ severity }) => (
  <span className="gk-severity" data-severity={severity}>{severity}</span>
);

export const getSecretTypeLabel = (type) =>
  SECRET_PATTERNS.find((p) => p.id === type)?.label
  ?? type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());

export default SeverityBadge;
