"""Run the site on this computer: python serve.py, then open http://localhost:8494"""
import functools
import http.server
import sys
from pathlib import Path


class Site(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript", ".bin": "application/octet-stream", ".woff2": "font/woff2"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8494
    where = Path(__file__).parent / "site"   # only this folder is served
    print(f"Promise Check: http://localhost:{port}", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Site, directory=where)).serve_forever()
