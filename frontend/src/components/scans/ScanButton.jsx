import { Loader2 } from "lucide-react";

const ScanButton = ({ scanning, onClick, primary = false, children = "Scan", ...props }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={scanning}
    className={`gk-button gk-button-small ${primary ? "gk-button-primary" : "gk-button-quiet"}`}
    {...props}
  >
    {scanning && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
    {scanning ? "Scanning…" : children}
  </button>
);

export default ScanButton;
