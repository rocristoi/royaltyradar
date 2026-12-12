"""Builds a browsable preview of the design screens.

    python3 preview/build.py            build preview/site once
    python3 preview/build.py --serve    build, then serve http://localhost:4173 (rebuilds on each page load)

The .dc.html files come from a design editor and expect its ./support.js, which is not in the package.
runtime.js is a small stand-in for it, written only for previewing. Never ship it.
No dependencies: standard Python 3 only.
"""
import glob, http.server, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'package', 'design', 'screens')
OUT = os.path.join(HERE, 'site')


def build():
    os.makedirs(OUT, exist_ok=True)
    screens = {}
    stamp = int(time.time() * 1000)  # stops the browser from reusing an old support.js
    for path in sorted(glob.glob(os.path.join(SRC, '*.dc.html'))):
        name = os.path.basename(path)
        text = open(path, encoding='utf8').read()
        screens[name[:-len('.dc.html')]] = text
        with open(os.path.join(OUT, name), 'w', encoding='utf8') as f:
            f.write(text.replace('./support.js', './support.js?v=%d' % stamp))
    runtime = open(os.path.join(HERE, 'runtime.js'), encoding='utf8').read()
    with open(os.path.join(OUT, 'support.js'), 'w', encoding='utf8') as f:
        f.write('const SRC=' + json.dumps(screens, ensure_ascii=False) + ';\n' + runtime)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=OUT, **k)

    def do_GET(self):
        if self.path == '/':
            self.send_response(302)
            self.send_header('Location', '/Main.dc.html')
            self.end_headers()
            return
        if self.path.split('?')[0].endswith('.dc.html'):
            build()
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    build()
    print('Built', os.path.normpath(OUT))
    if '--serve' in sys.argv:
        port = int(os.environ.get('PORT', 4173))
        print('Open http://localhost:%d' % port)
        http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
