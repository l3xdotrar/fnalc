# Local server for FNALC. Like `python -m http.server`, but tells the browser to re-check every file
# on each load (Cache-Control: no-cache), so code changes show up without a hard refresh.
# Usage: python serve.py [port] [lan]
#   Default port 8123, bound to 127.0.0.1 so only this computer can reach it.
#   Add `lan` to let phones on the same Wi-Fi open it, for testing on an iPhone. Anyone on that network can then reach it.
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
    lan = 'lan' in sys.argv[2:]
    server = http.server.ThreadingHTTPServer(('0.0.0.0' if lan else '127.0.0.1', port), functools.partial(Handler, directory=root))
    print(f'Serving FNALC at http://localhost:{port}/')
    if lan:
        import socket
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(('10.255.255.255', 1))  # picks the Wi-Fi address; sends nothing
            print(f'On a phone on the same Wi-Fi: http://{s.getsockname()[0]}:{port}/')
        except OSError:
            pass
        finally:
            s.close()
    server.serve_forever()
