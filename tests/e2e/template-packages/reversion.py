"""Copies a package ZIP under a new version number with a correct checksums.sha256 (test fixture only)."""
import hashlib, sys, zipfile
src, dst, old, new = sys.argv[1:5]
zin = zipfile.ZipFile(src)
items = {i.filename: zin.read(i.filename) for i in zin.infolist() if not i.is_dir()}
items['manifest.json'] = items['manifest.json'].replace(f'"version": "{old}"'.encode(), f'"version": "{new}"'.encode(), 1)
lines = []
for line in items['checksums.sha256'].decode().splitlines():
    digest, name = line.split(None, 1)
    name = name.lstrip('*').strip()
    if name in items:
        digest = hashlib.sha256(items[name]).hexdigest()
    lines.append(f'{digest}  {name}')
items['checksums.sha256'] = ('\n'.join(lines) + '\n').encode()
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
    for name, data in items.items():
        z.writestr(name, data)
