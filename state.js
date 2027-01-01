const STORAGE_KEY = 'kippu_planner_mvp_v1';

    const DEFAULT_STATE = {
      unit: 'metric',
      dark: false,
      activeTripId: 't1',
      gear: [
        { id: 'g2', name: 'Wind Shell Jacket', weight: 115, type: 'base', category: 'Apparel' },
        { id: 'g3', name: 'Headlamp + Battery', weight: 65, type: 'base', category: 'Essentials' },
        { id: 'g4', name: 'First Aid Mini Kit', weight: 90, type: 'base', category: 'Essentials' },
        { id: 'g5', name: 'Trail Running Shoes', weight: 560, type: 'worn', category: 'Apparel' },
        { id: 'g6', name: 'Air Minum (1.5 L)', weight: 1500, type: 'consumable', category: 'Kitchen & Water' },
        { id: 'g7', name: 'Snack & Trail Mix', weight: 320, type: 'consumable', category: 'Kitchen & Water' },
      ],
      trips: [
        { id: 't1', name: 'Day Hike Ringkas', meta: '1 Hari • Tropis Ringan', items: ['g2', 'g3', 'g4', 'g5', 'g6', 'g7'] },
        { id: 't2', name: 'Fastpacking Akhir Pekan', meta: '2D1N • Simulasi', items: ['g2', 'g3', 'g5'] },
      ]
    };

    const { TYPES, safeId, validate, stats, isLegacySample, validateGroup, groupTotals, isLegacyRow, syncGroup, cleanIncoming, repair } = KippuCore;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // Migrasi data lama (items: ['g1']) ke [{ id, qty }] sekaligus membersihkan data tidak valid
    // Kode trip (mis. DHR-01): dibuat sekali, unik, lalu ikut tersimpan
    function assignTripCodes(trips) {
      const used = new Set();
      let changed = false;
      const missing = trips.filter(t => {
        if (!/^[A-Z0-9]{1,3}-\d{2,3}$/.test(t.code) || used.has(t.code)) return true;
        used.add(t.code);
        return false;
      });
      missing.forEach(t => {
        const prefix = (String(t.name).toUpperCase().match(/[A-Z0-9]+/g) || ['TRP']).map(w => w[0]).join('').slice(0, 3);
        let n = 1, code;
        do code = `${prefix}-${String(n++).padStart(2, '0')}`; while (used.has(code));
        used.add(code);
        t.code = code;
        changed = true;
      });
      return changed;
    }

    function normalizeState(raw) {
      const isObj = v => v && typeof v === 'object';
      const gear = (Array.isArray(raw?.gear) ? raw.gear : []).filter(g => isObj(g) && g.id).map(g => ({
        id: safeId(g.id),
        name: String(g.name || 'Tanpa nama'),
        weight: Math.max(0, Math.round(Number(g.weight) || 0)),
        type: TYPES.includes(g.type) ? g.type : 'base',
        category: String(g.category || 'Essentials'),
        ...(KippuCore.WEIGHT_SOURCES.includes(g.weightSource) && {weightSource:g.weightSource}),
        ...(typeof g.brand === 'string' && g.brand.trim() && { brand: g.brand.trim().slice(0, 80) }),
        ...(/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(g.photo) && { photo: g.photo })
      }));
      const known = new Set(gear.map(g => g.id));
      const trips = (Array.isArray(raw?.trips) ? raw.trips : []).filter(isObj).map((t, n) => {
        const items = new Map();
        const ghosted = new Set();
        const packed = new Set(), override = new Map(), collected = new Set(), zone = new Map();
        (Array.isArray(t.items) ? t.items : []).forEach(it => {
          if (isObj(it) && it.packed) packed.add(safeId(it.id));
          if (isObj(it) && it.ghosted) ghosted.add(safeId(it.id));
          if (isObj(it) && it.collected) collected.add(safeId(it.id));
          if (isObj(it) && ['bottom', 'core', 'quick'].includes(it.zone)) zone.set(safeId(it.id), it.zone);
          if (isObj(it) && TYPES.includes(it.typeOverride)) override.set(safeId(it.id), it.typeOverride);
          const id = safeId(isObj(it) ? it.id : it);
          const qty = isObj(it) ? Math.floor(Number(it.qty ?? 1)) : 1;
          if (known.has(id) && qty >= 1) items.set(id, Math.min(99, (items.get(id) || 0) + qty));
        });
        return {
          id: safeId(t.id || `t_${n}`),
          name: String(t.name || 'Trip'),
          meta: String(t.meta || 'Rencana'),
          ...(t.code && { code: String(t.code) }),
          ...(t.mountain && { mountain: String(t.mountain) }),
          ...(t.days >= 1 && { days: Math.min(14, Math.round(t.days)) }),
          ...(/^\d{4}-\d\d-\d\d$/.test(t.doneAt) && { doneAt: t.doneAt }),
          targetBase: Math.max(0, Math.round(Number(t.targetBase) || 0)),
          items: [...items].map(([id, qty]) => ({ id, qty, packed: packed.has(id), typeOverride: override.get(id) || null, ...(ghosted.has(id) && { ghosted: true }), ...(collected.has(id) && { collected: true }), ...(zone.has(id) && { zone: zone.get(id) }) }))
        };
      });
      assignTripCodes(trips);
      const active = safeId(raw?.activeTripId);
      return {
        ...(raw?.collectionId ? { collectionId: safeId(raw.collectionId) } : {}),
        schemaVersion: 3,
        lang: raw?.lang === 'en' ? 'en' : 'id',
        swap: raw?.swap !== false,
        unit: raw?.unit === 'imperial' ? 'imperial' : 'metric',
        dark: !!raw?.dark,
        night: !!raw?.night,
        activeTripId: trips.some(t => t.id === active) ? active : (trips[0]?.id || ''),
        gear, trips
      };
    }

    // Cermin status penyimpanan (lihat status.js)
    let readOnly = true, ready = false;
