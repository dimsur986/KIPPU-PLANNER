// Satu sesi untuk pratinjau, foto dan pengiriman kartu / stiker.
window.KippuExport = (() => {
  let session = null, generation = 0, editor;
  const modal = document.getElementById('modal-share');
  const notice = message => showToast(message, null, true);
  function current(s = session) {
    return !!s && s === session && s.trip === activeTrip() && s.collection === state.collectionId &&
      s.rev === KippuStore.revision() && s.epoch === appStore.ticket() && KippuStatus.is('READY');
  }
  function controls() {
    const s = session;
    const locked = !s || s.busy || s.loading || !s.ready;
    modal.querySelectorAll('#tk-share,#st-copy,#st-share,#st-download2,#btn-png').forEach(b=>{
      b.disabled = locked || !!s?.empty;
    });
    modal.setAttribute('aria-busy',String(!!s && !!locked));
  }
  function close() {
    generation++;
    session = null;
    modal.classList.add('hidden');
    editor?.dispose();
    ticketPhoto?.close();
    ticketPhoto = ticketBlob = null;
    ticketBox().replaceChildren();
    controls();
  }
  function invalidate() {
    if (session && (!current() || appStore.unsaved())) close();
  }
  async function check(s = session) {
    if (!KippuStatus.allow()) return false;
    await appStore.idle();
    if (appStore.unsaved() || appStore.failed() || !await KippuStatus.fresh()) return false;
    if ((s && !current(s)) || appStore.unsaved()) {
      if (session === s) close();
      notice('Data berubah. Buka Bagikan kembali.');
      return false;
    }
    return true;
  }
  function changed(empty = false) {
    if (!session) return;
    session.change++;
    session.empty = empty;
    controls();
  }
  async function open(initial) {
    close();
    const id = generation;
    if (!await check(null) || generation !== id) return;
    if (!activeTrip()) return notice('Buat trip dahulu.');
    const s = session = {trip:activeTrip(), collection:state.collectionId, epoch:appStore.ticket(),
      rev:KippuStore.revision(), change:0, photoId:0, ready:false};
    try {
      await openClassicTicket(s);
      if (!current(s)) return;
      await editor.open(s, initial);
      if (!current(s)) return;
      s.ready = true;
      window.KippuAccess?.shareReady();
      controls();
    } catch (e) {
      if (session === s) { close(); notice('Pratinjau gagal. Buka Bagikan kembali.'); }
      console.error(e);
    }
  }
  async function photo(input, apply) {
    const s = session;
    if (!current(s)) return;
    const file = input?.files[0], request = ++s.photoId;
    if (input?.id === 'st-photo') input.value = '';
    s.loading = true;
    changed(s.empty);
    try {
      const img = file ? await createImageBitmap(file) : null;
      if (!current(s) || request !== s.photoId) { img?.close(); return; }
      apply(img, file);
    } catch {
      if (current(s) && request === s.photoId) {
        apply(null);
        notice('Foto tidak dapat dibaca. Pilih foto lain.');
      }
    } finally {
      if (current(s) && request === s.photoId) { s.loading = false; controls(); }
    }
  }
  async function send(action) {
    const s = session;
    if (!current(s) || !s.ready || s.busy || s.loading || s.empty) return;
    if (action === 'copy' && (!navigator.clipboard?.write || !window.ClipboardItem))
      return notice('Salin tidak tersedia. Pakai Unduh PNG.');
    const change = s.change;
    s.busy = true;
    controls();
    const verify = async () => {
      if (!await check(s) || s.change !== change || s.empty || s.loading)
        throw Error('Pratinjau berubah. Ulangi ekspor.');
    };
    async function file() {
      await verify();
      const result = await editor.output();
      if (!result.blob?.size) throw Error('PNG gagal dibuat.');
      await verify();
      return new File([result.blob], result.name, {type:'image/png'});
    }
    try {
      if (action === 'copy') {
        const pending = file();
        pending.catch(()=>{});
        await navigator.clipboard.write([new ClipboardItem({'image/png':pending})]);
        if(current(s)) notice('Gambar disalin.');
      } else {
        const png = await file();
        if (action === 'share' && navigator.share && navigator.canShare?.({files:[png]}))
          await navigator.share({files:[png]});
        else saveBlob(png, png.name);
      }
    } catch(e) {
      if (current(s) && e.name !== 'AbortError')
        notice(s.change !== change ? 'Pratinjau berubah. Ulangi ekspor.' :
          action === 'download' ? 'Gagal membuat PNG. Coba lagi.' : 'Gagal membagikan gambar. Pakai Unduh PNG.');
    } finally {
      s.busy = false;
      if (s === session) controls();
    }
  }
  window.shareActiveTrip = open;
  window.downloadTicket = () => send('download');
  return {register: e => {editor=e;},close,invalidate,current,check,photo,changed,send};
})();
