/**
 * Walk the Week 1 "Knowing Your Computer" education steps (lessons/basics.js)
 * the way a child does, so tests can reach the Fix-it Bench behind them:
 * tap the four care pictures, Next, tap every part (and, for Grades 4–9,
 * every input / brain / output card), Ready, answer the quick check, then
 * Go to the Fix-it Bench.
 *
 *   const basics = require('./basics_walk');
 *   await basics.pass(chrome, cdp);            // ends on the bench 'open' scene
 *   await basics.pass(chrome, cdp, {until: 'check'});
 *
 * Teach → then Question: when a step opens with its teaching card (not in
 * fast=1 mode unless teach=1), the walk presses Next / Try it! the way a
 * child does before it looks for the activity. A "Continue where you left
 * off" card (a reload of a lesson left part-way) gets "Start from Step 1".
 */
'use strict';

const SCENE = "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')";

/** cond, once any teaching card is stepped through (each poll presses its button). */
function taught(cond) {
  // Cycle 8: a reload of a part-way lesson offers "Continue where you left
  // off"; these walks want the start, so they press "Start from Step 1".
  return "((document.getElementById('xpResumeFresh') && !document.getElementById('xpResume').hidden) ? " +
      "(document.getElementById('xpResumeFresh').click(), false) : " +
      "(window.ThinkaPlayer && ThinkaPlayer.teachState && ThinkaPlayer.teachState().open) ? " +
      "(document.getElementById('xpTeachGo').click(), false) : (" + cond + "))";
}

async function scene(chrome, cdp, id, timeout) {
  await chrome.waitFor(cdp, taught(SCENE + " === " + JSON.stringify(id)), timeout || 10000);
}

async function pass(chrome, cdp, opts) {
  const options = opts || {};
  const ev = (x) => chrome.evaluate(cdp, x);
  await chrome.waitFor(cdp, taught(SCENE + " === 'care' && document.querySelector('.kc-care')"), options.timeout || 10000);
  const youngCare = await ev("document.querySelectorAll('.kc-care').length === 1 && !document.getElementById('kcCareCount')");
  if (youngCare) {
    for (let i = 0; i < 4; i++) {
      await chrome.waitFor(cdp, SCENE + " === 'care' && document.querySelector('.kc-care')", 6000);
      await ev("document.querySelector('.kc-care').click();1");
      await chrome.sleep(220);
    }
  } else {
    await ev("document.querySelectorAll('.kc-care').forEach(function(b){b.click();});1");
    await chrome.waitFor(cdp, "!document.getElementById('kcNextParts').disabled");
  }
  if (options.until === 'care') return;
  if (!youngCare) {
    await ev("document.getElementById('kcNextParts').click();1");
  }
  await chrome.waitFor(cdp, taught(SCENE + " === 'parts' && (document.querySelector('.kc-pill') || document.querySelector('.kc-care'))"), 8000);
  const youngParts = await ev("!document.querySelector('.kc-pill') && !!document.querySelector('.kc-care')");
  if (youngParts) {
    for (let i = 0; i < 5; i++) {
      await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelector('.kc-care')", 6000);
      await ev("document.querySelector('.kc-care').click();1");
      await chrome.sleep(220);
    }
  } else {
    await ev("document.querySelectorAll('.kc-pill').forEach(function(b){b.click();});1");
    await chrome.waitFor(cdp, "!document.getElementById('kcReady').disabled");
    await ev("document.getElementById('kcReady').click();1");
  }
  if (await ev("!!document.querySelector('.kc-flow-card')")) {
    await ev("document.querySelectorAll('.kc-flow-card').forEach(function(b){b.click();});1");
    await chrome.waitFor(cdp, "!document.getElementById('kcReady').disabled");
    await ev("document.getElementById('kcReady').click();1");
  }
  if (options.until === 'parts') return;
  await chrome.waitFor(cdp, SCENE + " === 'check' && document.querySelector('.kc-option')", 8000);
  if (options.until === 'check') return;
  const total = await ev("ThinkaBasics.checksFor(document.body.getAttribute('data-band')).length");
  for (let i = 1; i <= total; i++) {
    await chrome.waitFor(cdp, "document.getElementById('kcCheck').getAttribute('data-question') === '" + i +
        "' && document.querySelector('.kc-option') && !document.querySelector('.kc-option.is-right')", 8000);
    await ev("(function(){var q=ThinkaBasics.checksFor(document.body.getAttribute('data-band'))[" + (i - 1) + "];" +
        "document.querySelector('.kc-option[data-answer=\"'+q.answer+'\"]').click();return 1;})()");
  }
  await chrome.waitFor(cdp, "!document.getElementById('kcDone').hidden", 8000);
  if (options.until === 'done') return;
  await ev("document.getElementById('kcGoBench').click();1");
  await scene(chrome, cdp, 'open', 10000);
}

module.exports = {pass, scene, taught};
