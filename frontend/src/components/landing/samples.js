// Every value here is made up. Prefixes are kept apart from their bodies so that
// GitHub push protection (and GitKeeper itself) doesn't flag this file.
const fake = (...parts) => parts.join("");

const STRIPE = fake("sk_", "live_", "4eExampleOnlyNotReal9Zq7Tb");
const AWS_ID = fake("AK", "IA", "IOSFODNN7EXAMPLE");
const AWS_SECRET = fake("wJalrXUtnFEMI/K7MDENG/", "bPxRfiCYEXAMPLEKEY");
const GITHUB = fake("gh", "p_", "ExampleOnlyNotARealToken0123456789ab");
const GOOGLE = fake("AI", "za", "SyExampleOnlyNotARealKey0123456789a");
const SLACK = fake("xo", "xb-", "204518873ExampleOnly");
const POSTGRES = fake("postgres", "://shop:", "blue-kettle-41", "@db.internal:5432/shop");
const REDIS = fake("redis", "://default:", "swordfish99", "@cache:6379");
const MONGO = fake("mongodb", "+srv://jobs:", "rainbow-trout", "@cluster0.example.net/jobs");

export const SAMPLES = [
  {
    name: ".env",
    text: `# production settings
NODE_ENV=production
PORT=8080

DATABASE_URL=${POSTGRES}
AWS_ACCESS_KEY_ID=${AWS_ID}
AWS_SECRET_ACCESS_KEY=${AWS_SECRET}

STRIPE_KEY=${STRIPE}
LOG_LEVEL=info`,
  },
  {
    name: "notify.js",
    text: `import { WebClient } from "@slack/web-api";

// TODO: move these out before we go live
const slack = new WebClient("${SLACK}");
const maps = { key: "${GOOGLE}" };

export const mailer = {
  host: "smtp.example.com",
  user: "alerts",
  password: "${fake("correct-", "horse-battery")}",
};`,
  },
  {
    name: "deploy.yml",
    text: `services:
  api:
    image: shop/api:1.8.2
    ports: ["8080:8080"]
    environment:
      CACHE_URL: ${REDIS}
      QUEUE_URL: ${MONGO}

registry:
  username: ci-bot
  token: ${GITHUB}`,
  },
];

export const WALL_SOURCE = `import express from "express";
import Stripe from "stripe";
import { Pool } from "pg";

const app = express();
const stripe = new Stripe("${STRIPE}");

const db = new Pool({
  connectionString: "${POSTGRES}",
  max: 10,
});

app.get("/orders/:id", async (req, res) => {
  const { rows } = await db.query(
    "select * from orders where id = $1",
    [req.params.id],
  );
  if (!rows.length) return res.sendStatus(404);
  res.json(rows[0]);
});

const uploads = new S3Client({
  region: "ap-southeast-1",
  credentials: {
    accessKeyId: "${AWS_ID}",
  },
});

app.post("/orders", async (req, res) => {
  const order = await createOrder(req.body);
  await notify("${SLACK}", order);
  res.status(201).json(order);
});

const octokit = new Octokit({
  auth: "${GITHUB}",
});

app.listen(8080);`;
