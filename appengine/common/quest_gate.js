/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Which Thinka Quest sections children may play. Only the Teacher chooses.
 *
 *   - Default (the Teacher has not chosen): every section that has levels.
 *   - Single laptop (no Start Class): the Teacher Dashboard saves the list
 *     in localStorage under thinkaQuestSections.
 *   - Class hub: the class record on the Teacher laptop is the truth.
 *     common/class_sync.js copies it into ThinkaClass.questSections (and the
 *     same localStorage key) on every page load and every today poll.
 *   - Teacher preview (teacher code typed in this tab): every section.
 *
 * quest.html shows closed sections with a padlock. maze3d.html sends a child
 * who opens a level in a closed section back to the world map.
 */
(function(root) {
  'use strict';

  var KEY = 'thinkaQuestSections';

  function local() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }

  function childSignedIn() {
    return !!(root.ThinkaClass && root.ThinkaClass.session);
  }

  /** The sections that have levels (from the packed level data). */
  function playable() {
    var data = root.ThinkaQuestData;
    return ((data && data.sections) || []).filter(function(s) {
      return s.status !== 'planned' && s.levels && s.levels.length;
    }).map(function(s) { return s.id; });
  }

  function clean(list) {
    var known = playable();
    var out = [];
    if (!list || typeof list.length !== 'number') return null;
    for (var i = 0; i < list.length; i++) {
      var id = String(list[i]);
      if (known.indexOf(id) !== -1 && out.indexOf(id) === -1) out.push(id);
    }
    // World-map order.
    return known.filter(function(id) { return out.indexOf(id) !== -1; });
  }

  function parse(raw) {
    if (raw == null || raw === '') return null;
    try { return clean(JSON.parse(raw)); } catch (e) { return null; }
  }

  /** The open sections, in world-map order. */
  function openSections() {
    if (childSignedIn() && root.ThinkaClass.questSections) {
      return clean(root.ThinkaClass.questSections) || playable();
    }
    var store = local();
    var saved = null;
    if (store) {
      try { saved = parse(store.getItem(KEY)); } catch (e) { saved = null; }
    }
    return saved || playable();
  }

  /** True when the Teacher has chosen (otherwise every built section is open). */
  function chosen() {
    if (childSignedIn() && root.ThinkaClass.questSections) return true;
    var store = local();
    try { return !!(store && parse(store.getItem(KEY))); } catch (e) { return false; }
  }

  function teacherPreview() {
    return !!(root.ThinkaLessonGate && root.ThinkaLessonGate.teacherPreview && root.ThinkaLessonGate.teacherPreview());
  }

  function isOpen(id) {
    return teacherPreview() || openSections().indexOf(String(id)) !== -1;
  }

  /** Save the list on this laptop (the Teacher Dashboard and class_sync). */
  function save(list, quiet) {
    var next = clean(list) || [];
    var store = local();
    var text = JSON.stringify(next);
    var before = store ? store.getItem(KEY) : null;
    if (store && before !== text) {
      try { store.setItem(KEY, text); } catch (e) {}
    }
    if (!quiet && before !== text) {
      try { root.dispatchEvent(new CustomEvent('thinka:quest', {detail: {questSections: next}})); } catch (e) {}
    }
    return next;
  }

  function setSection(id, open) {
    var list = openSections();
    var at = list.indexOf(String(id));
    if (open && at === -1) list.push(String(id));
    else if (!open && at !== -1) list.splice(at, 1);
    return save(list);
  }

  root.ThinkaQuestGate = {
    KEY: KEY,
    playable: playable,
    clean: clean,
    openSections: openSections,
    chosen: chosen,
    isOpen: isOpen,
    save: save,
    setSection: setSection,
    teacherPreview: teacherPreview
  };
})(window);
