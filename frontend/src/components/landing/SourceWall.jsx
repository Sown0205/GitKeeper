import { WALL_SOURCE } from "./samples";
import { scanText, segmentLine } from "@/lib/secretPatterns";

const findings = scanText(WALL_SOURCE);
const lines = WALL_SOURCE.split("\n").map((line, i) =>
  segmentLine(line, findings.filter((f) => f.line === i + 1)),
);

/** Decorative: one scan passes down a source file and masks each secret as it reaches it. */
const SourceWall = () => (
  <div className="gk-wall" style={{ "--rows": lines.length }} aria-hidden="true">
    <div className="gk-wall-code">
      {lines.map((segments, i) => (
        <div className="gk-wall-row" style={{ "--row": i }} key={i}>
          <span className="gk-wall-number">{i + 1}</span>
          <span>
            {segments.map(({ text, finding }, j) =>
              finding ? (
                <span key={j} className="gk-secret" data-severity={finding.severity}>
                  <span className="gk-secret-raw">{text}</span>
                  <span className="gk-secret-masked">{finding.masked}</span>
                </span>
              ) : (
                <span key={j}>{text}</span>
              ),
            )}
          </span>
        </div>
      ))}
      <div className="gk-wall-beam" />
    </div>
  </div>
);

export default SourceWall;
