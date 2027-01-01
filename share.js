// Berbagi: ringkasan teks trip (fungsi murni)
(function (g) {
  // Lencana tetap terpisah dari target pribadi serta kesiapan tas.
  const limit=5000;
  const weightMark=grams=>Number.isFinite(grams) && grams>0 && grams<=limit ? '≤ 5 kg' : '';
  const ticketText = ({ trip, s, lines, date, simulated, fmt }) => [
    `KIPPU · BOARDING PASS · ${date}${simulated ? ' · SIMULASI' : ''}`,
    `${trip.name} (${trip.meta})`,
    '',
    `Base Weight : ${fmt(s.base)}${weightMark(s.base) ? ' (' + weightMark(s.base) + ')' : ''}`,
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
  g.KippuShare = { ticketText, limit, weightMark };
})(typeof window === 'undefined' ? globalThis : window);
