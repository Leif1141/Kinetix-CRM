"""List every module the start needs in index.html, so the browser fetches them side by side instead of one import level
after the other. Run by tools/harness/build.py; the result is part of the commit."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def closure(path, seen):
    if path in seen:
        return seen
    seen.append(path)
    src = open(os.path.join(ROOT, path), encoding='utf-8').read()
    for m in re.finditer(r"^\s*(?:import|export)\b[^'\"\n]*?from\s*'(\.[^']+)'|^import '(\.[^']+)'", src, re.M):
        closure(os.path.normpath(os.path.join(os.path.dirname(path), m[1] or m[2])).replace(os.sep, '/'), seen)
    return seen


def write():
    f = os.path.join(ROOT, 'index.html')
    html = open(f, encoding='utf-8', newline='').read()
    mods = closure('src/main.js', [])
    nl = '\r\n' if '\r\n' in html else '\n'
    block = '<!-- preload:start (tools/preload.py) -->' + nl + ''.join('<link rel="modulepreload" href="%s">%s' % (m, nl) for m in mods) + '<!-- preload:end -->'
    new = re.sub(r'<!-- preload:start.*?preload:end -->', lambda _: block, html, flags=re.S)
    if new != html:
        open(f, 'w', encoding='utf-8', newline='').write(new)
    return len(mods)


if __name__ == '__main__':
    print(write(), 'modules preloaded')
