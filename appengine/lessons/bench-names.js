/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Names for Fix-it Bench tickets (Grades 4–9), and the friends who visit
 * Thinka Bot's Fix-it Shop (Grades 1–3): one animal friend per job, each
 * with a short story so a child knows WHY they are fixing before they touch
 * anything. Pure data, loadable in Node.
 */
(function(root) {
  root.ThinkaBenchNames = {
    // Thinka Bot's Fix-it Shop (Grades 1–3). Class day is tomorrow!
    shop: [
      {id: 'milo', name: 'Milo', animal: 'otter', colour: '#B9774A', tint: '#F6E3D3'},
      {id: 'zara', name: 'Zara', animal: 'zebra', colour: '#3D3550', tint: '#F4F1FA'},
      {id: 'leo', name: 'Leo', animal: 'lion', colour: '#F29A2E', tint: '#FFF1D6'}
    ],
    first: [
      'Amahle', 'Thabo', 'Lerato', 'Sipho', 'Naledi', 'Kagiso', 'Ayanda', 'Lebo',
      'Zanele', 'Mandla', 'Palesa', 'Tshepo', 'Nomsa', 'Sibusiso', 'Karabo', 'Refilwe',
      'Bongani', 'Dineo', 'Katlego', 'Lindiwe', 'Mpho', 'Nokuthula', 'Siyabonga', 'Thandi',
      'Vuyo', 'Zinhle', 'Ayesha', 'Faheem', 'Priya', 'Riaan', 'Anika', 'Johan',
      'Pieter', 'Elmarie', 'Fatima', 'Imran', 'Yusuf', 'Amina', 'Chen', 'Mei',
      'Kabelo', 'Boitumelo', 'Itumeleng', 'Keabetswe', 'Oratile', 'Tebogo', 'Neo', 'Kgotso',
      'Lwazi', 'Aphiwe', 'Olwethu', 'Sinethemba', 'Andile', 'Nolwazi', 'Sibongile', 'Themba',
      'Precious', 'Gift', 'Blessing', 'Hope'
    ],
    places: [
      'Soweto', 'Mamelodi', 'Chatsworth', 'Khayelitsha', 'Umlazi', 'Mdantsane',
      'Mitchells Plain', 'Tembisa', 'Katlehong', 'Soshanguve', 'Gugulethu', 'Langa',
      'Alexandra', 'Diepsloot', 'Orange Farm', 'Sebokeng', 'Botshabelo', 'Seshego',
      'Motherwell', 'KwaMashu', 'Phoenix', 'Lenasia', 'Eldorado Park', 'Atlantis',
      'Galeshewe', 'Mahikeng', 'Polokwane', 'Mbombela', 'Kimberley', 'George'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
