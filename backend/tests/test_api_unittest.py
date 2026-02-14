import re
import unittest
from fastapi.testclient import TestClient

from server import app


def _fill_path_params(path: str) -> str:
    # Replace {param} with a generic value that is likely accepted by endpoints
    return re.sub(r"\{[^}]+\}", "1", path)


class ApiTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_all_get_endpoints_return_200_or_401(self):
        routes = []
        for route in app.router.routes:
            try:
                methods = getattr(route, "methods", None)
                path = getattr(route, "path", None)
            except Exception:
                continue
            if not methods or not path:
                continue
            if not path.startswith("/api"):
                continue
            if "GET" in methods:
                # skip automatic docs/openapi endpoints
                if path in ("/api/openapi.json", "/api/docs", "/api/redoc"):
                    continue
                routes.append(path)

        assert routes, "No GET routes discovered under /api"

        for path in sorted(set(routes)):
            with self.subTest(path=path):
                test_path = _fill_path_params(path)
                resp = self.client.get(test_path)
                # Accept either 200 (public/healthy), 401 (auth required),
                # or other expected statuses like 302 (redirect) or 422
                self.assertIn(
                    resp.status_code,
                    (200, 401, 302, 422),
                    msg=f"{test_path} returned unexpected status {resp.status_code}",
                )


if __name__ == "__main__":
    unittest.main()
