import { SECRET_PATTERNS } from "@/lib/secretPatterns";

const STEPS = [
  { title: "Read", body: "GitKeeper lists the files on a repository's default branch and opens each one through the GitHub API." },
  { title: "Match", body: `Every line is checked against ${SECRET_PATTERNS.length} patterns, from AWS keys and database URLs to plain passwords.` },
  { title: "Report", body: "You get the file, line, kind and severity of each match, with the secret masked, and an email if anything turned up." },
];

const STACK = [
  { name: "React and Tailwind CSS", use: "the pages you're looking at" },
  { name: "FastAPI", use: "the server and the scanner" },
  { name: "PostgreSQL", use: "repositories, scans and findings" },
  { name: "GitHub OAuth and API", use: "sign-in, reading files and webhooks" },
  { name: "Stripe", use: "checkout for paid plans" },
];

const Row = ({ title, children }) => (
  <section className="grid gap-x-16 gap-y-6 border-t border-gk-line py-12 lg:grid-cols-[18rem_minmax(0,1fr)]">
    <h2 className="gk-subtitle">{title}</h2>
    <div className="max-w-2xl">{children}</div>
  </section>
);

const AboutContent = () => (
  <>
    <h1 className="gk-heading max-w-[20ch]">Built for the key you didn't mean to commit</h1>
    <p className="gk-lede mb-16">
      It's easy to push an API key or a database password without noticing. GitKeeper is a free, open-source tool that finds them in your GitHub repositories, so you can replace them before someone else does.
    </p>

    <Row title="How a scan works">
      <dl className="space-y-6">
        {STEPS.map(({ title, body }) => (
          <div key={title} className="grid gap-1 sm:grid-cols-[7rem_1fr] sm:gap-6">
            <dt className="font-semibold">{title}</dt>
            <dd className="text-gk-haze">{body}</dd>
          </div>
        ))}
      </dl>
    </Row>

    <Row title="What it's built with">
      <ul className="space-y-3">
        {STACK.map(({ name, use }) => (
          <li key={name}><span className="font-semibold">{name}</span> <span className="text-gk-haze">for {use}</span></li>
        ))}
      </ul>
    </Row>

    <Row title="Who made it">
      <p className="font-display text-2xl font-bold">Sown0205, also known as Spryzen</p>
      <p className="mt-3 text-gk-haze">
        A full-stack developer who cares about security and builds tools that help other developers write safer code.
      </p>
      <a href="https://sown0205.vercel.app/" target="_blank" rel="noopener noreferrer" className="gk-button gk-button-quiet gk-button-small mt-6">
        Visit portfolio
      </a>
    </Row>
  </>
);

export default AboutContent;
