"""A scan must never look clean when it couldn't read every file.

Run from backend/:  python -m unittest tests.test_scan_coverage
"""
import base64
import unittest

# Imported first: it sets the placeholder settings before the app loads
from tests import test_scan_triggers as triggers

import httpx

from models.scan import Scan

CLEAN = b"print('hello')"
LEAK = b"key = 'AKIA" + b"A" * 16 + b"'"


class ScanCoverageTests(unittest.IsolatedAsyncioTestCase):
    rows = triggers.ScanTriggerTests.rows

    async def asyncSetUp(self):
        self.files = {"a.py": CLEAN, "b.py": CLEAN, "c.py": CLEAN}
        self.replies = {}  # path -> responses to give before the real one
        self.requested = []
        self.truncated = False
        await triggers.ScanTriggerTests.asyncSetUp(self)

    def github(self, request):
        path = request.url.path
        if "/git/trees/" in path:
            tree = [{"type": "blob", "path": p, "size": len(c), "sha": f"sha{i}"} for i, (p, c) in enumerate(self.files.items())]
            return httpx.Response(200, json={"tree": tree, "truncated": self.truncated})
        name = list(self.files)[int(path.rsplit("/git/blobs/sha", 1)[1])]
        self.requested.append(name)
        if self.replies.get(name):
            reply = self.replies[name].pop(0)
            if isinstance(reply, Exception):
                raise reply
            return reply
        content = base64.encodebytes(self.files[name]).decode()
        return httpx.Response(200, json={"encoding": "base64", "content": content})

    async def scan(self):
        response = await self.api.post("/scan/r1")
        self.assertEqual(response.status_code, 200, response.text)
        saved, = await self.rows(Scan)
        body = response.json()
        self.assertEqual((body["status"], body["message"]), (saved.status, saved.error_message))
        return saved

    async def test_every_file_read_is_completed(self):
        scan = await self.scan()
        self.assertEqual((scan.status, scan.files_scanned, scan.error_message), ("completed", 3, None))

    async def test_refused_file_makes_the_scan_incomplete(self):
        self.replies["b.py"] = [httpx.Response(404)] * 2
        scan = await self.scan()
        self.assertEqual((scan.status, scan.files_scanned, scan.secrets_found), ("incomplete", 2, 0))
        self.assertIn("2 of 3 files", scan.error_message)

    async def test_request_limit_stops_early_and_keeps_findings(self):
        self.files["a.py"] = LEAK
        self.replies["b.py"] = [httpx.Response(403, headers={"X-RateLimit-Remaining": "0"})]
        scan = await self.scan()
        self.assertEqual((scan.status, scan.files_scanned, scan.secrets_found), ("incomplete", 1, 1))
        self.assertIn("1 of 3 files", scan.error_message)
        self.assertIn("request limit", scan.error_message)
        self.assertEqual(self.requested, ["a.py", "b.py"])

    async def test_brief_failure_is_retried(self):
        self.replies["a.py"] = [httpx.ReadTimeout("slow")]
        self.replies["b.py"] = [httpx.Response(502)]
        self.assertEqual((await self.scan()).status, "completed")

    async def test_cut_short_file_list_is_incomplete(self):
        self.truncated = True
        scan = await self.scan()
        self.assertEqual((scan.status, scan.files_scanned), ("incomplete", 3))
        self.assertIn("too large", scan.error_message)

    async def test_large_files_and_awkward_names_are_read(self):
        self.files = {"big.txt": CLEAN * 100_000 + b"\n" + LEAK, "notes #1?.txt": LEAK}
        scan = await self.scan()
        self.assertEqual((scan.status, scan.secrets_found), ("completed", 2))

    async def test_skipped_types_do_not_count_as_unread(self):
        self.files["logo.png"] = CLEAN
        scan = await self.scan()
        self.assertEqual((scan.status, scan.files_scanned), ("completed", 3))


if __name__ == "__main__":
    unittest.main()
