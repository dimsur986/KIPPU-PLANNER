# Build tanpa npm: deploy RC9 (CSS/font/vendor) + JS dari src/. Hanya sah bila kelas CSS tidak berubah.
import shutil,glob,os,re,hashlib
shutil.rmtree('dist',True);shutil.copytree('../rc9','dist')
for f in glob.glob('src/*'):
    if not f.endswith('input.css'): shutil.copy(f,'dist')
h=hashlib.sha1()
for f in sorted(glob.glob('dist/**',recursive=True)):
    if os.path.isfile(f) and not f.endswith('sw.js'): h.update(open(f,'rb').read())
s=open('dist/sw.js').read()
open('dist/sw.js','w').write(re.sub(r"kippu-[0-9a-f]{10}","kippu-"+h.hexdigest()[:10],s).replace('"icon-180.png",','"icon-180.png","icon-192.png","icon-512.png","icon-maskable-512.png",'))
