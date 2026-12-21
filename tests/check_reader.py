"""在回环临时端口验收阅读器，不启动导航、语音服务或部署脚本。"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import threading


ROOT = Path(__file__).resolve().parents[1]
BASELINE = 'c9a7f4093c25c52a090425381d4a880652a59b53'


class SiteHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        if args and str(args[0]).startswith('code '):
            super().log_message(*args)


def main():
    baseline = subprocess.check_output(
        ['git', 'show', BASELINE + ':site/diagrams.json'], cwd=ROOT)
    handler = partial(SiteHandler, directory=str(ROOT / 'site'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f'http://127.0.0.1:{server.server_port}/'
            subprocess.run(['node', 'tests/reader.mjs', base], cwd=ROOT,
                           input=baseline, timeout=120, check=True)
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
