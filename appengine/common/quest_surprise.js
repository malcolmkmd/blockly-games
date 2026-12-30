/**
 * Hidden Thinka Quest surprise badges. Not shown before a child finds one.
 * Each badge is earned only by a challenging feat on one level, and the
 * level checker proves that feat is possible with the same rules as the game.
 *
 * Feats:
 *   par    win with at most the level target of blocks
 *   gems   win and pick up every star (star levels already need this to win;
 *          the surprise is doing it with the target, so a long wander misses)
 *   loop   win with a Repeat or Repeat until
 *   nest   win with a Repeat inside a Repeat
 *   spot   win after visiting a hidden square
 *   clean  win on the first run of that visit
 */
(function(root) {
  'use strict';

  var KEY = 'thinkaSurprise';

  var BADGES = [
    {id: 'surprise-karoo-par', name: 'Trail star', how: 'Finish Two bends with 8 blocks.',
      youngHow: 'Use 8 blocks.', level: 'karoo-two-bends', feat: 'par', world: 'karoo',
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9], proof: 'F F L F F R F F'},
    {id: 'surprise-karoo-clean', name: 'First try', how: 'Finish Three bends on the first run.',
      youngHow: 'Win first try.', level: 'karoo-three-bends', feat: 'clean', world: 'karoo',
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9], proof: 'F F F L F F L F F R F F'},
    {id: 'surprise-fynbos-gems', name: 'Star snacks', how: 'Pick up every star on Star snacks with 7 blocks.',
      youngHow: 'Get every star.', level: 'fynbos-star-snacks', feat: 'gems', world: 'fynbos',
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9], proof: 'F P F R F P F'},
    {id: 'surprise-fynbos-spot', name: 'Garden path', how: 'Walk the square between the star and the flag on Star hop.',
      youngHow: 'Walk the last square.', level: 'fynbos-star-hop', feat: 'spot', spot: [4, 1], world: 'fynbos',
      grades: [2, 3, 4, 5, 6, 7, 8, 9], proof: 'F J P F F'},
    {id: 'surprise-tidepool-spot', name: 'Side pool', how: 'Visit the side pool on Crab side, then reach the flag.',
      youngHow: 'Find the side pool.', level: 'tidepool-crab-side', feat: 'spot', spot: [2, 2], world: 'tidepool',
      grades: [2, 3], proof: 'F R F L F F L F R F'},
    {id: 'surprise-depot-par', name: 'Clean fix', how: 'Fix the path with 7 blocks.',
      youngHow: 'Fix it in 7.', level: 'depot-fix-the-path', feat: 'par', world: 'depot',
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9], proof: 'F L F F R J F'},
    {id: 'surprise-cloudhop-par', name: 'Cloud skip', how: 'Finish Star step with 5 blocks.',
      youngHow: 'Use 5 blocks.', level: 'cloudhop-star-step', feat: 'par', world: 'cloudhop',
      grades: [2, 3, 4, 5, 6, 7, 8, 9], proof: 'F F P F F'},
    {id: 'surprise-tidepool-loop', name: 'Shell loop', how: 'Use a loop to pick up both stars.',
      youngHow: 'Use a loop.', level: 'tidepool-two-stars', feat: 'loop', world: 'tidepool',
      grades: [3, 4, 5, 6, 7, 8, 9], proof: '2[F F P] F F'},
    {id: 'surprise-harbour-gems', name: 'Harbour stars', how: 'Use a loop and pick up every harbour star with 10 blocks.',
      youngHow: 'Get every star.', level: 'tidepool-star-harbour', feat: 'gems', world: 'tidepool',
      grades: [4, 5, 6, 7, 8, 9], proof: 'F 3[F P F F P F F L]'},
    {id: 'surprise-firefly-loop', name: 'Firefly loop', how: 'Use Repeat until on Until the flag.',
      youngHow: 'Use Repeat until.', level: 'firefly-until-the-flag', feat: 'loop', world: 'firefly',
      grades: [4, 5, 6, 7, 8, 9], proof: 'U[F]'},
    {id: 'surprise-safari-nest', name: 'Loop nest', how: 'Put a loop inside a loop.',
      youngHow: 'Loop in a loop.', level: 'safari-loop-in-a-loop', feat: 'nest', world: 'safari',
      grades: [4, 5, 6, 7, 8, 9], proof: '3[4[F] R]'},
    {id: 'surprise-market-par', name: 'Market dash', how: 'Open the door with 14 blocks.',
      youngHow: 'Use 14 blocks.', level: 'market-key-and-door', feat: 'par', world: 'market',
      grades: [4, 5, 6, 7, 8, 9], proof: 'F 2[F F R] 3[F] R 5[R F L] 2[F]'},
    {id: 'surprise-space-par', name: 'Vault dash', how: 'Open the vault with 9 blocks.',
      youngHow: 'Use 9 blocks.', level: 'space-grand-vault', feat: 'par', world: 'space',
      grades: [4, 5, 6, 7, 8, 9], proof: 'L 2[R F F L F] 4[F]'},
    {id: 'surprise-tidepool-hello', name: 'Crab hello', how: 'Finish Hello crab with 5 blocks.',
      youngHow: 'Use 5 blocks.', level: 'tidepool-hello-crab', feat: 'par', world: 'tidepool',
      grades: [1], proof: 'F F F F F'},
    {id: 'surprise-fynbos-pop', name: 'Pop star', how: 'Pop the puff and pick up the star with 8 blocks.',
      youngHow: 'Get the star.', level: 'fynbos-pop-star', feat: 'gems', world: 'fynbos',
      grades: [3], proof: 'F F Q F F P F F'},
    {id: 'surprise-cloudhop-ridge', name: 'Ridge hop', how: 'Finish Long ridge with 10 blocks.',
      youngHow: 'Use 10 blocks.', level: 'cloudhop-long-ridge', feat: 'par', world: 'cloudhop',
      grades: [2, 3], proof: 'F J F J F J F J F J'}
  ];

  function store() {
    try { return root.localStorage; } catch (err) { return null; }
  }

  function parse(raw) {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try { return JSON.parse(raw); } catch (err) { return null; }
  }

  function readFound() {
    var local = store();
    var blob = parse(local && local.getItem(KEY)) || {};
    var found = blob.found && typeof blob.found === 'object' ? blob.found : {};
    return found;
  }

  function writeFound(found) {
    var local = store();
    if (!local) return;
    local.setItem(KEY, JSON.stringify({found: found, updatedAt: Math.floor(Date.now() / 1000)}));
  }

  function byId(id) {
    var i;
    for (i = 0; i < BADGES.length; i++) {
      if (BADGES[i].id === id) return BADGES[i];
    }
    return null;
  }

  function forLevel(key) {
    return BADGES.filter(function(b) { return b.level === key; });
  }

  function foundIds() {
    var found = readFound();
    return BADGES.filter(function(b) { return !!found[b.id]; }).map(function(b) { return b.id; });
  }

  function isFound(id) {
    return !!readFound()[id];
  }

  function uses(list, type) {
    var hit = false;
    function walk(items) {
      (items || []).forEach(function(b) {
        if (!b || hit) return;
        if (b.type === type) hit = true;
        if (b.body) walk(b.body);
        if (b.other) walk(b.other);
      });
    }
    walk(list);
    return hit;
  }

  var TOKENS = {F: 'forward', L: 'left', R: 'right', J: 'jump', P: 'pickup', B: 'press', W: 'wait', Z: 'freeze', Q: 'pop'};

  /** Short proof programs: F L R J P B W Z Q, N[ ... ], U[ ... ]. */
  function parseProof(text) {
    var s = String(text || '');
    var i = 0;
    function skip() { while (s[i] === ' ') i++; }
    function list() {
      var out = [];
      skip();
      while (i < s.length && s[i] !== ']') {
        skip();
        if (i >= s.length || s[i] === ']') break;
        if (s[i] === 'U' && s[i + 1] === '[') {
          i += 2;
          out.push({type: 'until', body: list()});
          if (s[i] === ']') i++;
        } else if (/[2-9]/.test(s[i]) && s[i + 1] === '[') {
          var n = Number(s[i]);
          i += 2;
          out.push({type: 'repeat', count: n, body: list()});
          if (s[i] === ']') i++;
        } else if (TOKENS[s[i]]) {
          out.push({type: TOKENS[s[i]]});
          i++;
        } else {
          i++;
        }
        skip();
      }
      return out;
    }
    return list();
  }

  function nestedLoop(list) {
    var hit = false;
    function walk(items, inLoop) {
      (items || []).forEach(function(b) {
        if (!b || hit) return;
        var loop = b.type === 'repeat' || b.type === 'until';
        if (loop && inLoop) hit = true;
        if (b.body) walk(b.body, inLoop || loop);
        if (b.other) walk(b.other, inLoop || loop);
      });
    }
    walk(list, false);
    return hit;
  }

  function visited(res, spot) {
    if (!spot || !res) return false;
    var want = spot[0] + ',' + spot[1];
    var seen = {};
    function mark(p) {
      if (p && p.x != null && p.y != null) seen[p.x + ',' + p.y] = true;
    }
    mark(res.end);
    (res.events || []).forEach(function(ev) {
      mark(ev.from);
      mark(ev.to);
    });
    return !!seen[want];
  }

  function starsPicked(res) {
    if (!res) return 0;
    var n = 0;
    (res.events || []).forEach(function(ev) {
      if (ev.type === 'pickup') n++;
    });
    return n;
  }

  /**
   * Pure: which surprise badges this winning run earns.
   * meta: {runs, starsOnLevel}
   */
  function earnedOnRun(lv, program, res, meta) {
    meta = meta || {};
    if (!lv || !res || !res.pass) return [];
    var key = lv.key || '';
    var out = [];
    forLevel(key).forEach(function(badge) {
      var ok = false;
      if (badge.feat === 'par') ok = Number(res.blocks) <= Number(lv.par);
      else if (badge.feat === 'gems') {
        var stars = (lv.stars || []).length;
        ok = stars > 0 && Number(res.starsLeft || 0) === 0 && starsPicked(res) >= stars &&
            Number(res.blocks) <= Number(lv.par);
      } else if (badge.feat === 'loop') ok = uses(program, 'repeat') || uses(program, 'until');
      else if (badge.feat === 'nest') ok = nestedLoop(program);
      else if (badge.feat === 'spot') ok = visited(res, badge.spot);
      else if (badge.feat === 'clean') ok = Number(meta.runs) === 1;
      if (ok) out.push(badge);
    });
    return out;
  }

  function award(badges) {
    var found = readFound();
    var fresh = [];
    (badges || []).forEach(function(badge) {
      var id = typeof badge === 'string' ? badge : badge.id;
      if (!id || found[id]) return;
      found[id] = Math.floor(Date.now() / 1000);
      fresh.push(id);
    });
    if (fresh.length) writeFound(found);
    var local = store();
    if (local && fresh.length) {
      var rewards = parse(local.getItem('thinkaRewards')) || {};
      var kept = Array.isArray(rewards.badges) ? rewards.badges.slice() : [];
      fresh.forEach(function(id) {
        if (kept.indexOf(id) === -1) kept.push(id);
      });
      rewards.badges = kept;
      local.setItem('thinkaRewards', JSON.stringify(rewards));
    }
    return fresh;
  }

  var api = {
    BADGES: BADGES,
    KEY: KEY,
    byId: byId,
    forLevel: forLevel,
    foundIds: foundIds,
    isFound: isFound,
    earnedOnRun: earnedOnRun,
    award: award,
    visited: visited,
    uses: uses,
    nestedLoop: nestedLoop,
    parseProof: parseProof
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThinkaQuestSurprise = api;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
