"""Satu perintah QA: npm run qa

Variabel lingkungan (folder berisi index.html):
  V212_DIST RC5_DIST RC8_DIST RC6E_DIST  deploy lama untuk uji upgrade
  DEPLOY_DIST                            hasil ekstraksi Deploy ZIP, dibandingkan dengan dist
  CHROMIUM  (opsional) executable Chromium    QA_JOBS (bawaan 3)    QA_LOG folder log

Status: PASS, FAIL, SKIPPED (prasyarat tidak diberikan), BLOCKED (tahap sebelumnya gagal).
Exit 0 semua PASS; 1 ada FAIL/BLOCKED; 2 tidak ada kegagalan tetapi ada SKIPPED."""
import filecmp, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG = Path(os.getenv('QA_LOG') or tempfile.mkdtemp(prefix='kippu-qa-'))
DIST = str(ROOT / 'dist')
PY = sys.executable

def env_dir(name):
    value = os.getenv(name)
    return str(Path(value).resolve()) if value and (Path(value) / 'index.html').is_file() else None

def py(script, *args): return [PY, f'tests/{script}', *args]

def execute(name, command):
    start = time.time()
    try:
        done = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, timeout=280)
        out, code = done.stdout + done.stderr, done.returncode
    except subprocess.TimeoutExpired:
        out, code = 'melewati batas waktu 280 detik', 1
    failed = code != 0 or re.search(r'^(GAGAL|FAIL)(?! 0 )', out, re.M)
    LOG.mkdir(parents=True, exist_ok=True)
    (LOG / (re.sub(r'\W+', '_', name) + '.log')).write_text(out)
    status = 'FAIL' if failed else 'PASS'
    print(f'{status:8}{name} ({time.time() - start:.0f} s)', flush=True)
    if failed: print(out[-2500:])
    return name, status

def tree_diff(a, b):
    listing = lambda root: {str(p.relative_to(root)) for p in Path(root).rglob('*') if p.is_file()}
    one, two = listing(a), listing(b)
    return sorted(one ^ two) + sorted(f for f in one & two if not filecmp.cmp(Path(a) / f, Path(b) / f, shallow=False))

def main():
    if not __debug__: sys.exit('Jalankan tanpa -O agar assert aktif')
    old = {name: env_dir(name) for name in ('V212_DIST', 'RC5_DIST', 'RC8_DIST', 'RC6E_DIST')}
    npm = shutil.which('npm') or 'npm'
    results = [execute('unit (npm test)', [npm, 'test']), execute('build', [npm, 'run', 'build'])]
    groups = [(f'bawaan {t}', py(f'{t}.py'), ()) for t in ('integrity', 'e2e', 'regress', 'rollback', 'restore', 'sync', 'stress')]
    groups += [
        ('bawaan audit', py('audit.py', DIST), ()),
        ('bawaan rc6 (file RC5)', py('rc6.py', DIST, old['RC5_DIST']), ('RC5_DIST',)),
        ('bawaan rc7', py('rc7.py', DIST), ()),
        ('bawaan rc8', py('rc8.py'), ()),
        ('revisi antar-tab', py('test_revision.py', DIST), ()),
        ('snapshot, konflik, grup UI, 48 layout, tiket', py('release.py', DIST), ()),
        ('grup A-B-A dan QR kamera simulasi', py('group_qr.py', DIST), ()),
        ('A database terblokir (fixture v1)', py('blocked.py', DIST), ()),
        ('A database terblokir (upgrade asli RC6e)', py('blocked.py', DIST, old['RC6E_DIST']), ('RC6E_DIST',)),
        ('B kegagalan database', py('failures.py', DIST), ()),
        ('C tiket', py('ticket.py', DIST), ()),
        ('D data besar', py('large.py', DIST), ()),
        ('F Hop 25', py('hop25.py', DIST), ()),
        ('G PWA dan mobile', py('pwa.py', DIST), ()),
        ('upgrade normal 2.1.2/RC5/RC8/RC6e', py('upgrade_check.py', DIST, old['V212_DIST'], old['RC5_DIST'], old['RC8_DIST'], old['RC6E_DIST']), tuple(old)),
    ]
    runnable = []
    for name, command, needs in groups:
        missing = [n for n in needs if not old[n]]
        if missing: results.append((name, 'SKIPPED')); print(f'SKIPPED {name}: set {", ".join(missing)}')
        elif results[1][1] != 'PASS': results.append((name, 'BLOCKED')); print(f'BLOCKED {name}: build gagal')
        else: runnable.append((name, command))
    with ThreadPoolExecutor(int(os.getenv('QA_JOBS') or 3)) as pool:
        results += pool.map(lambda group: execute(*group), runnable)
    deploy = env_dir('DEPLOY_DIST')
    if not deploy:
        results.append(('dist identik dengan Deploy', 'SKIPPED')); print('SKIPPED dist identik dengan Deploy: set DEPLOY_DIST')
    else:
        diff = tree_diff(DIST, deploy)
        results.append(('dist identik dengan Deploy', 'FAIL' if diff else 'PASS')); print(results[-1][1], 'dist identik dengan Deploy', diff[:10] or '')
    count = {s: sum(r[1] == s for r in results) for s in ('PASS', 'FAIL', 'SKIPPED', 'BLOCKED')}
    print('\nRingkasan:', ', '.join(f'{k} {v}' for k, v in count.items()), f'(log: {LOG})')
    sys.exit(1 if count['FAIL'] or count['BLOCKED'] else 2 if count['SKIPPED'] else 0)

main()
