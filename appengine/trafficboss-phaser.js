/**
 * Traffic Boss — South African Smart City Intersection Coding Simulator (Grades 5–9)
 * 100% offline Phaser 3 Canvas 2D, Signal & Paper palette, deterministic 12-level engine.
 */
(function(root) {
  'use strict';

  var LB_KEY = 'thinkaLeaderboard_trafficboss';
  var REPORT_KEY = 'thinkaReport_trafficboss';

  var COND_LABELS = {
    ped_waiting: 'a learner is waiting',
    no_amb: 'no ambulance',
    amb_ns: 'ambulance on Up-Down road',
    amb_ew: 'ambulance on Left-Right road',
    power_off: 'the power is off',
    ns_q_1: '1 or more cars on Up-Down',
    ns_q_2: '2 or more cars on Up-Down',
    ew_q_1: '1 or more cars on Left-Right',
    ew_q_2: '2 or more cars on Left-Right'
  };

  // Child-facing road names. Internally the roads stay NS (drawn up-down)
  // and EW (drawn left-right).
  var ROAD_NAME = { NS: 'Up-Down road', EW: 'Left-Right road' };
  // Light values stay GO / STOP in programs; children see the colour.
  var LIGHT_WORD = { GO: 'Green', STOP: 'Red' };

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
      title: 'L1 · Green Light, Go!',
      mission: ['🚦', 'Turn Up-Down green for 4 seconds'],
      goal: '4 cars are waiting on the Up-Down road. Turn the Up-Down light green, then wait 4 seconds. One car drives across each second.',
      hints: [
        'Which road has cars waiting? Which colour lets them go?',
        'Cars drive while the light is green. A “wait” block gives them time.',
        {say: 'Start with the Up-Down road light. Make it green.', glow: 'set_ns'}
      ],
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
      title: 'L2 · Take Turns',
      mission: ['🔁', 'Let each road take a turn'],
      goal: '3 cars wait on the Up-Down road and 3 on the Left-Right road. Let Up-Down go first, turn it red, then let Left-Right go. No bumps!',
      hints: [
        'Both roads have 3 cars. How can they take turns without bumping?',
        'One road must turn red before the other road turns green.',
        {say: 'Start like Level 1: Up-Down green, then wait for its 3 cars.', glow: 'wait'}
      ],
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
      title: 'L3 · Learners Crossing',
      mission: ['🚸', 'Let cars go, then learners cross'],
      goal: 'Let 2 Up-Down cars across, then let the 2 school learners cross the road, then let the last 2 Up-Down cars across.',
      hints: [
        'When is it safe for the learners to cross?',
        '“let learners cross” stops all the cars for a moment.',
        {say: 'Let 2 cars go first. Then the learners can cross.', glow: 'crosswalk'}
      ],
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
      title: 'L4 · Count the Cars',
      mission: ['🚗', 'Give green to the busier road'],
      goal: 'A road sensor counts the waiting cars. Repeat 6 times: if 3 or more cars wait on Left-Right, give Left-Right the green light. Otherwise give Up-Down green, or finish Left-Right when Up-Down is empty.',
      hints: [
        'Which road has more cars waiting? Does that change over time?',
        'An if block can check the cars. Its otherwise part covers the rest.',
        {say: 'Put your if inside the repeat, so it checks every second.', glow: 'if_ew_q'}
      ],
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
      title: 'L5 · Ambulance First!',
      mission: ['🚑', 'Let the ambulance through first'],
      goal: 'An ambulance comes on the Left-Right road after 2 seconds! Whenever it is waiting, give Left-Right the green light straight away.',
      hints: [
        'Where does the ambulance come from? What does it need?',
        'An “if ambulance on Left-Right” block can spot it.',
        {say: 'Inside the repeat, check for the ambulance first.', glow: 'if_amb_ew'}
      ],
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
      title: 'L6 · Fix-It: Two Green Lights',
      mission: ['🔧', 'Fix the plan: one green at a time'],
      goal: 'This plan has a bug: it turns BOTH roads green at the same time, so the cars would bump. Fix it so all 4 cars get across safely.',
      hints: [
        'Look at the plan. When are both lights green at once?',
        'Before one road goes green, the other road needs a red light.',
        'Find the second green light. What should happen just before it?'
      ],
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
      mission: ['🚕', 'Share green between two busy roads'],
      goal: 'Joburg minibus taxis pour in on both roads! Inside a repeat block, use if and otherwise blocks to give the busy road its turn.',
      hints: [
        'Which road is busier right now? Keep watching both roads.',
        'Inside a repeat, an if and an otherwise can pick the busy road.',
        {say: 'Check the Up-Down cars first. Give the busy road its turn.', glow: 'if_ns_q'}
      ],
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
      title: 'L8 · Load-Shedding: Solar Power',
      mission: ['☀️', 'Use solar power when the power goes off'],
      goal: 'The power goes off after 3 seconds (load-shedding)! When the power is off, turn on solar power so all 6 cars still get across.',
      hints: [
        'What happens to the lights when the power goes off?',
        'An “if the power is off” block can switch on solar power.',
        {say: 'Put the power check at the top, inside your repeat.', glow: 'if_power'}
      ],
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
      title: 'L9 · Both Must Be True (AND)',
      mission: ['🚸', 'Let learners cross only when safe'],
      goal: 'Let learners cross ONLY when a learner is waiting AND there is no ambulance. AND means both things must be true. Otherwise, keep the cars moving.',
      hints: [
        'Two things must both be true before learners cross. What are they?',
        'An “and” block is only true when both parts are true.',
        {say: 'Use the “and” block: a learner is waiting, and no ambulance.', glow: 'if_and'}
      ],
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
      title: 'L10 · Either One Is True (OR)',
      mission: ['🚑', 'Send any ambulance through first'],
      goal: 'Ambulances come on BOTH roads! OR means at least one of the two things is true. If there is an ambulance on Up-Down OR on Left-Right, give that road green first.',
      hints: [
        'Ambulances can come on either road. What must happen first?',
        'An “or” block is true when at least one part is true.',
        {say: 'Use the “or” block to spot an ambulance on either road.', glow: 'if_or'}
      ],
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
      title: 'L11 · My Traffic Plan (Function)',
      mission: ['🧩', 'Build a Traffic Plan, use it 20 times'],
      goal: 'Build your Traffic Plan once, then use it 20 times! A function is a group of blocks with a name that you can use again. The plan: ambulances first, then learners, then the road with cars.',
      hints: [
        'Which jobs does your plan do every second, and in what order?',
        'Make your plan once, then a repeat can use it again and again.',
        {say: 'Fill “make my Traffic Plan” first. Ambulances come first.', glow: 'define_priorityRule'}
      ],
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
      mission: ['🏆', 'Keep Joburg moving at peak hour'],
      goal: 'Peak hour in Joburg! Ambulances, minibus taxis, learners, and load-shedding after 4 seconds. Try to use 25 blocks or fewer for 3 stars!',
      hints: [
        'It is peak hour with load-shedding. What must the plan check first?',
        'Your Traffic Plan is a great start. It needs one more check.',
        {say: 'Put the power check at the very top of your plan.', glow: 'if_power'}
      ],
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
      sim.jamReason = 'Both roads were green at the same time, so cars bumped. Turn one road red first!';
    } else if (sim.crosswalkOpen && (sim.nsLight === 'GO' || sim.ewLight === 'GO')) {
      sim.collisions++;
      sim.jamReason = 'Keep both lights red while learners cross the road!';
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
          sim.jamReason = 'An ambulance waited too long on the ' + ROAD_NAME[allQ[i].lane] + '. Give it a green light straight away!';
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
    // Blocks in the order they ran (for the live highlight), and the block
    // that was running when something went wrong.
    var ran = [];
    var failAt = null;

    function runList(list) {
      var lastIf = null;
      for (var i = 0; i < list.length; i++) {
        if (++stepsGuard > 4000 || sim.collisions > 0) return;
        var b = list[i];
        if (b.type !== 'define_priorityRule') ran.push(b);
        runBlock(b);
        if (!failAt && (sim.collisions > 0 || sim.ambDelayed)) failAt = b;
      }

      function runBlock(b) {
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
      else if (!solarOk) reason = 'The power went off (load-shedding). Turn on solar power when the power is off!';
      else if (!allPedsDone) reason = 'Some learners are still waiting to cross (' + sim.clearedPeds + ' of ' + sim.totalPeds + ' crossed).';
      else if (!allVehiclesDone) reason = 'Only ' + sim.clearedVehicles + ' of ' + sim.totalVehicles + ' cars got across. Wait more seconds, or give both roads a turn!';
    }
    return {
      pass: pass,
      bonus: bonus,
      used: used,
      reason: reason,
      sim: sim,
      ran: ran,
      failAt: failAt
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
      // Best so far: a later win with more blocks never lowers a '2' (bonus).
      if (bonus || localStorage.getItem('trafficboss' + id) !== '2') localStorage.setItem('trafficboss' + id, bonus ? '2' : '1');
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
        summary: 'Traffic Boss: ' + done + '/' + LEVELS.length + ' traffic light missions done.'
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
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.blocks = deepClone(lv.starter || []);
    state.targetContainer = null;
    state.sim = createSim(lv);
    state.wobble = 0;
    state.confetti = [];
    if ($('tbGoalTitle')) $('tbGoalTitle').textContent = lv.title;
    if ($('tbGoalText')) $('tbGoalText').textContent = lv.goal;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#tbPanel', desc: '#tbGoalText', id: 'trafficboss'});
    if ($('tbParBadge')) $('tbParBadge').textContent = 'Target: ' + lv.par + ' blocks';
    if ($('tbNextBtn')) $('tbNextBtn').hidden = true;
    setFeedback('Add blocks to plan the traffic lights, then press Run Traffic!', '');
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
        if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);

        if (b.type === 'set_ns' || b.type === 'set_ew') {
          row.appendChild(document.createTextNode(b.type === 'set_ns' ? 'Up-Down road light: ' : 'Left-Right road light: '));
          var sel = document.createElement('select');
          ['GO', 'STOP'].forEach(function(optVal) {
            var o = document.createElement('option');
            o.value = optVal; o.textContent = LIGHT_WORD[optVal];
            if (b.val === optVal) o.selected = true;
            sel.appendChild(o);
          });
          sel.addEventListener('change', function() { b.val = sel.value; });
          row.appendChild(sel);
        } else if (b.type === 'crosswalk') {
          row.appendChild(document.createTextNode('let learners cross (both lights red, 1 second)'));
        } else if (b.type === 'solar') {
          row.appendChild(document.createTextNode('turn on solar power'));
        } else if (b.type === 'wait' || b.type === 'repeat' || b.type === 'if_ns_q' || b.type === 'if_ew_q') {
          var lbl = b.type === 'wait' ? 'wait ' : (b.type === 'repeat' ? 'repeat ' : 'if at least ');
          row.appendChild(document.createTextNode(lbl));
          var inp = document.createElement('input');
          inp.type = 'number'; inp.min = '1'; inp.max = '20'; inp.style.width = '46px';
          inp.value = String(b.n || 1);
          inp.addEventListener('change', function() { b.n = parseInt(inp.value, 10) || 1; });
          inp.addEventListener('input', function() { if (parseInt(inp.value, 10) > 0) b.n = parseInt(inp.value, 10); });
          row.appendChild(inp);
          if (b.type === 'wait') row.appendChild(document.createTextNode(' seconds (1 car each second)'));
          if (b.type === 'repeat') row.appendChild(document.createTextNode(' times'));
          if (b.type === 'if_ns_q') row.appendChild(document.createTextNode(' cars wait on Up-Down road'));
          if (b.type === 'if_ew_q') row.appendChild(document.createTextNode(' cars wait on Left-Right road'));
        } else if (b.type === 'if_amb_ns') {
          row.appendChild(document.createTextNode('if ambulance on Up-Down road'));
        } else if (b.type === 'if_amb_ew') {
          row.appendChild(document.createTextNode('if ambulance on Left-Right road'));
        } else if (b.type === 'if_ped') {
          row.appendChild(document.createTextNode('if a learner is waiting to cross'));
        } else if (b.type === 'if_power') {
          row.appendChild(document.createTextNode('if the power is off (load-shedding)'));
        } else if (b.type === 'if_and' || b.type === 'if_or') {
          row.appendChild(document.createTextNode('if '));
          row.appendChild(makeCondSelect(b.a || 'ped_waiting', function(v) { b.a = v; }));
          row.appendChild(document.createTextNode(b.type === 'if_and' ? ' and ' : ' or '));
          row.appendChild(makeCondSelect(b.b || 'no_amb', function(v) { b.b = v; }));
          row.appendChild(document.createTextNode(b.type === 'if_and' ? ' (both true)' : ' (either one true)'));
        } else if (b.type === 'else') {
          row.appendChild(document.createTextNode('otherwise (else)'));
        } else if (b.type === 'define_priorityRule') {
          row.appendChild(document.createTextNode('my Traffic Plan is:'));
        } else if (b.type === 'call_priorityRule') {
          row.appendChild(document.createTextNode('do my Traffic Plan'));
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
            hint.style.fontSize = '14px'; hint.style.fontWeight = '700'; hint.style.color = '#6B617A';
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
    if (window.ThinkaBlocks && !renderWorkspace._tbWired) {
      renderWorkspace._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#tbPalette", program: "#tbWorkspace", getList: function() { return state.blocks; }, render: renderWorkspace });
    }
    var ws = $('tbWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (state.blocks.length === 0) {
      ws.innerHTML = '<div class="tb-empty tt-empty">Tap a block above to add Step 1 of your traffic light plan.</div>';
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    renderBlockList(state.blocks, ws);
    if (root.ThinkaTutorial) {
      root.ThinkaTutorial.numberRows(ws);
      root.ThinkaTutorial.update();
    }
  }

  // "New block!" / "New rule!" explainers: one for every level that brings
  // in a new block or a new idea (matches PALETTE_BY_LEVEL above).
  var SIG = '#1FA463', SAFE = '#14B8A6', CTRL = '#FFC233', FN = '#8B6CF6';
  function chip(k) { return '#tbPalette [data-add="' + k + '"]'; }
  var MECHANICS = {
    2: {badge: 'New block!', icon: 'light', title: 'Left-Right road light',
        diagram: [{b: 'Up-Down: Red', c: SIG}, '→', {b: 'Left-Right: Green', c: SIG}, '= the roads take turns!'],
        target: chip('set_ew'), tip: 'Tap the new light block!'},
    3: {badge: 'New block!', icon: 'walker', title: 'Let learners cross',
        diagram: [{b: 'let learners cross', c: SAFE}, '=', {i: 'light'}, 'both lights red', '→', {i: 'walker'}, 'learners walk over'],
        target: chip('crosswalk'), tip: 'Tap “let learners cross”!'},
    4: {badge: 'New block!', icon: 'repeat', title: 'Repeat + If cars wait',
        diagram: [{b: 'repeat 6 times', c: CTRL}, {b: 'if 3 cars wait', c: CTRL}, '→', {b: 'Green', c: SIG}, '= busy road goes!'],
        target: chip('repeat') + ', ' + chip('if_ew_q'), tip: 'Start with “repeat times”!'},
    5: {badge: 'New block!', icon: 'ambulance', title: 'If ambulance',
        diagram: [{b: 'if ambulance on Left-Right', c: CTRL}, '→', {b: 'Left-Right: Green', c: SIG}, '= it goes first!'],
        target: chip('if_amb_ew'), tip: 'Tap “if ambulance on Left-Right”!'},
    6: {badge: 'New rule!', icon: 'car', title: 'Fix-It: find the bug block',
        diagram: [{b: 'Up-Down: Green', c: SIG}, '+', {b: 'Left-Right: Green', c: SIG}, '=', 'bump!', '→', 'make one Red'],
        target: '#tbWorkspace > .tb-block:nth-child(2) select', tip: 'Change this light to Red!'},
    7: {badge: 'New rule!', icon: 'car', title: 'Taxis keep coming',
        diagram: [{b: 'repeat', c: CTRL}, {b: 'if cars wait', c: CTRL}, {b: 'otherwise', c: CTRL}, '= share the green light!'],
        target: chip('else'), tip: '“otherwise” runs when the if is not true'},
    8: {badge: 'New block!', icon: 'sun', title: 'Solar power',
        diagram: [{b: 'if the power is off', c: CTRL}, '→', {b: 'turn on solar power', c: SAFE}, '= the lights keep working!'],
        target: chip('if_power') + ', ' + chip('solar'), tip: 'Tap “if the power is off”!'},
    9: {badge: 'New block!', icon: 'check', title: 'If both true (and)',
        diagram: [{b: 'learner waiting', c: CTRL}, 'and', {b: 'no ambulance', c: CTRL}, '= both must be true'],
        target: chip('if_and'), tip: 'Tap “if both true (and)”!'},
    10: {badge: 'New block!', icon: 'check', title: 'If either true (or)',
        diagram: [{b: 'ambulance on Up-Down', c: CTRL}, 'or', {b: 'on Left-Right', c: CTRL}, '= one is enough!'],
        target: chip('if_or'), tip: 'Tap “if either true (or)”!'},
    11: {badge: 'New block!', icon: 'fn', title: 'My Traffic Plan',
        diagram: [{b: 'make my Traffic Plan', c: FN}, '→', {b: 'do my Traffic Plan', c: FN}, '× 20', '= less work!'],
        target: chip('define_priorityRule') + ', ' + chip('call_priorityRule'), tip: 'First tap “make my Traffic Plan”!'}
  };

  /** Concrete "why it missed + what to try" for a run that did not pass. */
  function nudgeFor(lv, res) {
    var s = res.sim;
    if (s.collisions > 0 && s.crosswalkOpen) {
      return {message: 'A car drove while learners were crossing!',
              tip: 'Use “let learners cross” on its own: it keeps both lights red.'};
    }
    if (s.collisions > 0) {
      return {message: 'Bump! Both roads were green at the same time.',
              tip: 'Turn one road Red before you turn the other road Green.'};
    }
    if (s.ambDelayed) {
      return {message: 'The ambulance had to wait in the traffic.',
              tip: 'Use “if ambulance on …” and give that road Green straight away.'};
    }
    if (lv.powerOutAt !== null && !s.solarBackup) {
      return {message: 'The power went off and the lights went dark.',
              tip: 'Add “if the power is off” with “turn on solar power” inside.'};
    }
    if (s.clearedPeds < s.totalPeds) {
      var p = s.totalPeds - s.clearedPeds;
      return {message: p + (p === 1 ? ' learner is' : ' learners are') + ' still waiting to cross.',
              tip: 'Add “let learners cross” when the learners are at the road.'};
    }
    var left = s.totalVehicles - s.clearedVehicles;
    var ns = (s.nsQueue || []).length, ew = (s.ewQueue || []).length;
    var msg = 'Your plan stopped with ' + left + (left === 1 ? ' car' : ' cars') + ' still waiting.';
    // Cars still waiting at a green light just need more time.
    var greenWait = (s.nsLight === 'GO' ? ns : 0) + (s.ewLight === 'GO' ? ew : 0);
    if (greenWait > 0) {
      return {message: msg, tip: 'Wait ' + greenWait + ' more second' + (greenWait === 1 ? '' : 's') +
        ' at the green light: one car crosses each second.'};
    }
    // A road with cars but no green light needs its turn.
    if (ew > 0 && s.ewLight !== 'GO') {
      return {message: msg, tip: s.nsLight === 'GO' ?
        'Give Left-Right a turn: Up-Down Red, then Left-Right Green, then wait.' :
        'Turn the Left-Right light Green, then wait for the cars.'};
    }
    if (ns > 0 && s.nsLight !== 'GO') {
      return {message: msg, tip: s.ewLight === 'GO' ?
        'Give Up-Down a turn: Left-Right Red, then Up-Down Green, then wait.' :
        'Turn the Up-Down light Green, then wait for the cars.'};
    }
    return {message: msg,
            tip: 'Wait ' + left + ' more second' + (left === 1 ? '' : 's') + ': one car crosses each second.'};
  }

  /** After a run: walk the highlight through the blocks, then nudge or celebrate. */
  function afterRun(lv, res) {
    var T = root.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = state.levelIdx;
    var last = idx >= LEVELS.length - 1;
    T.playRun({
      container: '#tbWorkspace',
      steps: res.ran,
      pass: res.pass,
      failAt: res.failAt,
      nudge: res.pass ? null : nudgeFor(lv, res),
      onDone: function() {
        if (!res.pass || state.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.used, par: lv.par, app: 'trafficboss',
          cheer: last ? 'You beat every level! Joburg traffic is safe.' : 'Awesome! You solved Level ' + lv.id + '!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    });
  }

  // Level 1 guided tutorial: Up-Down light Green, wait 4 seconds, Run.
  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    function rows() { var ws = $('tbWorkspace'); return ws ? ws.querySelectorAll(':scope > .tb-block') : []; }
    function at(i, type) { var b = state.blocks[i]; return !!b && b.type === type; }
    T.mount({
      id: 'trafficboss',
      panel: '#tbPanel',
      panelHide: '.tb-goal',
      nextButton: '#tbNextBtn',
      panelQuiet: '#tbFeedback',
      active: function() { return state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return LEVELS[state.levelIdx].id; },
      goalPreview: {icon: 'light', text: 'Goal: Turn Up-Down green so 4 cars cross'},
      mechanics: MECHANICS,
      program: '#tbWorkspace',
      stage: '.tb-stage-wrap',
      levelNav: '#tbLevels',
      resetButtons: '#tbResetBtn, #tbClearBtn',
      runButton: '#tbRunBtn',
      steps: [
        {say: 'Tap “Up-Down road light” below. It turns that light green.', cue: 'Turn this light green',
         target: '#tbPalette [data-add="set_ns"]',
         done: function() { return at(0, 'set_ns'); }},
        {say: 'Now tap “wait seconds”, so the cars have time to drive.', cue: 'Give the cars time to drive',
         target: '#tbPalette [data-add="wait"]',
         done: function() { return at(1, 'wait'); }},
        {say: 'One car crosses each second. Change the 2 to a 4 for all 4 cars.', cue: '4 cars need 4 seconds',
         badge: 'Type 4', action: 'type', want: '4',
         target: function() { var r = rows()[1]; return r && r.querySelector('input'); },
         done: function() { return at(1, 'wait') && state.blocks[1].n === 4; }}
      ],
      detour: function() {
        var extra = T.firstExtra(state.blocks, ['set_ns', 'wait']);
        if (extra >= 0) {
          return {say: 'Oops! That block is not needed here. Tap × to take it away.',
                  target: function() { var r = rows()[extra]; return r && r.querySelector('.tb-del'); }};
        }
        if (at(0, 'set_ns') && state.blocks[0].val !== 'GO') {
          return {say: 'The light must be Green so cars can go. Pick Green.', badge: 'Pick Green',
                  action: 'choose', want: 'GO',
                  target: function() { var r = rows()[0]; return r && r.querySelector('select'); }};
        }
        return null;
      },
      run: {target: '#tbRunBtn', say: 'Awesome! Now press Run Traffic to watch the cars go!', cue: 'Run it and watch the cars!'},
      next: {target: '#tbNextBtn', place: 'right', say: '🎉 You did it! No bumps. Tap Next Level when you are ready.'}
    });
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
      if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(false, lv.id);
      setFeedback('Add at least one block first, then press Run Traffic.', 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
      return;
    }
    var res = simulate(lv, state.blocks);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(res.pass, lv.id);
    state.sim = res.sim;
    if (res.pass) {
      state.wobble = 0;
      saveProgress(lv.id, res.bonus);
      renderLevels();
      spawnConfetti();
      var bonusTxt = res.bonus ? ' You hit the target: 3 stars!' : '';
      setFeedback('No bumps! ' + res.sim.clearedVehicles + ' cars and ' + res.sim.clearedPeds + ' learners got across safely, using ' + res.used + ' blocks.' + bonusTxt, 'pass');
      if ($('tbNextBtn') && state.levelIdx < LEVELS.length - 1) $('tbNextBtn').hidden = false;
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
      if (window.ThinkaSfx && ThinkaSfx.win) ThinkaSfx.win();
      if (window.ThinkaSynth && ThinkaSynth.playNote) ThinkaSynth.playNote('C5', 0.14);
    } else {
      state.wobble = 1;
      setFeedback('Not yet: ' + res.reason, 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
    }
    afterRun(lv, res);
  }

  function drawVehicle(g, x, y, horizontal, kind, pulse) {
    var w = horizontal ? 62 : 36;
    var h = horizontal ? 38 : 52;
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
          hudTexts.cleared = this.add.text(300, 24, '', style);
          hudTexts.safety = this.add.text(700, 24, '', style);
          hudTexts.power = this.add.text(990, 24, '', style);
          var padStyle = { fontFamily: 'Andika, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#241C35' };
          hudTexts.nsSensor = this.add.text(780, 128, '', padStyle);
          hudTexts.ewSensor = this.add.text(165, 488, '', padStyle);
          hudTexts.pedSensor = this.add.text(780, 578, '', padStyle);
          // Road signs painted on the asphalt: the same words as the blocks.
          var signStyle = { fontFamily: 'Bricolage Grotesque, Andika, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#241C35', align: 'center' };
          hudTexts.nsRoad = this.add.text(683, 640, '↑ UP-DOWN ROAD ↓', signStyle).setOrigin(0.5);
          hudTexts.ewRoad = this.add.text(1080, 360, '← LEFT-RIGHT ROAD →', signStyle).setOrigin(0.5);
          var poleStyle = { fontFamily: 'Andika, sans-serif', fontSize: '17px', fontStyle: 'bold', color: '#241C35', align: 'left' };
          hudTexts.nsPole = this.add.text(860, 250, 'Up-Down\nlight', poleStyle).setOrigin(0, 0.5);
          hudTexts.ewPole = this.add.text(505, 572, 'Left-Right\nlight', Object.assign({}, poleStyle, { align: 'right' })).setOrigin(1, 0.5);
          // The level's goal is the mission line above the blocks (Cycle 6), not a second copy here.
          state.hud = hudTexts;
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
          hudTexts.tick.setText('Time: ' + sim.tick + ' of ' + sim.level.maxTicks + ' seconds');
          hudTexts.cleared.setText('Across: ' + sim.clearedVehicles + '/' + sim.totalVehicles + ' cars · ' + sim.clearedPeds + '/' + sim.totalPeds + ' learners');
          hudTexts.safety.setText(sim.collisions === 0 ? 'No bumps ✓' : 'Bump! Try again');
          hudTexts.safety.setColor(sim.collisions === 0 ? '#1FA463' : '#8B6CF6');
          hudTexts.power.setText(sim.solarBackup ? 'Power: solar ON ☀' : (sim.gridPowerOff ? 'Power: OFF (load-shedding)' : 'Power: ON'));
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
          drawSignal(cx + 148, cy - 140, sim.nsLight, 'Up-Down');
          drawSignal(cx - 148, cy + 140, sim.ewLight, 'Left-Right');

          // Road signs (cream, like painted road signs) and light-pole tags
          var focusNs = sim.level.id === 1;
          var signs = [
            { t: hudTexts.nsRoad, focus: focusNs },
            { t: hudTexts.ewRoad, focus: false }
          ];
          for (var si = 0; si < signs.length; si++) {
            var sb = signs[si].t.getBounds();
            g.fillStyle(0xFBF6EC, 1);
            g.fillRoundedRect(sb.x - 12, sb.y - 6, sb.width + 24, sb.height + 12, 10);
            g.lineStyle(signs[si].focus ? 5 : 3, signs[si].focus ? 0xFF5A1F : 0x241C35, 1);
            g.strokeRoundedRect(sb.x - 12, sb.y - 6, sb.width + 24, sb.height + 12, 10);
          }

          // Car counters (road sensors)
          g.fillStyle(0xFFFFFF, 0.94);
          g.fillRoundedRect(768, 116, 300, 44, 10);
          g.fillRoundedRect(152, 476, 300, 44, 10);
          g.fillRoundedRect(768, 566, 300, 44, 10);
          g.lineStyle(2.5, 0x241C35, 1);
          g.strokeRoundedRect(768, 116, 300, 44, 10);
          g.strokeRoundedRect(152, 476, 300, 44, 10);
          g.strokeRoundedRect(768, 566, 300, 44, 10);

          hudTexts.nsSensor.setText('Up-Down: ' + sim.nsQueue.length + ' cars waiting' + (hasAmb(sim.nsQueue) ? ' 🚑' : ''));
          hudTexts.ewSensor.setText('Left-Right: ' + sim.ewQueue.length + ' cars waiting' + (hasAmb(sim.ewQueue) ? ' 🚑' : ''));
          hudTexts.pedSensor.setText('Crossing: ' + sim.pedQueue.length + ' learners waiting');

          // Render queued N-S vehicles
          for (var ni = 0; ni < Math.min(4, sim.nsQueue.length); ni++) {
            drawVehicle(g, cx - 50, cy - 155 - ni * 56, false, sim.nsQueue[ni].kind, state.pulse);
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
    if ($('tbHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#tbHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#tbHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Traffic Boss', steps: [
          {icon: '👆', text: 'Tap a block to add it to your traffic plan.'},
          {icon: '🔢', text: 'The plan runs in order, top to bottom.'},
          {icon: '▶️', text: 'Press Run Traffic and keep every car safe!'}
        ]}});
    }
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
    getState: function() { return state; },
    // Every word drawn on the canvas, for the jargon check in build/test_phaser.js.
    canvasText: function() {
      var h = state.hud || {};
      return Object.keys(h).map(function(k) { return h[k] && h[k].text ? h[k].text : ''; });
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
      wireUI();
      selectLevel(0);
      mountTutorial();
      mountStage();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
