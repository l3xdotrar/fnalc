# Local server for FNALC. Like `python -m http.server`, but tells the browser to re-check every file
# on each load (Cache-Control: no-cache), so code changes show up without a hard refresh.
# Usage: python serve.py [port]   (default 8123, bound to 127.0.0.1 so only this computer can reach it)
import functools
import http.server
import os
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    # Some Windows setups map .js to text/plain, which breaks ES modules.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    root = os.path.dirname(os.path.abspath(__file__))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=root))
    print(f'Serving FNALC at http://localhost:{port}/')
    server.serve_forever()
