function simulateQrScan() { showToast('Pemindai belum siap. Muat ulang aplikasi.'); }
    function today() {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }

    async function copyTicketText() { if (!await KippuStatus.fresh()) return;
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
        cat.value = g.category;
      }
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
      document.getElementById('modal-gear').classList.add('hidden');
      document.getElementById('modal-trip').classList.add('hidden');
      document.getElementById('modal-share').classList.add('hidden');
    }



    function toggleUnit() { if (!KippuStatus.allow()) return;
      state.unit = state.unit === 'metric' ? 'imperial' : 'metric';
      persist();
      render();
    }







    