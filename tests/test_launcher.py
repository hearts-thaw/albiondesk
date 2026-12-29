"""Check the launcher's public paths in a separate process."""

import os
import subprocess
import sys
import time
import unittest
from http.client import HTTPConnection
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def request(path, host="localhost:8776"):
    conn = HTTPConnection("127.0.0.1", 8776, timeout=5)
    try:
        conn.request("GET", path, headers={"Host": host})
        response = conn.getresponse()
        return response.status, response.getheader("Content-Type"), response.read()
    finally:
        conn.close()


class LauncherTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cmd = ["cmd.exe", "/d", "/c", "Start.cmd"] if os.name == "nt" else [
            sys.executable, "serve.py", "--no-browser"
        ]
        cls.process = subprocess.Popen(
            cmd, cwd=ROOT, env={**os.environ, "ALBIONDESK_NO_BROWSER": "1"},
            stdin=subprocess.DEVNULL,
        )
        cls.addClassCleanup(cls.stop)
        for _ in range(80):
            if cls.process.poll() is not None:
                raise RuntimeError("The launcher exited early. Check port 8776.")
            try:
                request("/")
                return
            except ConnectionRefusedError:
                time.sleep(0.15)
        raise TimeoutError("AlbionDesk did not start")

    @classmethod
    def stop(cls):
        if cls.process.poll() is None:
            if os.name == "nt":
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(cls.process.pid)], check=True)
            else:
                cls.process.terminate()
            cls.process.wait(timeout=10)

    def test_assets(self):
        for file in (ROOT / "web").iterdir():
            if file.suffix not in (".js", ".css", ".svg", ".html"):
                continue
            with self.subTest(asset=file.name):
                status, mime, body = request("/" + file.name)
                self.assertEqual(status, 200)
                self.assertEqual(body, file.read_bytes())
                if file.suffix == ".js":
                    self.assertIn("javascript", mime)
        self.assertEqual(request("/"), request("/index.html"))

    def test_private_paths(self):
        for path in ("/config.yaml", "/../serve.py", "/.git/config", "/unknown"):
            self.assertEqual(request(path)[0], 404)
        self.assertEqual(request("/", "example.invalid")[0], 404)


if __name__ == "__main__":
    unittest.main()
