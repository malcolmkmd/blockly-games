/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Weekly Depot Bonus for Grades 4-9. One Reboot job per Term 1 week,
 * unlocked after that week's class task. XP and badges only.
 */
(function(root) {
  var JOBS = {
    1: {title: 'Laptop in pieces', blurb: 'A laptop from the Workshop arrived in pieces.'},
    2: {title: 'Firefly lantern', blurb: 'A lantern from Firefly Veld needs new wires.'},
    3: {title: 'Stall sign', blurb: 'A Market Lane sign is missing its letters.'},
    4: {title: 'Shop till', blurb: 'The till lost its price list.'},
    5: {title: 'Windpump', blurb: 'A Karoo windpump is out of order.'},
    6: {title: 'Watering robot', blurb: 'The garden robot needs a shorter plan.'},
    7: {title: 'Lighthouse lamp', blurb: 'The coast lamp is blinking the wrong pattern.'},
    8: {title: 'PATCH program', blurb: 'PATCH has a bug in its own control program.'}
  };

  function bandOf(grade, band) {
    if (band === 'intermediate' || band === 'senior' || band === 'foundation') {
      return band;
    }
    grade = Number(grade) || 0;
    if (grade >= 7) {
      return 'senior';
    }
    if (grade >= 4) {
      return 'intermediate';
    }
    return 'foundation';
  }

  function readJson(key) {
    try {
      return JSON.parse(root.localStorage.getItem(key) || 'null');
    } catch (err) {
      return null;
    }
  }

  function classTaskDone(week) {
    var id = 't1w' + week;
    var bonus = root.ThinkaBonus ? ThinkaBonus.read(id) : readJson('thinkaBonus_' + id);
    var metric;
    var key;
    if (bonus && Number(bonus.unlockedAt) > 0) {
      return true;
    }
    key = root.ThinkaBonus && ThinkaBonus.exerciseKey ?
        ThinkaBonus.exerciseKey(week) : ('thinkaMetric_' + id + '_exercise');
    metric = readJson(key);
    if (metric && (metric.finishedLesson === true ||
        (Number(metric.stars) >= 1 && Number(metric.completedAt) > 0))) {
      return true;
    }
    try {
      if (root.localStorage.getItem('thinkaLesson_w' + week + '_exercise') === '1' ||
          root.localStorage.getItem('thinkaLesson_' + id + '_exercise') === '1') {
        return true;
      }
    } catch (err) {
      return false;
    }
    return false;
  }

  function bonusOn() {
    try {
      return root.localStorage.getItem('thinkaRebootBonus') !== 'off';
    } catch (err) {
      return true;
    }
  }

  function eligible(info) {
    var week = Number(info && info.week) || 0;
    var band = bandOf(info && info.grade, info && info.band);
    if (!bonusOn() || week < 1 || week > 8) {
      return false;
    }
    if (band !== 'intermediate' && band !== 'senior') {
      return false;
    }
    return classTaskDone(week);
  }

  function extraFor(info) {
    var week = Number(info && info.week) || 0;
    var job = JOBS[week];
    if (!job || !eligible(info)) {
      return null;
    }
    return {
      id: 'reboot',
      title: 'Depot Bonus',
      blurb: job.blurb,
      href: 'reboot.html?bonus=t1w' + week,
      bands: ['intermediate', 'senior']
    };
  }

  if (root.ThinkaBonus && ThinkaBonus.addExtra) {
    ThinkaBonus.addExtra(extraFor);
  }

  root.RebootBonus = {
    jobs: JOBS,
    bandOf: bandOf,
    classTaskDone: classTaskDone,
    eligible: eligible,
    extraFor: extraFor
  };
})(typeof window !== 'undefined' ? window : globalThis);
