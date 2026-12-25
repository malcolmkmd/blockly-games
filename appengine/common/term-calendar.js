/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 2027 weeks. Start Today's Lesson follows weeks taught, not dates.
 */
(function(root) {
  var WEEKS = [
    {week: 1, start: '2027-02-01', concept: 'Knowing Your Computer', world: 'workshop'},
    {week: 2, start: '2027-02-08', concept: 'Mouse and Trackpad', world: 'veld'},
    {week: 3, start: '2027-02-15', concept: 'Keyboard', world: 'market'},
    {week: 4, start: '2027-02-22', concept: 'Typing', world: 'market'},
    {week: 5, start: '2027-03-01', concept: 'Sequencing', world: 'karoo'},
    {week: 6, start: '2027-03-08', concept: 'Algorithms', world: 'garden'},
    {week: 7, start: '2027-03-15', concept: 'Loops', world: 'coast'},
    {week: 8, start: '2027-03-22', concept: 'Debugging', world: 'depot'}
  ];

  function suggestedWeek(taught, today) {
    var done = (taught && taught.t1) || [];
    var i;
    var stamp = today || new Date();
    var iso = stamp.toISOString ? stamp.toISOString().slice(0, 10) : String(stamp);
    for (i = 1; i <= 8; i++) {
      if (done.indexOf(i) === -1) {
        return i;
      }
    }
    for (i = WEEKS.length - 1; i >= 0; i--) {
      if (iso >= WEEKS[i].start) {
        return WEEKS[i].week;
      }
    }
    return 1;
  }

  root.ThinkaTerm = {
    weeks: WEEKS,
    suggestedWeek: suggestedWeek
  };
})(typeof window !== 'undefined' ? window : globalThis);
