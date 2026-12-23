import { useDeferredValue, useMemo, useRef, useState } from "react";
import { SAMPLES } from "./samples";
import { SECRET_PATTERNS, scanText, segmentLine } from "@/lib/secretPatterns";

const MAX_LENGTH = 20000;

const SnippetScanner = () => {
  const [text, setText] = useState(SAMPLES[0].text);
  const editorRef = useRef(null);
  const highlightRef = useRef(null);
  const deferredText = useDeferredValue(text);
  const findings = useMemo(() => scanText(deferredText), [deferredText]);
  const lines = useMemo(
    () => deferredText.split("\n").map((line, i) =>
      segmentLine(line, findings.filter((f) => f.line === i + 1)),
    ),
    [deferredText, findings],
  );

  const syncScroll = () => {
    highlightRef.current.scrollTop = editorRef.current.scrollTop;
    highlightRef.current.scrollLeft = editorRef.current.scrollLeft;
  };

  const loadSample = (sample) => {
    setText(sample.text);
    editorRef.current.scrollTo(0, 0);
    syncScroll();
  };

  const showInEditor = ({ offset, start, end }) => {
    const editor = editorRef.current;
    editor.focus();
    editor.setSelectionRange(offset, offset + end - start);
  };

  return (
    <div className="grid overflow-hidden rounded-lg border border-gk-line bg-gk-panel lg:grid-cols-[1.35fr_1fr]">
      <div className="min-w-0 border-b border-gk-line lg:border-b-0 lg:border-r">
        <div className="flex flex-wrap items-center gap-1 border-b border-gk-line p-2" role="group" aria-label="Load an example file">
          {SAMPLES.map((sample) => (
            <button
              key={sample.name}
              type="button"
              aria-pressed={text === sample.text}
              onClick={() => loadSample(sample)}
              className="gk-focus min-h-10 rounded px-2 font-code sm:px-3 text-sm text-gk-haze transition-colors hover:text-gk-fog aria-pressed:bg-cyan-400/10 aria-pressed:text-cyan-300"
            >
              {sample.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setText(""); editorRef.current.focus(); }}
            className="gk-focus ml-auto min-h-10 rounded px-2 sm:px-3 text-sm text-gk-haze transition-colors hover:text-gk-fog"
          >
            Clear
          </button>
        </div>
        <div className="gk-editor">
          <pre ref={highlightRef} className="gk-editor-layer" aria-hidden="true">
            {lines.map((segments, i) => (
              <span key={i}>
                {segments.map(({ text: part, finding }, j) =>
                  finding ? <mark key={j} data-severity={finding.severity}>{part}</mark> : part,
                )}
                {"\n"}
              </span>
            ))}
          </pre>
          <textarea
            ref={editorRef}
            className="gk-editor-layer gk-editor-input"
            aria-label="Code to scan"
            placeholder="Paste a config file or some code"
            value={text}
            maxLength={MAX_LENGTH}
            onChange={(e) => setText(e.target.value)}
            onScroll={syncScroll}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col p-5 sm:p-6">
        <p className="font-display text-xl font-bold text-gk-fog" role="status">
          {findings.length === 0
            ? "No secrets found"
            : `${findings.length} ${findings.length === 1 ? "secret" : "secrets"} found`}
        </p>
        {findings.length === 0 ? (
          <p className="mt-2 text-gk-haze">
            {text.trim()
              ? `Nothing here matches the ${SECRET_PATTERNS.length} patterns.`
              : "Paste some code, or pick one of the example files."}
          </p>
        ) : (
          <ul className="gk-findings mt-3">
            {findings.map((f) => (
              <li key={`${f.id}-${f.offset}`}>
                <button
                  type="button"
                  onClick={() => showInEditor(f)}
                  className="gk-focus -mx-2 block w-[calc(100%+1rem)] rounded px-2 py-3 text-left transition-colors hover:bg-cyan-400/5"
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="font-medium text-gk-fog">{f.label}</span>
                    <span className="gk-severity text-sm" data-severity={f.severity}>{f.severity}</span>
                  </span>
                  <span className="mt-1 flex items-baseline gap-4 text-sm text-gk-haze">
                    <span className="shrink-0">Line {f.line}</span>
                    <span className="truncate font-code text-[0.8125rem]">{f.masked}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default SnippetScanner;
