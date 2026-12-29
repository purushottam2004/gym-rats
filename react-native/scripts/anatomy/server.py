"""Serve the render page on localhost and save the frames it posts back. Usage: server.py <web-dir> <frames-dir>"""
import http.server, os, re, sys

ROOT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_POST(self):
        match = re.match(r"^/save\?f=([A-Za-z0-9_\-]+\.jpg)$", self.path)
        if not match:
            self.send_error(400)
            return
        data = self.rfile.read(int(self.headers["Content-Length"]))
        with open(os.path.join(OUT, match.group(1)), "wb") as fh:
            fh.write(data)
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass

http.server.ThreadingHTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
