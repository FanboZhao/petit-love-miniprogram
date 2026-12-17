"""python3 scripts/serve.py [port] -- local preview, no external dependencies."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import sys

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.wxss': 'text/css; charset=utf-8'}
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parent.parent), **kwargs)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def do_GET(self):
        if self.path.split('?')[0] == '/':
            self.send_response(302)
            self.send_header('Location', '/preview/')
            self.end_headers()
        else:
            super().do_GET()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
print(f'小店预览：http://localhost:{port}/preview/', flush=True)
ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
