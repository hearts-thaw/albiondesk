"""Serve AlbionDesk on the local machine with the Python standard library."""

import argparse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8776
WEB = Path(__file__).resolve().parent / "web"
MIME = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}
ASSETS = {"/" + p.name: p for p in WEB.iterdir() if p.suffix in MIME and p.is_file() and not p.is_symlink()}
ASSETS["/"] = WEB / "index.html"


class Desk(BaseHTTPRequestHandler):
    def do_GET(self):
        path = ASSETS.get(self.path)
        if path is None or self.headers.get("Host") not in (f"localhost:{PORT}", f"127.0.0.1:{PORT}"):
            self.send_error(404)
            return
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", MIME[path.suffix] + "; charset=utf-8")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true", help="Skip opening a browser tab")
    args = parser.parse_args()
    url = f"http://localhost:{PORT}/"
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Desk)
    except OSError as exc:
        raise SystemExit(f"Cannot start AlbionDesk on {url} Close any earlier launcher. {exc}") from exc
    with server:
        print(f"Open {url} in your browser. Press Ctrl+C to stop.")
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
