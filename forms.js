function simulateQrScan() { showToast('Pemindai belum siap. Muat ulang aplikasi.'); }
    function today() {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }

    async function copyTicketText() {
      if (!await KippuExport.check() || !activeTrip()) return;
      const trip = activeTrip(), s = getTripStats(trip);
      const text = KippuShare.ticketText({ trip, s, lines: tripLines(trip), date: today(), simulated: simulating(trip), fmt: formatWeight });
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        const area = document.createElement('textarea');
        area.value = text;
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (!ok) return showToast('Gagal menyalin teks.');
      }
      showToast('Ringkasan trip disalin!');
    }

    function openGearModal(id) { if (!KippuStatus.allow()) return;
      const g = state.gear.find(x => x.id === id);
      const cat = document.getElementById('gear-cat');
      document.querySelector('#modal-gear form').reset();
      document.getElementById('gear-edit-id').value = g ? g.id : '';
      document.getElementById('gear-modal-title').textContent = g ? 'Edit Gear' : 'Tambah Gear ke Locker';
      document.getElementById('gear-submit').textContent = g ? 'Simpan Perubahan' : 'Simpan ke Locker';
      if (g) {
        if (![...cat.options].some(o => o.value === g.category)) cat.add(new Option(g.category));
        document.getElementById('gear-name').value = g.name;
        document.getElementById('gear-weight').value = g.weight;
        document.getElementById('gear-type').value = g.type;
        document.getElementById('gear-brand').value = g.brand || '';
        document.getElementById('gear-source').value = g.weightSource || '';
        cat.value = g.category;
      }
      document.getElementById('gear-details').open=!!g;
      cat.onchange=()=>document.getElementById('gear-category-name').textContent=cat.value;
      cat.onchange();
      // Checkbox "sekaligus tambahkan ke trip aktif": hanya relevan saat menambah gear baru
      const trip = activeTrip(), addRow = document.getElementById('gear-add-trip-row'), addBox = document.getElementById('gear-add-trip');
      addRow.hidden = !!g || !trip;
      if (!g && trip) {
        document.getElementById('gear-add-trip-label').textContent = `Sekaligus tambahkan ke trip aktif (${trip.name})`;
        addBox.checked = true;
      }
      // Tombol Hapus Gear: hanya muncul saat mengedit gear yang sudah ada
      document.getElementById('gear-delete-btn').hidden = !g;
      document.getElementById('modal-gear').classList.remove('hidden');
    }
    function openTripModal(id) { if (!KippuStatus.allow()) return;
      const t = state.trips.find(x => x.id === id), $ = i => document.getElementById(i);
      document.querySelector('#modal-trip form').reset();
      $('trip-edit-id').value = t ? t.id : '';
      $('trip-modal-title').textContent = t ? 'Edit Trip' : 'Buat Trip Baru';
      $('trip-submit').textContent = t ? 'Simpan Perubahan' : 'Buat Trip';
      if (t) { $('trip-name').value = t.name; $('trip-meta').value = t.meta; }
      $('trip-mountain').value = t?.mountain || '';
      KippuV3.hint();
      $('modal-trip').classList.remove('hidden');
    }


    function closeModals() {
      window.KippuExport?.close();
      document.getElementById('modal-gear').classList.add('hidden');
      document.getElementById('modal-trip').classList.add('hidden');
      document.getElementById('modal-share').classList.add('hidden');
    }



    function toggleUnit() { if (!KippuStatus.allow()) return;
      state.unit = state.unit === 'metric' ? 'imperial' : 'metric';
      persist();
      render();
    }

    // Drag handle Bottom Sheet Gear: geser ke bawah untuk menutup
    (() => {
      const handle = document.getElementById('gear-sheet-handle'), sheet = document.getElementById('gear-sheet');
      let startY = 0, dragging = false;
      handle.addEventListener('pointerdown', e => {
        dragging = true; startY = e.clientY;
        sheet.style.transition = 'none';
        handle.setPointerCapture(e.pointerId);
      });
      handle.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dy = Math.max(0, e.clientY - startY);
        sheet.style.transform = `translateY(${dy}px)`;
      });
      const release = e => {
        if (!dragging) return;
        dragging = false;
        const dy = Math.max(0, e.clientY - startY);
        sheet.style.transition = '';
        sheet.style.transform = '';
        if (dy > 80) closeModals();
      };
      handle.addEventListener('pointerup', release);
      handle.addEventListener('pointercancel', release);
    })();







    