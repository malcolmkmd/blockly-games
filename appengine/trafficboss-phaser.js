/**
 * Traffic Boss — South African Smart City Intersection Coding Simulator (Grades 5–9)
 * 100% offline Phaser 3 Canvas 2D, Signal & Paper palette, deterministic 12-level engine.
 */
(function(root) {
  'use strict';

  var LB_KEY = 'thinkaLeaderboard_trafficboss';
  var REPORT_KEY = 'thinkaReport_trafficboss';

  var COND_LABELS = {
    ped_waiting: 'pedestrian waiting',
    no_amb: 'no ambulance',
    amb_ns: 'ambulance on N-S',
    amb_ew: 'ambulance on E-W',
    power_off: 'grid power off',
    ns_q_1: 'N-S queue >= 1',
    ns_q_2: 'N-S queue >= 2',
    ew_q_1: 'E-W queue >= 1',
    ew_q_2: 'E-W queue >= 2'
  };

  function makeVehicles(spec) {
    var out = [];
    var id = 1;
    for (var i = 0; i < spec.length; i++) {
      var s = spec[i];
      var count = s.count || 1;
      for (var k = 0; k < count; k++) {
        out.push({
          id: id++,
          lane: s.lane,
          kind: s.kind || 'car',
          arriveAt: (s.arriveAt || 0) + k * (s.spacing || 0),
          maxWait: s.kind === 'ambulance' ? 2 : 99
        });
      }
    }
    return out;
  }

  function makePeds(arrivals) {
    var out = [];
    for (var i = 0; i < arrivals.length; i++) {
      out.push({ id: i + 1, arriveAt: arrivals[i] });
    }
    return out;
  }

  var LEVELS = [
    {
      id: 1,
      title: 'L1 · Basic N-S Green Wave',
      goal: 'Clear all 4 cars heading North-South. Set the N-S light to GO and wait 4 ticks.',
      hint: 'Add "set N-S light GO", then add "wait 4 ticks".',
      par: 2,
      maxTicks: 10,
      powerOutAt: null,
      vehicles: makeVehicles([{ lane: 'NS', kind: 'car', count: 4, arriveAt: 0 }]),
      peds: makePeds([]),
      starter: [],
      solution: [
        { type: 'set_ns', val: 'GO' },
        { type: 'wait', n: 4 }
      ]
    },
    {
      id: 2,
      title: 'L2 · Alternate N-S and E-W Safely',
      goal: '3 cars wait on N-S and 3 on E-W. Clear N-S first, switch N-S to STOP, then clear E-W with zero collisions.',
      hint: 'Always set N-S to STOP before setting E-W to GO!',
      par: 5,
      maxTicks: 12,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 3, arriveAt: 0 },
        { lane: 'EW', kind: 'car', count: 3, arriveAt: 0 }
      ]),
      peds: makePeds([]),
      starter: [],
      solution: [
        { type: 'set_ns', val: 'GO' },
        { type: 'wait', n: 3 },
        { type: 'set_ns', val: 'STOP' },
        { type: 'set_ew', val: 'GO' },
        { type: 'wait', n: 3 }
      ]
    },
    {
      id: 3,
      title: 'L3 · Pedestrian Crosswalk Pause',
      goal: 'Clear 2 N-S cars, open the crosswalk so 2 school learners cross safely, then clear the final 2 N-S cars.',
      hint: 'Use "open crosswalk" to pause traffic and let waiting learners cross safely.',
      par: 5,
      maxTicks: 12,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 0 },
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 2 }
      ]),
      peds: makePeds([1, 1]),
      starter: [],
      solution: [
        { type: 'set_ns', val: 'GO' },
        { type: 'wait', n: 2 },
        { type: 'crosswalk' },
        { type: 'set_ns', val: 'GO' },
        { type: 'wait', n: 2 }
      ]
    },
    {
      id: 4,
      title: 'L4 · Sensor-Driven Queue',
      goal: 'Use the road sensor: repeat 6 times — if E-W queue >= 3 give E-W GO, else give N-S GO (or clear remaining E-W).',
      hint: 'Inside repeat 6, check if E-W queue >= 3 -> E-W GO; else if N-S queue >= 1 -> N-S GO; else E-W GO; wait 1.',
      par: 12,
      maxTicks: 12,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'EW', kind: 'car', count: 4, arriveAt: 0 },
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 0 }
      ]),
      peds: makePeds([]),
      starter: [],
      solution: [
        {
          type: 'repeat', n: 6, body: [
            {
              type: 'if_ew_q', n: 3, body: [
                { type: 'set_ns', val: 'STOP' },
                { type: 'set_ew', val: 'GO' }
              ]
            },
            {
              type: 'else', body: [
                {
                  type: 'if_ns_q', n: 1, body: [
                    { type: 'set_ew', val: 'STOP' },
                    { type: 'set_ns', val: 'GO' }
                  ]
                },
                {
                  type: 'else', body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' }
                  ]
                }
              ]
            },
            { type: 'wait', n: 1 }
          ]
        }
      ]
    },
    {
      id: 5,
      title: 'L5 · Ambulance Priority Override',
      goal: 'An ambulance arrives on E-W at tick 2! Give the E-W ambulance immediate GO whenever it is waiting.',
      hint: 'In repeat 6: if ambulance on E-W -> N-S STOP, E-W GO; else -> E-W STOP, N-S GO; wait 1.',
      par: 8,
      maxTicks: 12,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 4, arriveAt: 0 },
        { lane: 'EW', kind: 'ambulance', count: 1, arriveAt: 2 }
      ]),
      peds: makePeds([]),
      starter: [],
      solution: [
        {
          type: 'repeat', n: 6, body: [
            {
              type: 'if_amb_ew', body: [
                { type: 'set_ns', val: 'STOP' },
                { type: 'set_ew', val: 'GO' }
              ]
            },
            {
              type: 'else', body: [
                { type: 'set_ew', val: 'STOP' },
                { type: 'set_ns', val: 'GO' }
              ]
            },
            { type: 'wait', n: 1 }
          ]
        }
      ]
    },
    {
      id: 6,
      title: 'L6 · Fix-It: Debug the Signal Schedule',
      goal: 'This broken schedule sets N-S and E-W to GO at the same time! Fix it so all 4 vehicles clear with zero collisions.',
      hint: 'Add "set N-S light STOP" before "set E-W light GO".',
      par: 5,
      maxTicks: 12,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 0 },
        { lane: 'EW', kind: 'taxi', count: 2, arriveAt: 0 }
      ]),
      peds: makePeds([]),
      starter: [
        { type: 'set_ns', val: 'GO' },
        { type: 'set_ew', val: 'GO' },
        { type: 'wait', n: 2 }
      ],
      solution: [
        { type: 'set_ns', val: 'GO' },
        { type: 'wait', n: 2 },
        { type: 'set_ns', val: 'STOP' },
        { type: 'set_ew', val: 'GO' },
        { type: 'wait', n: 2 }
      ]
    },
    {
      id: 7,
      title: 'L7 · Rush-Hour Taxis',
      goal: 'Joburg minibus taxis arrive on both roads! Balance queues dynamically using if/else inside a repeat loop.',
      hint: 'Repeat 10: if N-S queue >= 2 -> N-S GO; else if E-W queue >= 1 -> E-W GO; else N-S GO; wait 1.',
      par: 12,
      maxTicks: 14,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'taxi', count: 3, arriveAt: 0, spacing: 1 },
        { lane: 'EW', kind: 'taxi', count: 3, arriveAt: 0, spacing: 1 },
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 4 },
        { lane: 'EW', kind: 'car', count: 2, arriveAt: 5 }
      ]),
      peds: makePeds([]),
      starter: [],
      solution: [
        {
          type: 'repeat', n: 10, body: [
            {
              type: 'if_ns_q', n: 2, body: [
                { type: 'set_ew', val: 'STOP' },
                { type: 'set_ns', val: 'GO' }
              ]
            },
            {
              type: 'else', body: [
                {
                  type: 'if_ew_q', n: 1, body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' }
                  ]
                },
                {
                  type: 'else', body: [
                    { type: 'set_ew', val: 'STOP' },
                    { type: 'set_ns', val: 'GO' }
                  ]
                }
              ]
            },
            { type: 'wait', n: 1 }
          ]
        }
      ]
    },
    {
      id: 8,
      title: 'L8 · Load-Shedding Solar Switch',
      goal: 'Grid power cuts out at tick 3! Detect when grid power is off and switch on solar backup so all 6 vehicles clear.',
      hint: 'Inside repeat 8: if grid power off -> switch solar backup; then alternate or balance queues and wait 1.',
      par: 10,
      maxTicks: 14,
      powerOutAt: 3,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 3, arriveAt: 0 },
        { lane: 'EW', kind: 'taxi', count: 3, arriveAt: 2 }
      ]),
      peds: makePeds([]),
      starter: [],
      solution: [
        {
          type: 'repeat', n: 8, body: [
            {
              type: 'if_power', body: [
                { type: 'solar' }
              ]
            },
            {
              type: 'if_ns_q', n: 1, body: [
                { type: 'set_ew', val: 'STOP' },
                { type: 'set_ns', val: 'GO' }
              ]
            },
            {
              type: 'else', body: [
                { type: 'set_ns', val: 'STOP' },
                { type: 'set_ew', val: 'GO' }
              ]
            },
            { type: 'wait', n: 1 }
          ]
        }
      ]
    },
    {
      id: 9,
      title: 'L9 · AND Logic: Safe Crosswalk',
      goal: 'Open the crosswalk ONLY when a pedestrian is waiting AND there is no ambulance! Otherwise clear traffic safely.',
      hint: 'Use "if pedestrian waiting AND no ambulance" -> open crosswalk; else clear N-S (ambulance first) or E-W.',
      par: 11,
      maxTicks: 14,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'ambulance', count: 1, arriveAt: 1 },
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 0 },
        { lane: 'EW', kind: 'taxi', count: 2, arriveAt: 2 }
      ]),
      peds: makePeds([1, 4]),
      starter: [],
      solution: [
        {
          type: 'repeat', n: 8, body: [
            {
              type: 'if_and', a: 'ped_waiting', b: 'no_amb', body: [
                { type: 'crosswalk' }
              ]
            },
            {
              type: 'else', body: [
                {
                  type: 'if_ns_q', n: 1, body: [
                    { type: 'set_ew', val: 'STOP' },
                    { type: 'set_ns', val: 'GO' }
                  ]
                },
                {
                  type: 'else', body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' }
                  ]
                },
                { type: 'wait', n: 1 }
              ]
            }
          ]
        }
      ]
    },
    {
      id: 10,
      title: 'L10 · OR Logic: Dual Ambulance Corridor',
      goal: 'Ambulances arrive on BOTH N-S and E-W! Use OR logic to prioritize whichever ambulance arrives immediately.',
      hint: 'Check "if ambulance on N-S OR ambulance on E-W", then give the active ambulance lane GO!',
      par: 16,
      maxTicks: 14,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 2, arriveAt: 0 },
        { lane: 'EW', kind: 'car', count: 2, arriveAt: 0 },
        { lane: 'NS', kind: 'ambulance', count: 1, arriveAt: 1 },
        { lane: 'EW', kind: 'ambulance', count: 1, arriveAt: 3 }
      ]),
      peds: makePeds([]),
      starter: [],
      solution: [
        {
          type: 'repeat', n: 8, body: [
            {
              type: 'if_or', a: 'amb_ns', b: 'amb_ew', body: [
                {
                  type: 'if_amb_ns', body: [
                    { type: 'set_ew', val: 'STOP' },
                    { type: 'set_ns', val: 'GO' }
                  ]
                },
                {
                  type: 'else', body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' }
                  ]
                }
              ]
            },
            {
              type: 'else', body: [
                {
                  type: 'if_ns_q', n: 1, body: [
                    { type: 'set_ew', val: 'STOP' },
                    { type: 'set_ns', val: 'GO' }
                  ]
                },
                {
                  type: 'else', body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' }
                  ]
                }
              ]
            },
            { type: 'wait', n: 1 }
          ]
        }
      ]
    },
    {
      id: 11,
      title: 'L11 · Reusable priorityRule (20 Ticks)',
      goal: 'Define a reusable "priorityRule" procedure and call it across 20 ticks to clear taxis, cars, ambulances, and learners!',
      hint: 'Define priorityRule (ambulances -> safe crosswalk -> queue balance), then repeat 20: call priorityRule.',
      par: 23,
      maxTicks: 24,
      powerOutAt: null,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'car', count: 4, arriveAt: 0, spacing: 2 },
        { lane: 'EW', kind: 'taxi', count: 4, arriveAt: 1, spacing: 2 },
        { lane: 'NS', kind: 'ambulance', count: 1, arriveAt: 4 },
        { lane: 'EW', kind: 'ambulance', count: 1, arriveAt: 10 },
        { lane: 'NS', kind: 'taxi', count: 3, arriveAt: 12, spacing: 1 },
        { lane: 'EW', kind: 'car', count: 3, arriveAt: 13, spacing: 1 }
      ]),
      peds: makePeds([2, 8, 14]),
      starter: [],
      solution: [
        {
          type: 'define_priorityRule', body: [
            {
              type: 'if_amb_ns', body: [
                { type: 'set_ew', val: 'STOP' },
                { type: 'set_ns', val: 'GO' },
                { type: 'wait', n: 1 }
              ]
            },
            {
              type: 'else', body: [
                {
                  type: 'if_amb_ew', body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' },
                    { type: 'wait', n: 1 }
                  ]
                },
                {
                  type: 'else', body: [
                    {
                      type: 'if_ped', body: [
                        { type: 'crosswalk' }
                      ]
                    },
                    {
                      type: 'else', body: [
                        {
                          type: 'if_ns_q', n: 1, body: [
                            { type: 'set_ew', val: 'STOP' },
                            { type: 'set_ns', val: 'GO' }
                          ]
                        },
                        {
                          type: 'else', body: [
                            { type: 'set_ns', val: 'STOP' },
                            { type: 'set_ew', val: 'GO' }
                          ]
                        },
                        { type: 'wait', n: 1 }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: 'repeat', n: 20, body: [
            { type: 'call_priorityRule' }
          ]
        }
      ]
    },
    {
      id: 12,
      title: 'L12 · Championship: Joburg Peak Hour',
      goal: 'Peak hour in Joburg! Handle ambulances, minibus taxis, learners, AND load-shedding at tick 4. Beat par for a bonus star!',
      hint: 'Put "if grid power off -> switch solar backup" inside priorityRule, then call priorityRule 20 times.',
      par: 25,
      maxTicks: 26,
      powerOutAt: 4,
      vehicles: makeVehicles([
        { lane: 'NS', kind: 'taxi', count: 4, arriveAt: 0, spacing: 2 },
        { lane: 'EW', kind: 'taxi', count: 4, arriveAt: 0, spacing: 2 },
        { lane: 'EW', kind: 'ambulance', count: 1, arriveAt: 3 },
        { lane: 'NS', kind: 'ambulance', count: 1, arriveAt: 9 },
        { lane: 'NS', kind: 'car', count: 3, arriveAt: 10, spacing: 1 },
        { lane: 'EW', kind: 'car', count: 3, arriveAt: 11, spacing: 1 }
      ]),
      peds: makePeds([2, 6, 12]),
      starter: [],
      solution: [
        {
          type: 'define_priorityRule', body: [
            {
              type: 'if_power', body: [
                { type: 'solar' }
              ]
            },
            {
              type: 'if_amb_ns', body: [
                { type: 'set_ew', val: 'STOP' },
                { type: 'set_ns', val: 'GO' },
                { type: 'wait', n: 1 }
              ]
            },
            {
              type: 'else', body: [
                {
                  type: 'if_amb_ew', body: [
                    { type: 'set_ns', val: 'STOP' },
                    { type: 'set_ew', val: 'GO' },
                    { type: 'wait', n: 1 }
                  ]
                },
                {
                  type: 'else', body: [
                    {
                      type: 'if_ped', body: [
                        { type: 'crosswalk' }
                      ]
                    },
                    {
                      type: 'else', body: [
                        {
                          type: 'if_ns_q', n: 1, body: [
                            { type: 'set_ew', val: 'STOP' },
                            { type: 'set_ns', val: 'GO' }
                          ]
                        },
                        {
                          type: 'else', body: [
                            { type: 'set_ns', val: 'STOP' },
                            { type: 'set_ew', val: 'GO' }
                          ]
                        },
                        { type: 'wait', n: 1 }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: 'repeat', n: 20, body: [
            { type: 'call_priorityRule' }
          ]
        }
      ]
    }
  ];

  function deepClone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  function countBlocks(list) {
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      total++;
      if (list[i].body) total += countBlocks(list[i].body);
    }
    return total;
  }

  function createSim(level) {
    var sim = {
      level: level,
      tick: 0,
      nsLight: 'STOP',
      ewLight: 'STOP',
      crosswalkOpen: false,
      gridPowerOff: false,
      solarBackup: false,
      collisions: 0,
      ambDelayed: false,
      jamReason: '',
      pendingVehicles: deepClone(level.vehicles),
      pendingPeds: deepClone(level.peds),
      nsQueue: [],
      ewQueue: [],
      pedQueue: [],
      clearedVehicles: 0,
      totalVehicles: level.vehicles.length,
      clearedPeds: 0,
      totalPeds: level.peds.length,
      history: []
    };
    spawnArrivals(sim);
    return sim;
  }

  function spawnArrivals(sim) {
    var keepV = [];
    for (var i = 0; i < sim.pendingVehicles.length; i++) {
      var v = sim.pendingVehicles[i];
      if (v.arriveAt <= sim.tick) {
        v.waited = 0;
        if (v.lane === 'NS') sim.nsQueue.push(v);
        else sim.ewQueue.push(v);
      } else {
        keepV.push(v);
      }
    }
    sim.pendingVehicles = keepV;

    var keepP = [];
    for (var j = 0; j < sim.pendingPeds.length; j++) {
      var p = sim.pendingPeds[j];
      if (p.arriveAt <= sim.tick) sim.pedQueue.push(p);
      else keepP.push(p);
    }
    sim.pendingPeds = keepP;

    if (sim.level.powerOutAt !== null && sim.tick >= sim.level.powerOutAt) {
      sim.gridPowerOff = true;
    }
  }

  function hasAmb(queue) {
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].kind === 'ambulance') return true;
    }
    return false;
  }

  function popPriority(queue) {
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].kind === 'ambulance') return queue.splice(i, 1)[0];
    }
    return queue.shift();
  }

  function evalCond(sim, key) {
    if (key === 'ped_waiting') return sim.pedQueue.length > 0;
    if (key === 'no_amb') return !hasAmb(sim.nsQueue) && !hasAmb(sim.ewQueue);
    if (key === 'amb_ns') return hasAmb(sim.nsQueue);
    if (key === 'amb_ew') return hasAmb(sim.ewQueue);
    if (key === 'power_off') return sim.gridPowerOff && !sim.solarBackup;
    if (key === 'ns_q_1') return sim.nsQueue.length >= 1;
    if (key === 'ns_q_2') return sim.nsQueue.length >= 2;
    if (key === 'ew_q_1') return sim.ewQueue.length >= 1;
    if (key === 'ew_q_2') return sim.ewQueue.length >= 2;
    return false;
  }

  function advanceTick(sim) {
    if (sim.tick >= sim.level.maxTicks) return;
    sim.tick++;
    spawnArrivals(sim);

    var powered = !sim.gridPowerOff || sim.solarBackup;

    if (sim.nsLight === 'GO' && sim.ewLight === 'GO') {
      sim.collisions++;
      sim.jamReason = 'Both N-S and E-W lights were GO at the same time — set one road to STOP first!';
    } else if (sim.crosswalkOpen && (sim.nsLight === 'GO' || sim.ewLight === 'GO')) {
      sim.collisions++;
      sim.jamReason = 'Keep both roads on STOP while learners cross the crosswalk!';
    } else if (sim.crosswalkOpen) {
      var crossed = Math.min(3, sim.pedQueue.length);
      sim.pedQueue.splice(0, crossed);
      sim.clearedPeds += crossed;
      sim.crosswalkOpen = false;
    } else if (powered) {
      if (sim.nsLight === 'GO' && sim.nsQueue.length > 0) {
        popPriority(sim.nsQueue);
        sim.clearedVehicles++;
      } else if (sim.ewLight === 'GO' && sim.ewQueue.length > 0) {
        popPriority(sim.ewQueue);
        sim.clearedVehicles++;
      }
    }

    // Track ambulance wait times
    var allQ = sim.nsQueue.concat(sim.ewQueue);
    for (var i = 0; i < allQ.length; i++) {
      allQ[i].waited = (allQ[i].waited || 0) + 1;
      if (allQ[i].kind === 'ambulance' && allQ[i].waited > allQ[i].maxWait) {
        sim.ambDelayed = true;
        if (!sim.jamReason) {
          sim.jamReason = 'An ambulance waited too long on ' + allQ[i].lane + ' — give it immediate GO!';
        }
      }
    }

    sim.history.push({
      tick: sim.tick,
      nsLight: sim.nsLight,
      ewLight: sim.ewLight,
      crosswalkOpen: sim.crosswalkOpen,
      powered: powered,
      solarBackup: sim.solarBackup,
      nsCount: sim.nsQueue.length,
      ewCount: sim.ewQueue.length,
      pedCount: sim.pedQueue.length,
      clearedVehicles: sim.clearedVehicles,
      clearedPeds: sim.clearedPeds,
      collisions: sim.collisions
    });
  }

  function simulate(level, blocks) {
    var sim = createSim(level);
    var procedures = {};
    var stepsGuard = 0;

    function runList(list) {
      var lastIf = null;
      for (var i = 0; i < list.length; i++) {
        if (++stepsGuard > 4000 || sim.collisions > 0) return;
        var b = list[i];
        if (b.type === 'define_priorityRule') {
          procedures.priorityRule = b.body || [];
          lastIf = null;
        } else if (b.type === 'call_priorityRule') {
          if (procedures.priorityRule) runList(procedures.priorityRule);
          lastIf = null;
        } else if (b.type === 'set_ns') {
          sim.nsLight = b.val || 'GO';
          sim.crosswalkOpen = false;
          lastIf = null;
        } else if (b.type === 'set_ew') {
          sim.ewLight = b.val || 'GO';
          sim.crosswalkOpen = false;
          lastIf = null;
        } else if (b.type === 'crosswalk') {
          sim.nsLight = 'STOP';
          sim.ewLight = 'STOP';
          sim.crosswalkOpen = true;
          advanceTick(sim);
          lastIf = null;
        } else if (b.type === 'solar') {
          sim.solarBackup = true;
          lastIf = null;
        } else if (b.type === 'wait') {
          var n = Math.max(1, Math.min(20, parseInt(b.n, 10) || 1));
          for (var w = 0; w < n; w++) {
            if (sim.collisions > 0) break;
            advanceTick(sim);
          }
          lastIf = null;
        } else if (b.type === 'repeat') {
          var times = Math.max(1, Math.min(25, parseInt(b.n, 10) || 1));
          for (var r = 0; r < times; r++) {
            if (sim.collisions > 0) break;
            runList(b.body || []);
          }
          lastIf = null;
        } else if (b.type === 'if_ns_q') {
          var condNs = sim.nsQueue.length >= (parseInt(b.n, 10) || 1);
          lastIf = condNs;
          if (condNs) runList(b.body || []);
        } else if (b.type === 'if_ew_q') {
          var condEw = sim.ewQueue.length >= (parseInt(b.n, 10) || 1);
          lastIf = condEw;
          if (condEw) runList(b.body || []);
        } else if (b.type === 'if_amb_ns') {
          var condAN = hasAmb(sim.nsQueue);
          lastIf = condAN;
          if (condAN) runList(b.body || []);
        } else if (b.type === 'if_amb_ew') {
          var condAE = hasAmb(sim.ewQueue);
          lastIf = condAE;
          if (condAE) runList(b.body || []);
        } else if (b.type === 'if_ped') {
          var condP = sim.pedQueue.length > 0;
          lastIf = condP;
          if (condP) runList(b.body || []);
        } else if (b.type === 'if_power') {
          var condPow = sim.gridPowerOff && !sim.solarBackup;
          lastIf = condPow;
          if (condPow) runList(b.body || []);
        } else if (b.type === 'if_and') {
          var condAnd = evalCond(sim, b.a || 'ped_waiting') && evalCond(sim, b.b || 'no_amb');
          lastIf = condAnd;
          if (condAnd) runList(b.body || []);
        } else if (b.type === 'if_or') {
          var condOr = evalCond(sim, b.a || 'amb_ns') || evalCond(sim, b.b || 'amb_ew');
          lastIf = condOr;
          if (condOr) runList(b.body || []);
        } else if (b.type === 'else') {
          if (lastIf === false) runList(b.body || []);
          lastIf = null;
        }
      }
    }

    runList(blocks || []);

    var allVehiclesDone = sim.clearedVehicles >= sim.totalVehicles;
    var allPedsDone = sim.clearedPeds >= sim.totalPeds;
    var solarOk = level.powerOutAt === null || sim.solarBackup;
    var pass = sim.collisions === 0 && !sim.ambDelayed && allVehiclesDone && allPedsDone && solarOk;
    var used = countBlocks(blocks || []);
    var bonus = pass && used <= level.par;
    var reason = '';
    if (!pass) {
      if (sim.jamReason) reason = sim.jamReason;
      else if (!solarOk) reason = 'Grid power went out — switch on solar backup when grid power is off!';
      else if (!allPedsDone) reason = 'Learners are still waiting at the crosswalk (' + sim.clearedPeds + '/' + sim.totalPeds + ' crossed).';
      else if (!allVehiclesDone) reason = 'Cleared ' + sim.clearedVehicles + '/' + sim.totalVehicles + ' vehicles. Add more ticks or balance both queues!';
    }
    return {
      pass: pass,
      bonus: bonus,
      used: used,
      reason: reason,
      sim: sim
    };
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var res = simulate(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: res.pass, bonus: res.bonus, reason: res.reason };
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LEVELS: LEVELS,
      simulate: simulate,
      verifyAllLevels: verifyAllLevels
    };
  }

  if (typeof document === 'undefined') return;

  // Browser UI & Phaser 3 Stage
  var state = {
    levelIdx: 0,
    blocks: [],
    targetContainer: null,
    sim: createSim(LEVELS[0]),
    wobble: 0,
    confetti: [],
    pulse: 0
  };

  function $(id) { return document.getElementById(id); }

  function setFeedback(msg, cls) {
    var el = $('tbFeedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'tb-feedback' + (cls ? ' ' + cls : '');
  }

  function countDone() {
    var n = 0;
    try {
      for (var i = 1; i <= LEVELS.length; i++) {
        if (localStorage.getItem('trafficboss' + i)) n++;
      }
    } catch (e) {}
    return n;
  }

  function saveProgress(id, bonus) {
    try {
      localStorage.setItem('trafficboss' + id, bonus ? '2' : '1');
      var done = countDone();
      var grade = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) ? ('Grade ' + ThinkaClass.session.grade) : 'Grade 7';
      var name = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.name) ? ThinkaClass.session.name : 'City Planner';
      var lb = JSON.parse(localStorage.getItem(LB_KEY) || '[]');
      if (!Array.isArray(lb)) lb = [];
      var existing = lb.find(function(e) { return e.name === name && e.grade === grade; });
      if (existing) {
        existing.stars = Math.max(existing.stars || 0, done);
        existing.updatedAt = new Date().toISOString();
      } else {
        lb.push({ name: name, grade: grade, stars: done, updatedAt: new Date().toISOString() });
      }
      lb.sort(function(a, b) { return (b.stars || 0) - (a.stars || 0); });
      localStorage.setItem(LB_KEY, JSON.stringify(lb.slice(0, 20)));

      localStorage.setItem(REPORT_KEY, JSON.stringify({
        app: 'Traffic Boss',
        levelsDone: done,
        totalLevels: LEVELS.length,
        updatedAt: new Date().toISOString(),
        summary: 'Traffic Boss: ' + done + '/' + LEVELS.length + ' smart intersection missions completed.'
      }));
    } catch (e) {}
  }

  function renderLevels() {
    var box = $('tbLevels');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < LEVELS.length; i++) {
      (function(idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var done = false;
        try { done = !!localStorage.getItem('trafficboss' + LEVELS[idx].id); } catch (e) {}
        btn.className = 'tb-lvl-btn' + (idx === state.levelIdx ? ' active' : (done ? ' done' : ''));
        btn.textContent = String(LEVELS[idx].id);
        btn.title = LEVELS[idx].title;
        btn.addEventListener('click', function() { selectLevel(idx); });
        box.appendChild(btn);
      })(i);
    }
  }

  
  var PALETTE_BY_LEVEL = {"1":["set_ns","wait"],"2":["set_ns","set_ew","wait"],"3":["set_ns","set_ew","crosswalk","wait"],"4":["set_ns","set_ew","crosswalk","wait","repeat","if_ns_q","if_ew_q","else"],"5":["set_ns","set_ew","crosswalk","wait","repeat","if_ns_q","if_ew_q","if_amb_ns","if_amb_ew","else"],"6":["set_ns","set_ew","crosswalk","wait","repeat","if_ns_q","if_ew_q","if_amb_ns","if_amb_ew","else"],"7":["set_ns","set_ew","crosswalk","wait","repeat","if_ns_q","if_ew_q","if_amb_ns","if_amb_ew","else"],"8":["set_ns","set_ew","crosswalk","solar","wait","repeat","if_ns_q","if_ew_q","if_amb_ns","if_amb_ew","if_power","else"],"9":["set_ns","set_ew","crosswalk","solar","wait","repeat","if_ns_q","if_ew_q","if_amb_ns","if_amb_ew","if_ped","if_power","if_and","else"],"10":["set_ns","set_ew","crosswalk","solar","wait","repeat","if_ns_q","if_ew_q","if_amb_ns","if_amb_ew","if_ped","if_power","if_and","if_or","else"],"11":null,"12":null};
  function updatePaletteForLevel(levelId) {
    var pal = $('tbPalette');
    if (!pal) return;
    var allowed = levelId == null ? null : PALETTE_BY_LEVEL[levelId];
    var btns = pal.querySelectorAll('[data-add]');
    for (var i = 0; i < btns.length; i++) {
      var k = btns[i].getAttribute('data-add');
      btns[i].hidden = !!(allowed && allowed.indexOf(k) === -1);
    }
  }

  function selectLevel(idx) {
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var lv = LEVELS[state.levelIdx];
    state.blocks = deepClone(lv.starter || []);
    state.targetContainer = null;
    state.sim = createSim(lv);
    state.wobble = 0;
    state.confetti = [];
    if ($('tbGoalTitle')) $('tbGoalTitle').textContent = lv.title;
    if ($('tbGoalText')) $('tbGoalText').textContent = lv.goal;
    if ($('tbParBadge')) $('tbParBadge').textContent = 'Par: ' + lv.par + ' blocks';
    if ($('tbNextBtn')) $('tbNextBtn').hidden = true;
    setFeedback('Program the smart intersection and press Run Signals!', '');
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
  }

  function makeBlock(type) {
    if (type === 'set_ns') return { type: 'set_ns', val: 'GO' };
    if (type === 'set_ew') return { type: 'set_ew', val: 'GO' };
    if (type === 'wait') return { type: 'wait', n: 2 };
    if (type === 'repeat') return { type: 'repeat', n: 6, body: [] };
    if (type === 'if_ns_q') return { type: 'if_ns_q', n: 2, body: [] };
    if (type === 'if_ew_q') return { type: 'if_ew_q', n: 3, body: [] };
    if (type === 'if_amb_ns' || type === 'if_amb_ew' || type === 'if_ped' || type === 'if_power' || type === 'else' || type === 'define_priorityRule') {
      return { type: type, body: [] };
    }
    if (type === 'if_and') return { type: 'if_and', a: 'ped_waiting', b: 'no_amb', body: [] };
    if (type === 'if_or') return { type: 'if_or', a: 'amb_ns', b: 'amb_ew', body: [] };
    return { type: type };
  }

  function addBlock(type) {
    var b = makeBlock(type);
    var dest = state.targetContainer || state.blocks;
    dest.push(b);
    renderWorkspace();
    if (window.ThinkaSfx && ThinkaSfx.click) ThinkaSfx.click();
  }

  function blockKindClass(type) {
    if (type === 'set_ns' || type === 'set_ew') return 'tb-block--sig';
    if (type === 'crosswalk' || type === 'solar' || type === 'wait') return 'tb-block--safe';
    if (type === 'define_priorityRule' || type === 'call_priorityRule') return 'tb-block--fn';
    return 'tb-block--ctrl';
  }

  function makeCondSelect(val, onChange) {
    var sel = document.createElement('select');
    var keys = Object.keys(COND_LABELS);
    for (var i = 0; i < keys.length; i++) {
      var opt = document.createElement('option');
      opt.value = keys[i];
      opt.textContent = COND_LABELS[keys[i]];
      if (keys[i] === val) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', function() { onChange(sel.value); });
    return sel;
  }

  function renderBlockList(list, parentEl) {
    for (var i = 0; i < list.length; i++) {
      (function(idx) {
        var b = list[idx];
        var row = document.createElement('div');
        row.className = 'tb-block ' + blockKindClass(b.type);

        if (b.type === 'set_ns' || b.type === 'set_ew') {
          row.appendChild(document.createTextNode(b.type === 'set_ns' ? 'set N-S light ' : 'set E-W light '));
          var sel = document.createElement('select');
          ['GO', 'STOP'].forEach(function(optVal) {
            var o = document.createElement('option');
            o.value = optVal; o.textContent = optVal;
            if (b.val === optVal) o.selected = true;
            sel.appendChild(o);
          });
          sel.addEventListener('change', function() { b.val = sel.value; });
          row.appendChild(sel);
        } else if (b.type === 'crosswalk') {
          row.appendChild(document.createTextNode('open crosswalk (pause traffic)'));
        } else if (b.type === 'solar') {
          row.appendChild(document.createTextNode('switch solar backup ON'));
        } else if (b.type === 'wait' || b.type === 'repeat' || b.type === 'if_ns_q' || b.type === 'if_ew_q') {
          var lbl = b.type === 'wait' ? 'wait ' : (b.type === 'repeat' ? 'repeat ' : (b.type === 'if_ns_q' ? 'if N-S queue >= ' : 'if E-W queue >= '));
          row.appendChild(document.createTextNode(lbl));
          var inp = document.createElement('input');
          inp.type = 'number'; inp.min = '1'; inp.max = '20'; inp.style.width = '46px';
          inp.value = String(b.n || 1);
          inp.addEventListener('change', function() { b.n = parseInt(inp.value, 10) || 1; });
          row.appendChild(inp);
          if (b.type === 'wait') row.appendChild(document.createTextNode(' ticks'));
          if (b.type === 'repeat') row.appendChild(document.createTextNode(' times'));
        } else if (b.type === 'if_amb_ns') {
          row.appendChild(document.createTextNode('if ambulance on N-S'));
        } else if (b.type === 'if_amb_ew') {
          row.appendChild(document.createTextNode('if ambulance on E-W'));
        } else if (b.type === 'if_ped') {
          row.appendChild(document.createTextNode('if pedestrian waiting'));
        } else if (b.type === 'if_power') {
          row.appendChild(document.createTextNode('if grid power off'));
        } else if (b.type === 'if_and' || b.type === 'if_or') {
          row.appendChild(document.createTextNode('if '));
          row.appendChild(makeCondSelect(b.a || 'ped_waiting', function(v) { b.a = v; }));
          row.appendChild(document.createTextNode(b.type === 'if_and' ? ' AND ' : ' OR '));
          row.appendChild(makeCondSelect(b.b || 'no_amb', function(v) { b.b = v; }));
        } else if (b.type === 'else') {
          row.appendChild(document.createTextNode('else'));
        } else if (b.type === 'define_priorityRule') {
          row.appendChild(document.createTextNode('define priorityRule'));
        } else if (b.type === 'call_priorityRule') {
          row.appendChild(document.createTextNode('call priorityRule'));
        }

        var del = document.createElement('button');
        del.type = 'button'; del.className = 'tb-del'; del.textContent = '×';
        del.addEventListener('click', function(ev) {
          ev.stopPropagation();
          if (state.targetContainer === b.body) state.targetContainer = null;
          list.splice(idx, 1);
          renderWorkspace();
        });
        row.appendChild(del);

        if (b.body) {
          var bodyEl = document.createElement('div');
          bodyEl.className = 'tb-block-body' + (state.targetContainer === b.body ? ' selected' : '');
          bodyEl.addEventListener('click', function(ev) {
            ev.stopPropagation();
            state.targetContainer = (state.targetContainer === b.body) ? null : b.body;
            renderWorkspace();
          });
          if (b.body.length === 0) {
            var hint = document.createElement('span');
            hint.style.fontSize = '11px'; hint.style.color = '#6B617A';
            hint.textContent = state.targetContainer === b.body ? 'Adding blocks here…' : 'Click to add blocks inside';
            bodyEl.appendChild(hint);
          } else {
            renderBlockList(b.body, bodyEl);
          }
          row.appendChild(bodyEl);
        }

        parentEl.appendChild(row);
      })(i);
    }
  }

  function renderWorkspace() {
    var ws = $('tbWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (state.blocks.length === 0) {
      ws.innerHTML = '<div class="tb-empty">Click blocks above to build your smart intersection program.</div>';
      return;
    }
    renderBlockList(state.blocks, ws);
  }

  function spawnConfetti() {
    var cols = [0xFF5A1F, 0xFFC233, 0x14B8A6, 0x1FA463, 0x8B6CF6];
    for (var i = 0; i < 42; i++) {
      state.confetti.push({
        x: 683 + (Math.random() - 0.5) * 420,
        y: 260 + (Math.random() - 0.5) * 100,
        vx: (Math.random() - 0.5) * 7,
        vy: -3 - Math.random() * 5,
        col: cols[i % cols.length],
        life: 1
      });
    }
  }

  function runProgram() {
    var lv = LEVELS[state.levelIdx];
    if (!state.blocks || state.blocks.length === 0) {
      state.wobble = 1;
      setFeedback('Add at least one signal block before running the intersection!', 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
      return;
    }
    var res = simulate(lv, state.blocks);
    state.sim = res.sim;
    if (res.pass) {
      state.wobble = 0;
      saveProgress(lv.id, res.bonus);
      renderLevels();
      spawnConfetti();
      var bonusTxt = res.bonus ? ' ★ Efficiency Bonus Star!' : '';
      setFeedback('Zero collisions! Cleared ' + res.sim.clearedVehicles + ' vehicles & ' + res.sim.clearedPeds + ' learners in ' + res.used + ' blocks.' + bonusTxt, 'pass');
      if ($('tbNextBtn') && state.levelIdx < LEVELS.length - 1) $('tbNextBtn').hidden = false;
      if (window.ThinkaSfx && ThinkaSfx.win) ThinkaSfx.win();
      if (window.ThinkaSynth && ThinkaSynth.playNote) ThinkaSynth.playNote('C5', 0.14);
    } else {
      state.wobble = 1;
      setFeedback('Traffic jam check: ' + res.reason, 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
    }
  }

  function drawVehicle(g, x, y, horizontal, kind, pulse) {
    var w = horizontal ? 62 : 38;
    var h = horizontal ? 38 : 62;
    var bodyCol = kind === 'ambulance' ? 0xFFFFFF : (kind === 'taxi' ? 0xFFFDF7 : 0xFF5A1F);
    g.fillStyle(bodyCol, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 9);
    g.lineStyle(3, 0x241C35, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 9);

    if (kind === 'taxi') {
      // Iconic SA minibus taxi gold & teal stripe
      g.fillStyle(0xFFC233, 1);
      if (horizontal) g.fillRect(x - w / 2 + 4, y - 4, w - 8, 8);
      else g.fillRect(x - 4, y - h / 2 + 4, 8, h - 8);
      g.fillStyle(0x14B8A6, 1);
      if (horizontal) g.fillRect(x - 10, y - 10, 20, 20);
      else g.fillRect(x - 10, y - 10, 20, 20);
    } else if (kind === 'ambulance') {
      // Flashing tidepool beacon
      var glow = 0.55 + 0.45 * Math.sin(pulse * 10);
      g.fillStyle(0x14B8A6, glow);
      g.fillCircle(x, y, 16);
      g.fillStyle(0x14B8A6, 1);
      g.fillRect(x - 3, y - 9, 6, 18);
      g.fillRect(x - 9, y - 3, 18, 6);
    } else {
      // Car windshield
      g.fillStyle(0x14B8A6, 1);
      if (horizontal) g.fillRoundedRect(x + 4, y - 11, 14, 22, 4);
      else g.fillRoundedRect(x - 11, y + 4, 22, 14, 4);
    }
  }

  function mountStage() {
    var container = $('tbStage');
    if (!container || !root.ThinkaPhaser) return;

    root.ThinkaPhaser.load(function() {
      var hudTexts = {};
      var scene = {
        key: 'TrafficBossScene',
        create: function() {
          this.g = this.add.graphics();
          var style = { fontFamily: 'Bricolage Grotesque, Andika, sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#241C35' };
          hudTexts.tick = this.add.text(32, 24, '', style);
          hudTexts.cleared = this.add.text(230, 24, '', style);
          hudTexts.safety = this.add.text(555, 24, '', style);
          hudTexts.power = this.add.text(875, 24, '', style);
          hudTexts.nsSensor = this.add.text(780, 128, '', { fontFamily: 'Andika, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#241C35' });
          hudTexts.ewSensor = this.add.text(225, 488, '', { fontFamily: 'Andika, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#241C35' });
          hudTexts.pedSensor = this.add.text(780, 520, '', { fontFamily: 'Andika, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#241C35' });
          hudTexts.cityTag = this.add.text(34, 718, 'JOBURG / PRETORIA SMART CROSSROADS · SOLAR-READY', { fontFamily: 'Andika, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#6B617A' });
        },
        update: function(time, delta) {
          var g = this.g;
          g.clear();
          state.pulse += (delta || 16) / 1000;
          if (state.wobble > 0) state.wobble = Math.max(0, state.wobble - 0.025);
          var wob = Math.sin(state.wobble * 28) * state.wobble * 8;

          var sim = state.sim;
          var cx = 683 + wob;
          var cy = 415;

          // Paper background
          g.fillStyle(0xFBF6EC, 1);
          g.fillRect(0, 0, 1366, 768);

          // Top HUD bar
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(18, 12, 1330, 52, 14);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(18, 12, 1330, 52, 14);

          var powered = !sim.gridPowerOff || sim.solarBackup;
          hudTexts.tick.setText('Tick: ' + sim.tick + '/' + sim.level.maxTicks);
          hudTexts.cleared.setText('Cleared: ' + sim.clearedVehicles + '/' + sim.totalVehicles + ' cars · ' + sim.clearedPeds + '/' + sim.totalPeds + ' learners');
          hudTexts.safety.setText(sim.collisions === 0 ? 'Shield: 0 Collisions ✓' : 'Jam Alert: ' + sim.collisions + ' conflict');
          hudTexts.safety.setColor(sim.collisions === 0 ? '#1FA463' : '#8B6CF6');
          hudTexts.power.setText(sim.solarBackup ? 'Power: Solar Backup ON ☀' : (sim.gridPowerOff ? 'Power: Load-Shedding!' : 'Power: City Grid ON'));
          hudTexts.power.setColor(sim.solarBackup ? '#1FA463' : (sim.gridPowerOff ? '#8B6CF6' : '#241C35'));

          // 4 city park blocks with Jacaranda trees
          var blocks = [
            { x: 40, y: 86, w: 515, h: 215 },
            { x: 810, y: 86, w: 515, h: 215 },
            { x: 40, y: 530, w: 515, h: 175 },
            { x: 810, y: 530, w: 515, h: 175 }
          ];
          for (var b = 0; b < blocks.length; b++) {
            var bk = blocks[b];
            g.fillStyle(0xE8F3E6, 1);
            g.fillRoundedRect(bk.x, bk.y, bk.w, bk.h, 18);
            g.lineStyle(3, 0x241C35, 1);
            g.strokeRoundedRect(bk.x, bk.y, bk.w, bk.h, 18);
          }

          // Jacaranda trees in corners
          var trees = [[110, 150], [210, 190], [1220, 150], [1130, 210], [120, 620], [1220, 620]];
          for (var t = 0; t < trees.length; t++) {
            g.fillStyle(0x8B6CF6, 0.85);
            g.fillCircle(trees[t][0], trees[t][1], 28);
            g.lineStyle(2.5, 0x241C35, 1);
            g.strokeCircle(trees[t][0], trees[t][1], 28);
            g.fillStyle(0xA78BFA, 0.7);
            g.fillCircle(trees[t][0] - 9, trees[t][1] - 8, 12);
          }

          // Asphalt roads
          g.fillStyle(0x362F4A, 1);
          g.fillRect(cx - 115, 76, 230, 635);
          g.fillRect(30, cy - 100, 1306, 200);
          g.lineStyle(4, 0x241C35, 1);
          g.strokeRect(cx - 115, 76, 230, 635);
          g.strokeRect(30, cy - 100, 1306, 200);

          // Center road box
          g.fillStyle(0x3D3554, 1);
          g.fillRect(cx - 113, cy - 98, 226, 196);

          // Dashed lane dividers
          g.fillStyle(0xFBF6EC, 0.85);
          for (var dy = 96; dy < 290; dy += 34) g.fillRect(cx - 3, dy, 6, 18);
          for (var dy2 = 540; dy2 < 695; dy2 += 34) g.fillRect(cx - 3, dy2, 6, 18);
          for (var dx = 60; dx < 540; dx += 38) g.fillRect(dx, cy - 3, 20, 6);
          for (var dx2 = 825; dx2 < 1310; dx2 += 38) g.fillRect(dx2, cy - 3, 20, 6);

          // Zebra crosswalk stripes (N, S, E, W)
          var cwCol = sim.crosswalkOpen ? 0x14B8A6 : 0xFBF6EC;
          g.fillStyle(cwCol, 1);
          for (var s = -92; s <= 76; s += 28) {
            g.fillRect(cx + s, cy - 122, 16, 22);
            g.fillRect(cx + s, cy + 100, 16, 22);
          }

          // Smart Solar Traffic Light Poles (N-S & E-W)
          function drawSignal(px, py, lightState, label) {
            // Solar panel cap
            g.fillStyle(sim.solarBackup ? 0xFFC233 : 0x14B8A6, 1);
            g.fillRoundedRect(px - 22, py - 58, 44, 14, 4);
            g.lineStyle(2.5, 0x241C35, 1);
            g.strokeRoundedRect(px - 22, py - 58, 44, 14, 4);
            // Pole housing
            g.fillStyle(0x241C35, 1);
            g.fillRoundedRect(px - 18, py - 42, 36, 74, 10);
            var stopCol = !powered ? 0x8B6CF6 : (lightState === 'STOP' ? 0xFF5A1F : 0x4A4260);
            var goCol = !powered ? 0x4A4260 : (lightState === 'GO' ? 0x1FA463 : 0x4A4260);
            g.fillStyle(stopCol, 1);
            g.fillCircle(px, py - 22, 11);
            g.fillStyle(goCol, 1);
            g.fillCircle(px, py + 12, 11);
          }
          drawSignal(cx + 148, cy - 140, sim.nsLight, 'N-S');
          drawSignal(cx - 148, cy + 140, sim.ewLight, 'E-W');

          // Queue sensor pads
          g.fillStyle(0xFFFFFF, 0.94);
          g.fillRoundedRect(768, 116, 240, 44, 10);
          g.fillRoundedRect(212, 476, 240, 44, 10);
          g.fillRoundedRect(768, 508, 260, 44, 10);
          g.lineStyle(2.5, 0x241C35, 1);
          g.strokeRoundedRect(768, 116, 240, 44, 10);
          g.strokeRoundedRect(212, 476, 240, 44, 10);
          g.strokeRoundedRect(768, 508, 260, 44, 10);

          hudTexts.nsSensor.setText('N-S Queue: ' + sim.nsQueue.length + (hasAmb(sim.nsQueue) ? ' 🚑' : ''));
          hudTexts.ewSensor.setText('E-W Queue: ' + sim.ewQueue.length + (hasAmb(sim.ewQueue) ? ' 🚑' : ''));
          hudTexts.pedSensor.setText('Crosswalk: ' + sim.pedQueue.length + ' waiting');

          // Render queued N-S vehicles
          for (var ni = 0; ni < Math.min(4, sim.nsQueue.length); ni++) {
            drawVehicle(g, cx - 50, cy - 165 - ni * 72, false, sim.nsQueue[ni].kind, state.pulse);
          }
          // Render queued E-W vehicles
          for (var ei = 0; ei < Math.min(5, sim.ewQueue.length); ei++) {
            drawVehicle(g, cx - 175 - ei * 78, cy + 44, true, sim.ewQueue[ei].kind, state.pulse);
          }
          // Render waiting learners at crosswalk
          for (var pi = 0; pi < Math.min(4, sim.pedQueue.length); pi++) {
            var lx = cx + 148 + pi * 26;
            var ly = cy + 112;
            g.fillStyle(0xFFC233, 1);
            g.fillCircle(lx, ly - 10, 10);
            g.lineStyle(2.5, 0x241C35, 1);
            g.strokeCircle(lx, ly - 10, 10);
            g.fillStyle(0x14B8A6, 1);
            g.fillRoundedRect(lx - 8, ly, 16, 18, 5);
            g.strokeRoundedRect(lx - 8, ly, 16, 18, 5);
          }

          // Jacaranda wobble ring if collision/jam
          if (sim.collisions > 0 || state.wobble > 0.05) {
            g.lineStyle(6, 0x8B6CF6, 0.85);
            g.strokeCircle(cx, cy, 88 + Math.sin(state.pulse * 12) * 8);
          }

          // Confetti
          for (var c = state.confetti.length - 1; c >= 0; c--) {
            var p = state.confetti[c];
            p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life -= 0.016;
            if (p.life <= 0) state.confetti.splice(c, 1);
            else {
              g.fillStyle(p.col, p.life);
              g.fillRect(p.x, p.y, 10, 10);
            }
          }
        }
      };

      root.ThinkaPhaser.mount(container, {
        width: 1366,
        height: 768,
        backgroundColor: '#FBF6EC',
        scene: scene
      });
    });
  }

  function wireUI() {
    var pal = $('tbPalette');
    if (pal) {
      pal.addEventListener('click', function(ev) {
        var btn = ev.target.closest('[data-add]');
        if (!btn) return;
        addBlock(btn.getAttribute('data-add'));
      });
    }
    if ($('tbRunBtn')) $('tbRunBtn').addEventListener('click', runProgram);
    if ($('tbResetBtn')) $('tbResetBtn').addEventListener('click', function() { selectLevel(state.levelIdx); });
    if ($('tbClearBtn')) $('tbClearBtn').addEventListener('click', function() {
      state.blocks = [];
      state.targetContainer = null;
      renderWorkspace();
    });
    if ($('tbNextBtn')) $('tbNextBtn').addEventListener('click', function() { selectLevel(state.levelIdx + 1); });
    if ($('tbHintBtn')) $('tbHintBtn').addEventListener('click', function() {
      setFeedback('Hint: ' + LEVELS[state.levelIdx].hint, '');
    });
  }

  root.ThinkaTrafficBoss = {
    LEVELS: LEVELS,
    selectLevel: selectLevel,
    loadSolution: function() {
      state.blocks = deepClone(LEVELS[state.levelIdx].solution);
      state.targetContainer = null;
      renderWorkspace();
    },
    runProgram: runProgram,
    getState: function() { return state; }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
      wireUI();
      selectLevel(0);
      mountStage();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
