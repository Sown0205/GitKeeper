Backend API tests (unittest)

Run these tests without pytest. They use Python's builtin `unittest` and FastAPI's `TestClient`.

From the project root run:

```bash
python -m unittest discover -s backend/tests
```

This will import `backend.server` and execute the `TestClient`-based tests.

If you prefer to run the single test file directly:

```bash
python -m unittest backend.tests.test_api_unittest
```
