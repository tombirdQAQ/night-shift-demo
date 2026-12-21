from pathlib import Path
import sys,hashlib,json,shutil
site=Path('site')
source=Path('../slides')
if '--from-slides' in sys.argv and (source/'index.html').exists():
    for p in source.rglob('*'):
        if not p.is_file() or p.name in {'.DS_Store','start.command','opening.m4a','finale.m4a','mail-desktop-1280x720.png','achievements.png','rhythm.json'}: continue
        target=site/p.relative_to(source)
        target.parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(p,target)
    index=site/'index.html'
    index.write_text(index.read_text().replace('</body>','<script src="offline.js"></script>\n</body>'))
worker=Path('worker.js').read_text(encoding='utf-8')
digest=hashlib.sha256(worker.encode())
files=[]
for p in sorted(site.rglob('*'), key=lambda x: x.relative_to(site).as_posix()):
    if not p.is_file() or p.name in {'sw.js','_headers','.DS_Store'}: continue
    path='/' if p.name=='index.html' else '/'+p.relative_to(site).as_posix()
    if path == '/cue.html': path = '/cue'
    files.append(path)
    digest.update(path.encode())
    digest.update(p.read_bytes())
version='night-shift-'+digest.hexdigest()[:16]
(site/'sw.js').write_bytes((f'const version = "{version}", files = {json.dumps(files)};\n'+worker).encode('utf-8'))
print(version,len(files))
