import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SECRET_PATTERNS, maskSecret, scanText, segmentLine } from "./secretPatterns";
import { SAMPLES, WALL_SOURCE } from "../components/landing/samples";

const scannerPath = path.resolve(process.cwd(), "../backend/services/scanner.py");

// Escaping quotes and slashes differs between Python and JS without changing the pattern.
const normalize = (source) => source.replace(/^\(\?i\)/, "").replace(/\\(['"/])/g, "$1");

describe("secret patterns", () => {
  it("match the backend scanner exactly", () => {
    const python = readFileSync(scannerPath, "utf8");
    const entry = /'(\w+)': \{\s*'pattern': r'((?:\\'|[^'])*)',\s*'severity': '(\w+)',\s*'description': '([^']*)'/g;
    const backend = [...python.matchAll(entry)].map(([, id, source, severity, label]) => ({
      id, severity, label,
      source: normalize(source),
      ignoreCase: source.startsWith("(?i)"),
    }));
    const frontend = SECRET_PATTERNS.map(({ id, severity, label, pattern }) => ({
      id, severity, label,
      source: normalize(pattern.source),
      ignoreCase: pattern.ignoreCase,
    }));
    expect(backend.length).toBe((python.match(/'pattern':/g) || []).length);
    expect(frontend).toEqual(backend);
  });

  it("mask everything but four characters at each end", () => {
    expect(maskSecret("abcd1234wxyz")).toBe("abcd****wxyz");
    expect(maskSecret("short")).toBe("*****");
  });

  it("report the line and position of the value, not the variable name", () => {
    const text = "a=1\npassword = \"hunter2hunter2\"";
    const [finding] = scanText(text);
    expect(finding.line).toBe(2);
    expect(text.slice(finding.offset, finding.offset + 14)).toBe("hunter2hunter2");
  });

  it("find something in every sample and rebuild lines without losing text", () => {
    [...SAMPLES.map((s) => s.text), WALL_SOURCE].forEach((text) => {
      const findings = scanText(text);
      expect(findings.length).toBeGreaterThanOrEqual(3);
      text.split("\n").forEach((line, i) => {
        const own = findings.filter((f) => f.line === i + 1);
        expect(segmentLine(line, own).map((s) => s.text).join("")).toBe(line);
      });
    });
  });
});
