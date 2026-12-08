"""Web de exemplo: lista em HTML os itens da api (variável API_URL)."""

import html
import json
import os
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def render_items(api_url):
    with urllib.request.urlopen(f"{api_url}/items", timeout=5) as response:
        items = json.load(response)["items"]
    rows = "".join(f"<li>{html.escape(item['name'])}</li>" for item in items)
    return f"<!doctype html><title>Items</title><ul>{rows}</ul>"


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/health":
            self.reply(200, "ok")
        elif self.path == "/":
            try:
                self.reply(200, render_items(os.environ.get("API_URL", "http://127.0.0.1:8000")))
            except OSError:
                self.reply(502, "api unavailable")
        else:
            self.reply(404, "not found")

    def reply(self, status, text):
        data = text.encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8000"))), Handler).serve_forever()
