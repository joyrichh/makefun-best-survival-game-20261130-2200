const drawings = {
  wood: '<path fill="#684c31" d="M4 13 20 5l9 7v9l-16 8-9-7z"/><path fill="#b18a51" d="m4 13 9 7 16-8-9-7z"/><path fill="#8d683d" d="M13 20v9l16-8v-9z"/><path fill="#d0ae70" d="m7 13 6 4 12-6-5-4z"/><path fill="none" stroke="#54462e" stroke-width="2" d="m15 20 12-6M15 25l12-6"/>',
  stone: '<path fill="#6d7f78" d="m3 23 3-13 10-6 12 8 2 12-12 5z"/><path fill="#a7b5a0" d="m6 10 10-6 12 8-13 3z"/><path fill="#8a9c91" d="m6 10 9 5 3 14-15-6z"/><path fill="#536c64" d="m15 15 13-3 2 12-12 5z"/><path stroke="#c3c5aa" stroke-width="2" d="m9 11 7-3 7 4"/>',
  fiber: '<path fill="none" stroke="#8caa68" stroke-width="3" d="M16 29Q6 16 11 3M16 29Q24 18 27 5M15 29Q14 13 21 2M16 29Q3 18 4 10"/><path fill="#c4c792" d="m9 4 4-2-1 8-3 2zm11-2 4 1-3 7-3 1zm6 2 3 2-4 7-3-1zM3 9l3 1 2 8-3-1z"/><path fill="none" stroke="#d4b67c" stroke-width="3" d="m9 21 12 1m-11 3 10 1"/>',
  berry: '<path fill="none" stroke="#9caf63" stroke-width="2" d="M16 17 18 5m0 3 8-3"/><path fill="#6e9859" d="m18 8 2-6 9 1-4 7z"/><path fill="#9c4541" d="M5 13h9v3h5v10h-4v3H6v-4H3V16h2zm13-1h8v3h3v9h-3v4h-8v-4h-3v-9h3z"/><path fill="#dc7760" d="M6 15h5v5H6zm13 0h5v4h-5z"/><path fill="#f5ae81" d="M6 15h2v2H6zm13 0h2v2h-2z"/>',
  meal: '<path fill="#78684c" d="M2 17h28l-5 11H8z"/><path fill="#c9b98b" d="M2 15h28v5H2z"/><path fill="#bc7950" d="M6 10h7v8H6zm10-3h8v11h-8z"/><path fill="#e1aa6b" d="M8 10h5v3H8zm9-3h6v4h-6z"/><path fill="none" stroke="#bfc6a0" d="M10 7q-3-2 0-5m10 3q-2-2 0-4"/>',
  hide: '<path fill="#9f9c79" d="m7 4 6 4h6l6-4 4 7-5 4 3 13-8-2-3 4-4-4-8 2 4-13-5-4z"/><path fill="#737c61" d="m13 8 3 4 3-4 5 7-3 9-5 3-5-3-3-9z"/><path fill="#c3be92" d="m7 4 5 5-4 6-5-4zm18 0-5 5 4 6 5-4z"/>',
  spear: '<path stroke="#aa8352" stroke-width="3" d="M5 29 24 8"/><path fill="#b8c5b0" d="m20 10 3-7 8-2-3 9-7 3z"/><path fill="#788f82" d="m21 13 10-12-3 9z"/><path stroke="#dfc794" stroke-width="2" d="m18 11 5 5m-7-2 5 5"/>',
  torch: '<path fill="#8d6940" d="m13 15 6 1-2 14h-4z"/><path fill="#c6a168" d="m13 15 3 1-1 14h-2z"/><path fill="#ef9352" d="M10 8 15 2l2 5 4-4 3 10-4 7h-8l-5-7z"/><path fill="#f9cd7b" d="m13 12 4-5 3 7-4 5-5-3z"/><path fill="#fff0b4" d="m14 14 3-4 1 6-2 2z"/><path stroke="#6b5434" stroke-width="2" d="m11 20 8 1m-8 3 7 1"/>',
  fire: '<path stroke="#8e7048" stroke-width="5" d="m5 28 22-9M6 21l21 8"/><path fill="#ee8b48" d="M8 12 15 2l3 7 5-5 4 12-5 10H10l-5-8z"/><path fill="#f7c568" d="m12 14 5-7 3 10-4 7-6-5z"/><path fill="#faeab0" d="m15 15 2-4 1 7-3 4-2-3z"/>',
  wall: '<path fill="#806b43" d="M3 12 7 4l4 8v17H3zm10-5 4-6 4 6v22h-8zm10 5 4-8 4 8v17h-8z"/><path fill="#b99e65" d="m3 12 4-8v25H3zm10-5 4-6v28h-4zm10 5 4-8v25h-4z"/><path fill="#65583a" d="M1 17h31v4H1zm0 8h31v4H1z"/><path fill="#c8b47d" d="M5 17h2v4H5zm10 0h2v4h-2zm10 0h2v4h-2z"/>',
  hand: '<path fill="#b7a77b" d="M5 18v-6h4v6h2V6h4v10h2V3h4v14h2V7h4v13l-5 10H10L3 22v-4z"/><path fill="#e0c793" d="M11 6h3v13h-3zm6-3h3v14h-3zm6 4h3v12h-3z"/><path fill="#8b7f59" d="M10 26h13l-1 4H10z"/>',
};

export function icon(name) {
  return `<svg viewBox="0 0 34 34" aria-hidden="true" shape-rendering="crispEdges">${drawings[name] || drawings.wood}</svg>`;
}
