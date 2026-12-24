import { useState } from "react";
import ScanList from "@/components/scans/ScanList";

const FILTERS = [
  { id: "all", label: "All", test: () => true, empty: "No scans yet. Start one from Repositories." },
  { id: "secrets", label: "With secrets", test: (s) => s.secrets_found > 0, empty: "No scan has found a secret." },
  { id: "failed", label: "Failed or incomplete", test: (s) => s.status === "failed" || s.status === "incomplete", empty: "Every scan finished and checked all its files." },
];

const Scans = ({ scans }) => {
  const [filterId, setFilterId] = useState("all");
  const filter = FILTERS.find((f) => f.id === filterId);
  const visible = scans.filter(filter.test);

  return (
    <>
      <h1 className="gk-title">Scans</h1>
      <div className="gk-tabs -ml-1 mb-5 mt-6" role="group" aria-label="Show scans">
        {FILTERS.map(({ id, label, test }) => (
          <button key={id} type="button" aria-pressed={filterId === id} onClick={() => setFilterId(id)} className="gk-tab">
            {label} <span className="tabular-nums opacity-80">{scans.filter(test).length}</span>
          </button>
        ))}
      </div>
      {visible.length > 0 ? <ScanList scans={visible} /> : <p className="py-10 text-gk-haze">{filter.empty}</p>}
    </>
  );
};

export default Scans;
