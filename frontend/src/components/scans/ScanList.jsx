import { Link } from "react-router-dom";
import { Check, Loader2, TriangleAlert } from "lucide-react";
import { formatAgo, formatDate, isFinished, plural } from "@/lib/scans";

export const ScanResult = ({ scan }) => {
  if (!scan) return <span className="text-gk-haze">Not scanned yet</span>;
  if (scan.status === "failed") {
    return <span className="inline-flex items-center gap-2 text-gk-fog"><TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />Scan failed</span>;
  }
  if (scan.status === "incomplete") {
    return (
      <span className="inline-flex items-center gap-2 text-gk-fog">
        <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        {scan.secrets_found === 0 ? "Not fully checked" : <span><span className="font-semibold">{plural(scan.secrets_found, "secret")}</span> so far</span>}
      </span>
    );
  }
  if (scan.status !== "completed") {
    return <span className="inline-flex items-center gap-2 text-gk-haze"><Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />Scanning</span>;
  }
  if (scan.secrets_found === 0) {
    return <span className="inline-flex items-center gap-2 text-gk-haze"><Check className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />No secrets</span>;
  }
  return <span className="font-semibold text-gk-fog">{plural(scan.secrets_found, "secret")}</span>;
};

const describeChange = (change) => {
  if (change == null) return "";
  if (change === 0) return "Same as before";
  return change > 0 ? `${change} more than before` : `${-change} fewer than before`;
};

/** Scans as rows. Without repository names, the date leads each row and changes are shown. */
const ScanList = ({ scans, showRepository = true }) => (
  <ul className="border-t border-gk-line">
    {scans.map((scan) => (
      <li key={scan.id} className="border-b border-gk-line">
        <Link
          to={`/scan/${scan.id}`}
          data-testid={`scan-${scan.id}`}
          className="gk-focus -mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-0.5 rounded-md px-3 py-3.5 transition-colors hover:bg-gk-panel md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.1fr)_8.5rem]"
        >
          <span className="truncate font-medium text-gk-fog" title={showRepository ? scan.repository_name : undefined}>
            {showRepository ? scan.repository_name : formatDate(scan.started_at)}
          </span>
          <span className="text-right md:text-left"><ScanResult scan={scan} /></span>
          <span className="text-sm text-gk-haze">
            {showRepository
              ? (isFinished(scan) ? `${plural(scan.files_scanned, "file")} checked` : "")
              : describeChange(scan.change)}
          </span>
          <span className="text-right text-sm text-gk-haze" title={formatDate(scan.started_at)}>
            {showRepository
              ? formatAgo(scan.started_at)
              : (isFinished(scan) ? plural(scan.files_scanned, "file") : "")}
          </span>
        </Link>
      </li>
    ))}
  </ul>
);

export default ScanList;
