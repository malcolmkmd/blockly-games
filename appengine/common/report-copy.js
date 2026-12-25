/**
 * Parent report copy. Plain words, short sentences, no acronyms.
 * The generator fills in the child's first name.
 */
(function(root) {
  var AREAS = [
    {id: 'computer', title: 'Computer basics', weeks: [1]},
    {id: 'typing', title: 'Typing', weeks: [3, 4]},
    {id: 'coder', title: 'Thinking like a coder', weeks: [5, 6, 7]},
    {id: 'fixing', title: 'Fixing problems', weeks: [8]}
  ];

  var SENTENCES = {
    computer: {
      3: '{name} uses the computer with care and can find the parts of the laptop.',
      2: '{name} is learning the parts of the computer and how to look after it.',
      1: '{name} is starting to use the computer and is getting more confident.'
    },
    typing: {
      3: '{name} types with care and is building a steady keyboard rhythm.',
      2: '{name} is finding keys more easily and keeps trying when a letter is missed.',
      1: '{name} is beginning to use the keyboard and is practising each week.'
    },
    coder: {
      3: '{name} can plan a clear set of steps and give the computer instructions.',
      2: '{name} is learning to put instructions in order and to use loops.',
      1: '{name} is starting to give the computer instructions, one step at a time.'
    },
    fixing: {
      3: '{name} notices when something goes wrong and tries a careful fix.',
      2: '{name} is learning to look for mistakes and to try again.',
      1: '{name} is starting to spot mistakes and ask for a hint when needed.'
    }
  };

  var NOT_YET = 'We have not seen this yet this term.';

  function fill(template, name) {
    return String(template || '').replace(/\{name\}/g, name || 'Your child');
  }

  function sentence(areaId, stars, name) {
    if (!stars) {
      return NOT_YET;
    }
    var bank = SENTENCES[areaId] || {};
    return fill(bank[stars] || bank[1], name);
  }

  function projectSentence(name, cart) {
    var machine = cart && cart.machine;
    if (!machine) {
      return fill('{name} has not built a game machine yet.', name);
    }
    return fill('{name} built a game machine within a budget.', name);
  }

  function catSentence(name, cat) {
    var systems = cat && Number(cat.systems);
    if (!systems) {
      return fill('{name} has not started the computer applications strand yet.', name);
    }
    return fill('{name} explored computer applications foundations: hardware, software and storage.', name);
  }

  function bonusSentence(name, count) {
    var n = Number(count) || 0;
    if (n <= 0) {
      return fill('{name} has not tried extra challenges yet.', name);
    }
    if (n === 1) {
      return fill('{name} has done 1 extra challenge.', name);
    }
    return fill('{name} has done ' + n + ' extra challenges.', name);
  }

  root.ThinkaReportCopy = {
    AREAS: AREAS,
    SENTENCES: SENTENCES,
    NOT_YET: NOT_YET,
    sentence: sentence,
    bonusSentence: bonusSentence,
    projectSentence: projectSentence,
    catSentence: catSentence,
    header: 'Term 1, 2027 · Extra-curricular coding and robotics'
  };
})(typeof window !== 'undefined' ? window : global);
