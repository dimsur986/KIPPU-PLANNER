// Status penyimpanan: satu-satunya penentu apakah data aktif boleh dipakai.
// INITIALIZING, BLOCKED, ERROR: data utama belum terbaca; isi aplikasi disembunyikan.
// READ_ONLY: data terbaca tetapi tidak lolos validasi; hanya bisa dilihat dan diselamatkan.
// READY: data terbaca dan terverifikasi; semua tindakan diizinkan.
(function (g) {
  const TEXT = {
    INITIALIZING: ['Membuka data…', 'Data Anda sedang dibaca.'],
    BLOCKED: ['Pembaruan penyimpanan tertunda', 'Tutup tab KIPPU Planner lainnya, kemudian muat ulang aplikasi. Data Anda belum berhasil dibaca.'],
    ERROR: ['Data belum bisa dibuka', 'Data Anda belum berhasil dibaca dan tidak diganti.'],
    READ_ONLY: ['Mode baca saja', 'Data terbaca tetapi bermasalah. Ekspor, berbagi, dan perubahan dimatikan.']
  };
  let status = 'INITIALIZING', detail = '', app = {};
  const is = name => status === name;

  function button(parent, label, onclick, id) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = onclick;
    if (id) b.id = id;
    parent.append(b);
  }

  function draw() {
    const panel = document.getElementById('storage-panel');
    const unread = !is('READY') && !is('READ_ONLY');
    document.documentElement.dataset.storage = status;
    document.querySelector('#app > main').hidden = unread;
    document.querySelector('#app > nav').inert = unread;
    panel.hidden = is('READY');
    panel.replaceChildren();
    if (is('READY')) return;
    const title = document.createElement('strong'), body = document.createElement('p');
    title.textContent = TEXT[status][0];
    body.textContent = [TEXT[status][1], detail].filter(Boolean).join(' ');
    panel.append(title, body);
    if (is('INITIALIZING')) return;
    if (is('READ_ONLY') && app.rawData()) button(panel, 'Data bermasalah: ekspor dan koreksi', () => app.repair(), 'repair');
    if (is('ERROR') && app.rawData()) button(panel, 'Unduh data mentah', () => app.downloadRaw());
    if (!is('READ_ONLY')) button(panel, 'Coba Lagi', () => app.retry(), 'storage-retry');
    button(panel, 'Muat data terbaru', () => location.reload(), 'storage-reload');
  }

  function set(next, why = '') {
    status = next; detail = why;
    app.changed(status);
    if (!is('READY')) app.closeAll();
    draw();
  }

  function allow() {
    if (is('READY')) return true;
    app.toast(TEXT[status].join('. '), null, true);
    return false;
  }

  // Lapisan fungsi: berlaku juga untuk pemanggilan langsung, form, dan tautan masuk
  const guard = fn => (...args) => {
    if (allow()) return fn(...args);
    args[0]?.preventDefault?.();
  };
  const guardAll = actions => Object.fromEntries(Object.entries(actions).map(([name, fn]) => [name, guard(fn)]));

  // Cek revisi tanpa mengadopsinya; tab usang dikunci sampai dimuat ulang.
  async function fresh() {
    if (!allow()) return false;
    try {
      if (!g.KippuStore.stale(await g.KippuStore.peek())) return allow();
      set('ERROR', 'Data sudah diubah di tab lain. Muat ulang untuk memuat data terbaru.');
    } catch (e) { set('ERROR', 'Revisi data tidak dapat diperiksa. Muat ulang aplikasi.'); }
    document.getElementById('modal-share')?.classList.add('hidden');
    return false;
  }
  g.KippuStatus = { fresh, configure: options => { app = options; }, set, is, allow, guard, guardAll, note: why => { detail = why; draw(); } };
})(window);
