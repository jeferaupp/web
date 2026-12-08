import io
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app  # noqa: E402


class WebTest(unittest.TestCase):
    def test_renders_escaped_items_from_api(self):
        body = io.BytesIO(json.dumps({"items": [{"id": 1, "name": "<b>"}]}).encode())
        with mock.patch.object(app.urllib.request, "urlopen", return_value=body) as urlopen:
            page = app.render_items("http://api:8000")
        self.assertIn("<li>&lt;b&gt;</li>", page)
        self.assertEqual(urlopen.call_args.args[0], "http://api:8000/items")


if __name__ == "__main__":
    unittest.main()
