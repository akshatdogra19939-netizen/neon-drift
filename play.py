"""Local-only shortcut to the offline game. Ctrl+C stops the server."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
class Game(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ('/', '/Neon-Drift.html'):
            self.send_error(404)
            return
        html=Path(__file__).with_name('Neon-Drift.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(html)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(html)
if __name__=='__main__':
    ThreadingHTTPServer(('127.0.0.1',8764),Game).serve_forever()
