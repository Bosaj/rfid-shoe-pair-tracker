"""The web simulator is tested against tests/fixtures/engine_cases.json.
This fails if core.py changed and the fixtures were not regenerated
(PYTHONPATH=src python scripts/make_fixtures.py)."""

import importlib.util
import os
import unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


class TestWebFixtures(unittest.TestCase):
    def test_fixtures_match_python_engine(self):
        spec = importlib.util.spec_from_file_location("make_fixtures", os.path.join(ROOT, "scripts", "make_fixtures.py"))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        with open(mod.FIXTURE, encoding="utf-8") as fh:
            self.assertEqual(fh.read(), mod.render(), "Run scripts/make_fixtures.py and commit the result.")


if __name__ == "__main__":
    unittest.main()
