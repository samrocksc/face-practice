#!/usr/bin/env python3
# serve.py
# Development server for Interview Practice. Same behaviour as
# `python3 -m http.server`, but always sends Cache-Control: no-store so a
# normal refresh always picks up fresh JS and CSS. Without this, browsers
# heuristically cache the old stylesheet against new JavaScript and the
# layout breaks until a hard refresh.

import argparse

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(
        description="Serve the app with cache busting disabled.",
    )
    parser.add_argument(
        "port",
        nargs="?",
        type=int,
        default=8080,
        help="Port to listen on (default: 8080)",
    )
    args = parser.parse_args()

    server = ThreadingHTTPServer(("", args.port), NoCacheHandler)
    print(f"Serving on http://localhost:{args.port} (Cache-Control: no-store)")
    server.serve_forever()


if __name__ == "__main__":
    main()
