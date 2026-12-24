"""Selection, webhooks, schedules and the scans they start.

Runs against a temporary SQLite file and a fake GitHub API. The placeholder
settings below are set before the app is imported, so .env files (which don't
override existing variables) can't point these tests at a real service.

Run from backend/:  python -m unittest tests.test_scan_triggers
"""
import asyncio
import base64
import hashlib
import hmac
import json
import os
import tempfile
import unittest
from datetime import timedelta
from unittest.mock import patch

os.environ.update({
    "APP_ENV": "test",
    "DATABASE_URL": "postgresql://test:test@127.0.0.1:1/test",
    "JWT_SECRET": "test-secret",
    "JWT_ALGORITHM": "HS256",
    "JWT_EXPIRY_HOURS": "1",
    "GITHUB_REDIRECT_URI": "https://gitkeeper.test/api/auth/github/callback",
    "WEBHOOK_BASE_URL": "https://gitkeeper.test",
    "SMTP_USER": "",
    "SMTP_PASSWORD": "",
    "STRIPE_SECRET_KEY": "",
    "STRIPE_API_KEY": "",
})

import httpx
from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from models.database import Base, get_db, utc_now
from models.repository import Repository
from models.scan import Scan
from models.scheduled_scan import ScheduledScan
from models.user import User
from models.webhook import Webhook
from rate_limiter import limiter
from server import app
from services import scheduler
from services.auth import AuthService

RealAsyncClient = httpx.AsyncClient


class ScanTriggerTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        asyncio.get_running_loop().set_debug(False)  # on by default here, and very slow with SQLite
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        engine = create_async_engine(f"sqlite+aiosqlite:///{folder.name}/test.db", poolclass=NullPool)
        event.listen(engine.sync_engine, "connect", lambda conn, _: conn.execute("PRAGMA synchronous=OFF"))
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        self.session = async_sessionmaker(engine, expire_on_commit=False)

        async def test_db():
            async with self.session() as session:
                yield session

        app.dependency_overrides[get_db] = test_db
        self.addCleanup(app.dependency_overrides.clear)

        self.broken_repos = set()
        self.hooks_created = []
        for target, value in {
            "routes.webhooks.async_session": self.session,
            "services.scheduler.async_session": self.session,
            "httpx.AsyncClient": lambda: RealAsyncClient(transport=httpx.MockTransport(self.github)),
        }.items():
            patcher = patch(target, value)
            patcher.start()
            self.addCleanup(patcher.stop)

        async with self.session() as db:
            db.add(User(id="u1", github_id="1", username="dev", github_token="token", tier="free"))
            for n in range(1, 5):
                db.add(Repository(id=f"r{n}", user_id="u1", github_repo_id=str(n), name=f"repo{n}", full_name=f"dev/repo{n}"))
            await db.commit()

        limiter.reset()
        self.api = RealAsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test/api",
            headers={"Authorization": f"Bearer {AuthService.create_token('u1')}"},
        )
        self.addAsyncCleanup(self.api.aclose)

    def github(self, request):
        path = request.url.path
        if path.endswith("/hooks"):
            self.hooks_created.append((path, json.loads(request.content)))
            return httpx.Response(201, json={"id": 77})
        if "/git/trees/" in path:
            if any(f"/{name}/" in path for name in self.broken_repos):
                return httpx.Response(404)
            return httpx.Response(200, json={"tree": [{"type": "blob", "path": "main.py", "size": 10, "sha": "abc"}]})
        content = base64.b64encode(b"print('hello')").decode()
        return httpx.Response(200, json={"encoding": "base64", "content": content})

    async def rows(self, model):
        async with self.session() as db:
            return (await db.execute(select(model))).scalars().all()

    async def add_due_schedule(self, repository_id, minutes_late=5):
        async with self.session() as db:
            db.add(ScheduledScan(
                id=f"s-{repository_id}", user_id="u1", repository_id=repository_id, schedule_type="daily",
                schedule_hour=3, active=True, next_run=utc_now() - timedelta(minutes=minutes_late),
            ))
            await db.commit()

    async def test_select_saves_the_choice(self):
        response = await self.api.post("/repositories/select", json={"repository_ids": ["r1", "r3"]})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual({r.id for r in await self.rows(Repository) if r.selected}, {"r1", "r3"})

    async def test_select_enforces_the_plan_limit(self):
        response = await self.api.post("/repositories/select", json={"repository_ids": ["r1", "r2", "r3", "r4"]})
        self.assertEqual(response.status_code, 403, response.text)

    async def test_webhook_setup(self):
        response = await self.api.post("/webhooks/setup", json={"repository_id": "r1"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual([w.repository_id for w in await self.rows(Webhook)], ["r1"])
        path, body = self.hooks_created[0]
        self.assertEqual(path, "/repos/dev/repo1/hooks")
        self.assertEqual(body["config"]["url"], "https://gitkeeper.test/api/webhook/github")

    async def test_create_schedule(self):
        body = {"repository_id": "r2", "schedule_type": "weekly", "schedule_hour": 6, "schedule_day": 2}
        response = await self.api.post("/scheduled-scans", json=body)
        self.assertEqual(response.status_code, 200, response.text)
        schedule, = await self.rows(ScheduledScan)
        self.assertEqual(
            (schedule.repository_id, schedule.schedule_type, schedule.schedule_hour, schedule.schedule_day),
            ("r2", "weekly", 6, 2),
        )
        self.assertEqual((schedule.next_run.weekday(), schedule.next_run.hour), (2, 6))

        again = await self.api.post("/scheduled-scans", json=body)
        self.assertEqual(again.status_code, 400)

    async def test_manual_scan(self):
        response = await self.api.post("/scan/r1")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["files_scanned"], 1)

    async def test_manual_scan_is_still_rate_limited(self):
        codes = [(await self.api.post("/scan/r1")).status_code for _ in range(6)]
        self.assertEqual(codes, [200] * 5 + [429])

    async def test_push_starts_a_scan(self):
        async with self.session() as db:
            db.add(Webhook(user_id="u1", repository_id="r1", secret="hush", active=True))
            await db.commit()
        body = json.dumps({"repository": {"full_name": "dev/repo1"}}).encode()
        signature = "sha256=" + hmac.new(b"hush", body, hashlib.sha256).hexdigest()

        def push(sig):
            return self.api.post("/webhook/github", content=body, headers={"X-GitHub-Event": "push", "X-Hub-Signature-256": sig})

        self.assertEqual((await push("sha256=wrong")).status_code, 401)
        self.assertEqual(await self.rows(Scan), [])

        self.assertEqual((await push(signature)).status_code, 200)
        self.assertEqual([(s.repository_id, s.status) for s in await self.rows(Scan)], [("r1", "completed")])

    async def test_due_schedule_runs_once_and_moves_on(self):
        await self.add_due_schedule("r1")
        await scheduler.run_once()
        await scheduler.run_once()
        self.assertEqual([(s.repository_id, s.status) for s in await self.rows(Scan)], [("r1", "completed")])
        schedule, = await self.rows(ScheduledScan)
        self.assertIsNotNone(schedule.last_run)
        self.assertGreater(schedule.next_run, utc_now())

    async def test_failing_schedule_waits_and_does_not_block_others(self):
        self.broken_repos.add("repo1")
        await self.add_due_schedule("r1", minutes_late=10)
        await self.add_due_schedule("r2")
        await scheduler.run_once()
        await scheduler.run_once()
        self.assertEqual(
            sorted((s.repository_id, s.status) for s in await self.rows(Scan)),
            [("r1", "failed"), ("r2", "completed")],
        )
        self.assertTrue(all(s.next_run > utc_now() for s in await self.rows(ScheduledScan)))

    async def test_schedule_refused_by_plan_limit_does_not_block_others(self):
        async with self.session() as db:
            for n in (1, 2, 3):
                db.add(Scan(user_id="u1", repository_id=f"r{n}", status="completed"))
            await db.commit()
        await self.add_due_schedule("r4", minutes_late=10)
        await self.add_due_schedule("r1")
        await scheduler.run_once()
        self.assertEqual(sorted(s.repository_id for s in await self.rows(Scan)), ["r1", "r1", "r2", "r3"])


if __name__ == "__main__":
    unittest.main()
