// Berbagi: ringkasan teks trip (fungsi murni)
(function (g) {
  const ticketText = ({ trip, s, lines, date, simulated, fmt }) => [
    `KIPPU · BOARDING PASS · ${date}${simulated ? ' · SIMULASI' : ''}`,
    `${trip.name} (${trip.meta})`,
    '',
    `Base Weight : ${fmt(s.base)}${s.base > 0 && s.base <= 5000 ? ' (≤5 kg ✓)' : ''}`,
    `Worn        : ${fmt(s.worn)}`,
    `Consumable  : ${fmt(s.consumable)}`,
    `Total Pack  : ${fmt(s.total)}`,
    `Skin-Out    : ${fmt(s.skinOut)}`,
    '',
    'Isi tas:',
    ...lines.map(({ g: x, qty }) => `- ${qty > 1 ? qty + '× ' : ''}${x.name}: ${fmt(x.weight * qty)}`),
    '',
    '#PackLightStayCurious'
  ].join('\n');
  g.KippuShare = { ticketText };
})(typeof window === 'undefined' ? globalThis : window);
