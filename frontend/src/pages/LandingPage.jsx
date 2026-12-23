import { useState } from "react";
import { Link } from "react-router-dom";
import { Github, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import "./LandingPage.css";
import PlanTable from "@/components/common/PlanTable";
import PublicFooter from "@/components/layout/PublicFooter";
import SnippetScanner from "@/components/landing/SnippetScanner";
import SourceWall from "@/components/landing/SourceWall";
import { SECRET_PATTERNS } from "@/lib/secretPatterns";

const PATTERN_GROUPS = [
  { id: "cloud", title: "Cloud and code hosts" },
  { id: "databases", title: "Databases" },
  { id: "messaging", title: "Messaging and email" },
  { id: "payments", title: "Payments" },
  { id: "ai", title: "AI" },
  { id: "generic", title: "Anything else" },
];

// Marks are positions in an example week, in days from Monday 00:00.
const TRIGGERS = [
  {
    title: "When you ask",
    body: "Pick a repository in the dashboard and start a scan.",
    marks: [1.45],
  },
  {
    title: "On every push",
    body: "Turn on the webhook and GitHub starts a scan each time someone pushes.",
    marks: [0.4, 0.66, 1.38, 2.42, 2.55, 2.7, 3.6, 4.38, 4.72],
  },
  {
    title: "On a schedule",
    body: "Choose daily, weekly or monthly, and the hour it runs.",
    marks: [6.1],
  },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const ACCESS = [
  {
    term: "Reads",
    detail: "The current files on your default branch, up to 5 MB each. It skips images, lock files and folders like node_modules. It doesn't search older commits.",
  },
  {
    term: "Changes",
    detail: "Nothing in your code. The only thing it adds to a repository is the push webhook, and only if you turn that on.",
  },
  {
    term: "Stores",
    detail: "The file path, line number and masked secret for each finding, plus the GitHub token it needs to run scans for you.",
  },
  {
    term: "Asks GitHub for",
    detail: "The repo scope, so it can open private repositories. GitHub's version of that scope includes write access, which GitKeeper uses only for the webhook.",
  },
];

const LandingPage = ({ onLogin }) => {
  const [signingIn, setSigningIn] = useState(false);

  const signIn = async () => {
    setSigningIn(true);
    try {
      await onLogin();
    } catch {
      toast.error("Couldn't reach the GitKeeper server. Wait a minute, then try again.");
      setSigningIn(false);
    }
  };

  const signInIcon = signingIn
    ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
    : <Github className="h-5 w-5" aria-hidden="true" />;

  return (
    <div className="gk-landing">
      <div className="relative overflow-hidden">
        <SourceWall />

        <header className="gk-shell relative flex h-20 items-center justify-between gap-4">
          <Link to="/" className="gk-focus flex items-center gap-2.5 rounded text-cyan-400">
            <Shield className="h-7 w-7" aria-hidden="true" />
            <span className="font-display text-xl font-extrabold">GitKeeper</span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
            <a href="#finds" className="gk-nav-link hidden md:inline-flex">What it finds</a>
            <a href="#plans" className="gk-nav-link hidden md:inline-flex">Plans</a>
            <Link to="/about-public" className="gk-nav-link">About</Link>
            <button type="button" onClick={signIn} disabled={signingIn} className="gk-button gk-button-quiet ml-1" data-testid="login-btn">
              Sign in
            </button>
          </nav>
        </header>

        <section className="gk-shell gk-hero relative">
          <h1 className="gk-display">
            Hunt exposed secrets before attackers do
          </h1>
          <p className="mt-7 max-w-[30rem] text-lg leading-relaxed text-gk-fog/85 sm:text-xl sm:leading-relaxed">
            GitKeeper scans your GitHub repositories for hardcoded API keys, tokens and credentials, then emails you what it finds.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <button type="button" onClick={signIn} disabled={signingIn} className="gk-button gk-button-primary" data-testid="hero-login-btn">
              {signInIcon}
              {signingIn ? "Opening GitHub…" : "Start free with GitHub"}
            </button>
            <a href="#try" className="gk-button gk-button-quiet">Try it on some code</a>
          </div>
        </section>
      </div>

      <main>
        <section id="try" className="gk-shell gk-section">
          <h2 className="gk-heading">Try it on some code</h2>
          <p className="gk-lede mb-10">
            Edit the example or paste your own. This runs in your browser with the same {SECRET_PATTERNS.length} patterns GitKeeper uses on your repositories, and nothing you type leaves this page.
          </p>
          <SnippetScanner />
        </section>

        <section className="gk-shell gk-section">
          <h2 className="gk-heading">Scan by hand, or let it run</h2>
          <div className="mt-12">
            <div className="gk-week-row" aria-hidden="true">
              <span className="hidden text-sm text-gk-haze lg:block">An example week</span>
              <div className="grid grid-cols-7 text-sm text-gk-haze">
                {DAYS.map((day) => <span key={day}>{day}</span>)}
              </div>
            </div>
            {TRIGGERS.map(({ title, body, marks }) => (
              <div className="gk-week-row border-t border-gk-line py-7" key={title}>
                <div>
                  <h3 className="font-display text-xl font-bold text-gk-fog">{title}</h3>
                  <p className="mt-1.5 max-w-sm text-gk-haze">{body}</p>
                </div>
                <div className="gk-week-track" aria-hidden="true">
                  {marks.map((mark) => (
                    <span key={mark} style={{ left: `${(mark / 7) * 100}%` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="finds" className="bg-cyan-400 text-gk-ink">
          <div className="gk-shell py-20 sm:py-28">
            <h2 className="gk-display gk-display-band">{SECRET_PATTERNS.length} kinds of secret</h2>
            <p className="mt-5 max-w-xl text-lg text-gk-ink/80">
              Each one is matched by its shape. This is the full list, with the text that gives it away.
            </p>
            <div className="mt-14 gap-x-14 md:columns-2 xl:columns-3">
              {PATTERN_GROUPS.map(({ id, title }) => (
                <div key={id} className="mb-11 break-inside-avoid">
                  <h3 className="font-display text-xl font-extrabold">{title}</h3>
                  <ul className="mt-3">
                    {SECRET_PATTERNS.filter((p) => p.group === id).map((p) => (
                      <li key={p.id} className="flex items-baseline justify-between gap-4 border-t border-gk-ink/20 py-2">
                        <span>{p.label}</span>
                        <code className="gk-code shrink-0 text-[0.8125rem] text-gk-ink/75">{p.hint}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="gk-shell gk-section">
          <h2 className="gk-heading">Go straight to the line</h2>
          <p className="gk-lede">
            A finding tells you which file, which line and how serious it is. The secret stays masked, so the report can't leak it again.
          </p>
          <div className="mt-12 rounded-lg border border-gk-line bg-gk-panel p-6 sm:p-10">
            <p className="gk-code break-words text-[clamp(1.05rem,4.1vw,3.4rem)] font-medium leading-snug text-gk-fog">
              src/config/payments.js<span className="text-cyan-400">:14</span>
            </p>
            <p className="gk-code mt-3 break-all text-[clamp(0.75rem,3.2vw,2.6rem)] text-red-400">sk_l**************************7Tb2</p>
            <dl className="mt-9 grid gap-x-10 gap-y-5 sm:grid-cols-3">
              <div><dt className="text-sm text-gk-haze">Kind</dt><dd className="mt-1 text-gk-fog">Stripe Live Secret Key</dd></div>
              <div><dt className="text-sm text-gk-haze">Severity</dt><dd className="gk-severity mt-1" data-severity="critical">critical</dd></div>
              <div><dt className="text-sm text-gk-haze">Sent to you as</dt><dd className="mt-1 text-gk-fog">An email with the count at each severity</dd></div>
            </dl>
          </div>
          <p className="mt-4 text-sm text-gk-haze">Example finding with a made-up key.</p>
        </section>

        <section className="gk-shell gk-section grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <h2 className="gk-heading">What GitKeeper does with your access</h2>
          <dl>
            {ACCESS.map(({ term, detail }) => (
              <div key={term} className="grid gap-1.5 border-t border-gk-line py-6 sm:grid-cols-[10rem_1fr] sm:gap-6">
                <dt className="font-display text-lg font-bold text-gk-fog">{term}</dt>
                <dd className="max-w-[36rem] leading-relaxed text-gk-haze">{detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="plans" className="gk-shell gk-section">
          <h2 className="gk-heading">Pay once, or not at all</h2>
          <p className="gk-lede">Every plan scans with the same patterns. Paid plans raise the limits.</p>

          <div className="mt-12"><PlanTable /></div>
        </section>

        <section className="gk-shell pb-28 pt-12 sm:pb-36 sm:pt-20">
          <h2 className="gk-display max-w-[16ch]">Check your first repository</h2>
          <button type="button" onClick={signIn} disabled={signingIn} className="gk-button gk-button-primary mt-10">
            {signInIcon}
            {signingIn ? "Opening GitHub…" : "Start free with GitHub"}
          </button>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};

export default LandingPage;
