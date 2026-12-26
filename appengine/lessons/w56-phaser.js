/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 Weeks 5 & 6 — Sequencing, Routes & Algorithms in Phaser 3 (Grades 1–9).
 *
 * Shared Phaser 3 Canvas 2D stage for sequence.js, route.js (Week 5) and
 * algorithm.js, planner.js (Week 6).
 *
 * Signal & Paper palette — jacaranda (#8B6CF6) for mistakes, NEVER red.
 * 100% offline, Canvas 2D renderer, fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var C = {
    paper0: 0xFBF6EC,
    paper1: 0xFFFFFF,
    paper2: 0xF2EADB,
    paper3: 0xE6DBC6,
    ink: 0x241C35,
    ink2: 0x5B5170,
    ember: 0xFF5A1F,
    sun: 0xFFC233,
    tide: 0x14B8A6,
    jac: 0x8B6CF6,
    jacTint: 0xECE6FF,
    fyn: 0x1FA463,
    fynTint: 0xDAF5E6,
    sky: 0x3FA9F5,
    night0: 0x1B1530,
    night1: 0x2A2147
  };

  function tierForGrade(grade) {
    var g = Number(grade) || 2;
    if (g >= 7) return 'senior';
    if (g >= 4) return 'middle';
    return 'junior';
  }

  function missionsFor(week, tier) {
    if (week === 6) {
      if (tier === 'junior') {
        return [
          {
            title: 'Garden Plan 1 · Step by Step',
            prompt: 'Guide Thinka Bot to water the sunflower!',
            cols: 5, rows: 3,
            start: {x: 0, y: 1}, goal: {x: 4, y: 1},
            obstacles: [{x: 2, y: 0}, {x: 2, y: 2}],
            waypoints: [{x: 2, y: 1, label: 'Seed'}],
            solution: ['R', 'R', 'R', 'R'],
            theme: 'garden'
          },
          {
            title: 'Garden Plan 2 · Around the Rock',
            prompt: 'Go around the garden rock to reach the flower!',
            cols: 5, rows: 3,
            start: {x: 0, y: 1}, goal: {x: 3, y: 0},
            obstacles: [{x: 1, y: 0}, {x: 2, y: 1}],
            waypoints: [{x: 1, y: 1, label: 'Water'}],
            solution: ['R', 'D', 'R', 'R', 'U', 'U'],
            theme: 'garden'
          }
        ];
      }
      if (tier === 'middle') {
        return [
          {
            title: 'Solar Garden · Plan the Route',
            prompt: 'Plan each step: collect the seed drop, then reach the solar bed!',
            cols: 6, rows: 4,
            start: {x: 0, y: 2}, goal: {x: 5, y: 1},
            obstacles: [{x: 2, y: 2}, {x: 3, y: 2}, {x: 1, y: 0}],
            waypoints: [{x: 2, y: 1, label: 'Seed'}, {x: 4, y: 1, label: 'Water'}],
            solution: ['U', 'R', 'R', 'R', 'R', 'R'],
            theme: 'garden'
          },
          {
            title: 'Twin Bed · S-Curve Plan',
            prompt: 'Weave through the twin rock beds to reach the greenhouse beacon!',
            cols: 6, rows: 4,
            start: {x: 0, y: 3}, goal: {x: 5, y: 0},
            obstacles: [{x: 1, y: 3}, {x: 1, y: 2}, {x: 3, y: 0}, {x: 3, y: 1}, {x: 3, y: 2}],
            waypoints: [{x: 2, y: 1, label: 'Seed'}, {x: 4, y: 3, label: 'Water'}],
            solution: ['U', 'U', 'R', 'R', 'D', 'D', 'R', 'R', 'U', 'U', 'U', 'R'],
            theme: 'garden'
          }
        ];
      }
      return [
        {
          title: 'Studio Planner · Shortest Plan',
          prompt: 'Build the shortest step-by-step plan that passes both sensors without crashing!',
          cols: 7, rows: 4,
          start: {x: 0, y: 3}, goal: {x: 6, y: 0},
          obstacles: [{x: 1, y: 3}, {x: 2, y: 1}, {x: 4, y: 2}, {x: 4, y: 1}],
          waypoints: [{x: 2, y: 2, label: 'Node A'}, {x: 5, y: 1, label: 'Node B'}],
          solution: ['U', 'R', 'R', 'D', 'R', 'R', 'R', 'U', 'U', 'R', 'U'],
          theme: 'studio'
        },
        {
          title: 'Studio Planner · Seed Bank Relay',
          prompt: 'Route Thinka Bot past the firewall blocks to the lab beacon!',
          cols: 7, rows: 4,
          start: {x: 0, y: 1}, goal: {x: 6, y: 2},
          obstacles: [{x: 2, y: 1}, {x: 2, y: 2}, {x: 4, y: 0}, {x: 4, y: 1}],
          waypoints: [{x: 3, y: 0, label: 'Data'}],
          solution: ['U', 'R', 'R', 'R', 'D', 'D', 'R', 'R', 'R'],
          theme: 'studio'
        }
      ];
    }

    // Week 5 — Sequencing & Routes
    if (tier === 'junior') {
      return [
        {
          title: 'Karoo Trail 1 · First Sequence',
          prompt: 'Tap the arrows in order to walk Thinka Bot to the glowing beacon!',
          cols: 5, rows: 3,
          start: {x: 0, y: 1}, goal: {x: 3, y: 1},
          obstacles: [{x: 1, y: 0}, {x: 2, y: 2}],
          waypoints: [{x: 1, y: 1, label: 'Star'}],
          solution: ['R', 'R', 'R'],
          theme: 'karoo'
        },
        {
          title: 'Karoo Trail 2 · Turn the Corner',
          prompt: 'Walk right, then turn up to reach the windpump beacon!',
          cols: 5, rows: 3,
          start: {x: 0, y: 2}, goal: {x: 3, y: 0},
          obstacles: [{x: 1, y: 1}, {x: 2, y: 1}],
          waypoints: [{x: 3, y: 2, label: 'Drop'}],
          solution: ['R', 'R', 'R', 'U', 'U'],
          theme: 'karoo'
        }
      ];
    }
    if (tier === 'middle') {
      return [
        {
          title: 'Karoo Route · Windpump Delivery',
          prompt: 'Put your steps in order to pick up the water drop and reach the windpump!',
          cols: 6, rows: 4,
          start: {x: 0, y: 2}, goal: {x: 5, y: 1},
          obstacles: [{x: 2, y: 1}, {x: 2, y: 2}, {x: 4, y: 2}],
          waypoints: [{x: 2, y: 3, label: 'Water'}],
          solution: ['D', 'R', 'R', 'R', 'U', 'U', 'R', 'R'],
          theme: 'karoo'
        },
        {
          title: 'Karoo Route · Canyon Switchback',
          prompt: 'Weave through the Karoo canyon switchback — order matters!',
          cols: 6, rows: 4,
          start: {x: 0, y: 0}, goal: {x: 5, y: 3},
          obstacles: [{x: 1, y: 0}, {x: 1, y: 1}, {x: 1, y: 2}, {x: 3, y: 1}, {x: 3, y: 2}, {x: 3, y: 3}],
          waypoints: [{x: 2, y: 3, label: 'Water'}, {x: 4, y: 0, label: 'Drop'}],
          solution: ['D', 'D', 'D', 'R', 'R', 'U', 'U', 'U', 'R', 'R', 'D', 'D', 'D', 'R'],
          theme: 'karoo'
        }
      ];
    }
    return [
      {
        title: 'Studio Route · Signal Relay',
        prompt: 'Put the steps in order so the message passes both relay beacons without hitting a wall!',
        cols: 7, rows: 4,
        start: {x: 0, y: 2}, goal: {x: 6, y: 1},
        obstacles: [{x: 2, y: 2}, {x: 2, y: 1}, {x: 4, y: 1}, {x: 4, y: 2}],
        waypoints: [{x: 2, y: 0, label: 'Relay 1'}, {x: 4, y: 3, label: 'Relay 2'}],
        solution: ['U', 'U', 'R', 'R', 'R', 'D', 'D', 'D', 'R', 'R', 'U', 'U', 'R'],
        theme: 'studio'
      },
      {
        title: 'Studio Route · Backbone Switchback',
        prompt: 'Weave the message through both walls to reach the Studio Tower!',
        cols: 7, rows: 4,
        start: {x: 0, y: 3}, goal: {x: 6, y: 0},
        obstacles: [{x: 1, y: 3}, {x: 1, y: 2}, {x: 1, y: 1}, {x: 3, y: 0}, {x: 3, y: 1}, {x: 3, y: 2}, {x: 5, y: 3}, {x: 5, y: 2}, {x: 5, y: 1}],
        waypoints: [{x: 2, y: 0, label: 'Relay 1'}, {x: 4, y: 3, label: 'Relay 2'}],
        solution: ['U', 'U', 'U', 'R', 'R', 'D', 'D', 'D', 'R', 'R', 'U', 'U', 'U', 'R', 'R'],
        theme: 'studio'
      }
    ];
  }

  var DIR_DELTA = {
    U: {dx: 0, dy: -1, arrow: '⬆', label: 'Up'},
    D: {dx: 0, dy: 1, arrow: '⬇', label: 'Down'},
    L: {dx: -1, dy: 0, arrow: '⬅', label: 'Left'},
    R: {dx: 1, dy: 0, arrow: '➡', label: 'Right'}
  };

  var current = null;

  function canUse() {
    return !!(root.ThinkaPhaser && !root.ThinkaPhaser.disabled());
  }

  function mount(parentEl, opts) {
    if (!canUse() || !parentEl) return null;
    destroy();

    opts = opts || {};
    var grade = Number(opts.grade) || 2;
    var tier = opts.tier || tierForGrade(grade);
    var week = Number(opts.week) || 5;
    var compact = !!opts.compact;
    var W = compact ? 920 : 1180;
    var H = compact ? 240 : 480;

    var missions = missionsFor(week, tier);
    var missionIndex = 0;
    var destroyed = false;
    var handle = null;
    var sceneRef = null;
    var commands = [];
    var running = false;
    var completed = false;
    var bumps = 0;
    var runs = 0;
    var botCell = {x: 0, y: 0};
    var botVisual = {x: 0, y: 0};
    var botFacing = 1;
    var trail = [];
    var collected = {};
    var particles = [];
    var bumpTimer = 0;
    var cheerTimer = 0;
    var stepTimer = null;
    var feedbackMsg = '';
    var compactProgress = 0;
    var compactTotal = Number(opts.compactTotal) || 4;
    var compactPrompt = opts.prompt || (week === 6 ? 'Follow your plan step by step!' : 'Guide Thinka Bot along the path!');
    var uiButtons = {};

    var stage = root.document.createElement('div');
    stage.className = 'tk-phaser-stage w56-phaser-stage' + (compact ? ' is-compact' : '');
    stage.style.width = '100%';
    stage.style.maxWidth = W + 'px';
    stage.style.height = compact ? '210px' : '450px';
    stage.style.maxHeight = compact ? '28vh' : 'calc(100vh - 220px)';
    stage.style.margin = '0 auto';
    stage.style.borderRadius = '16px';
    stage.style.overflow = 'hidden';
    stage.style.border = '3px solid #241C35';
    stage.style.background = '#FBF6EC';
    if (!compact) {
      parentEl.innerHTML = '';
    }
    parentEl.appendChild(stage);

    function playSfx(name) {
      if (root.ThinkaPhaser && root.ThinkaPhaser.sfx) {
        root.ThinkaPhaser.sfx(name);
      }
    }

    function curMission() {
      return missions[Math.min(missionIndex, missions.length - 1)];
    }

    function isObstacle(m, x, y) {
      for (var i = 0; i < m.obstacles.length; i++) {
        if (m.obstacles[i].x === x && m.obstacles[i].y === y) return true;
      }
      return false;
    }

    function gridMetrics(m) {
      var boardX = compact ? 54 : 36;
      var boardY = compact ? 58 : 112;
      var boardW = compact ? (W - 108) : 670;
      var boardH = compact ? (H - 86) : 324;
      var cellW = Math.floor(boardW / m.cols);
      var cellH = Math.floor(boardH / m.rows);
      var cell = Math.min(cellW, cellH);
      var ox = boardX + Math.floor((boardW - cell * m.cols) / 2);
      var oy = boardY + Math.floor((boardH - cell * m.rows) / 2);
      return {ox: ox, oy: oy, cell: cell, w: cell * m.cols, h: cell * m.rows};
    }

    function cellCenter(m, cx, cy) {
      var g = gridMetrics(m);
      return {x: g.ox + cx * g.cell + g.cell * 0.5, y: g.oy + cy * g.cell + g.cell * 0.5};
    }

    function spawnBurst(x, y, colors, count) {
      for (var i = 0; i < (count || 16); i++) {
        var ang = (Math.PI * 2 * i) / (count || 16) + Math.random() * 0.3;
        var spd = 70 + Math.random() * 140;
        particles.push({
          x: x, y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          r: 4 + Math.random() * 5,
          life: 0.75 + Math.random() * 0.35,
          maxLife: 1.0,
          color: colors[i % colors.length]
        });
      }
    }

    function resetBotToStart() {
      var m = curMission();
      botCell = {x: m.start.x, y: m.start.y};
      var p = cellCenter(m, botCell.x, botCell.y);
      botVisual = {x: p.x, y: p.y};
      trail = [{x: botCell.x, y: botCell.y}];
      collected = {};
      running = false;
      if (stepTimer) {
        root.clearTimeout(stepTimer);
        stepTimer = null;
      }
    }

    function addCmd(dir) {
      if (running || completed || compact) return;
      if (!DIR_DELTA[dir]) return;
      if (commands.length >= 16) return;
      commands.push(dir);
      feedbackMsg = '';
      playSfx('click');
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
    }

    function clearCmds() {
      if (running || compact) return;
      commands = [];
      feedbackMsg = '';
      resetBotToStart();
      playSfx('click');
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
    }

    function runProgram() {
      if (running || completed || compact) return;
      if (!commands.length) {
        bumps++;
        bumpTimer = 0.55;
        feedbackMsg = 'Add arrow steps first, then press Run!';
        playSfx('wrong');
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
        return;
      }
      resetBotToStart();
      running = true;
      runs++;
      feedbackMsg = 'Running your sequence...';
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();

      var m = curMission();
      var idx = 0;
      var stepDelay = opts.fast ? 50 : 280;

      function nextStep() {
        if (destroyed) return;
        if (idx >= commands.length) {
          running = false;
          if (botCell.x === m.goal.x && botCell.y === m.goal.y) {
            onMissionWin();
          } else {
            bumps++;
            bumpTimer = 0.65;
            feedbackMsg = 'Almost there! Add a few more steps to reach the beacon.';
            playSfx('wrong');
            if (opts.onAttempt) opts.onAttempt(false);
            if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
          }
          return;
        }
        var d = DIR_DELTA[commands[idx++]];
        var nx = botCell.x + d.dx;
        var ny = botCell.y + d.dy;
        if (d.dx !== 0) botFacing = d.dx > 0 ? 1 : -1;

        if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows || isObstacle(m, nx, ny)) {
          running = false;
          bumps++;
          bumpTimer = 0.7;
          var bp = cellCenter(m, botCell.x, botCell.y);
          spawnBurst(bp.x, bp.y, [C.jac, C.jacTint, C.sun], 12);
          feedbackMsg = 'Gentle bump! A rock or edge is in the way — try another turn.';
          playSfx('wrong');
          if (opts.onAttempt) opts.onAttempt(false);
          if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
          return;
        }

        botCell = {x: nx, y: ny};
        trail.push({x: nx, y: ny});
        playSfx('tick');
        var np = cellCenter(m, nx, ny);
        for (var w = 0; w < m.waypoints.length; w++) {
          var wp = m.waypoints[w];
          if (wp.x === nx && wp.y === ny && !collected[w]) {
            collected[w] = true;
            spawnBurst(np.x, np.y, [C.fyn, C.sun, C.tide], 14);
            playSfx('pop');
          }
        }
        if (nx === m.goal.x && ny === m.goal.y) {
          running = false;
          onMissionWin();
          return;
        }
        stepTimer = root.setTimeout(nextStep, stepDelay);
      }

      stepTimer = root.setTimeout(nextStep, opts.fast ? 25 : 160);
    }

    function onMissionWin() {
      var m = curMission();
      var gp = cellCenter(m, m.goal.x, m.goal.y);
      cheerTimer = 1.0;
      spawnBurst(gp.x, gp.y, [C.fyn, C.sun, C.ember, C.tide], 24);
      playSfx('win');
      if (opts.onAttempt) opts.onAttempt(true);
      feedbackMsg = 'Brilliant! Thinka Bot reached the goal beacon!';
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();

      if (missionIndex + 1 < missions.length) {
        stepTimer = root.setTimeout(function() {
          if (destroyed) return;
          missionIndex++;
          commands = [];
          feedbackMsg = '';
          resetBotToStart();
          if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
        }, opts.fast ? 90 : 1000);
      } else {
        completed = true;
        var stars = bumps === 0 ? 3 : (bumps <= 2 ? 2 : 1);
        if (opts.onComplete) {
          stepTimer = root.setTimeout(function() {
            if (!destroyed) opts.onComplete({stars: stars, bumps: bumps, runs: runs});
          }, opts.fast ? 80 : 900);
        }
      }
    }

    function createScene() {
      return {
        key: 'ThinkaW56Phaser',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          sceneRef = this;
          this._t = 0;
          this._bg = this.add.graphics().setDepth(0);
          this._gridGfx = this.add.graphics().setDepth(3);
          this._trailGfx = this.add.graphics().setDepth(5);
          this._botGfx = this.add.graphics().setDepth(8);
          this._fxGfx = this.add.graphics().setDepth(14);
          this._uiGfx = this.add.graphics().setDepth(10);

          if (this.textures.exists('thinka-bot')) {
            this._botSprite = this.add.image(0, 0, 'thinka-bot').setDepth(9);
          } else {
            this._botSprite = null;
          }

          resetBotToStart();

          // Header HUD
          var badge = week === 6 ?
              (tier === 'junior' ? 'Week 6 · Algorithms & Plans' :
               tier === 'middle' ? 'Week 6 · Arcade Planner' : 'Week 6 · Studio Planner') :
              (tier === 'junior' ? 'Week 5 · Sequencing Trail' :
               tier === 'middle' ? 'Week 5 · Arcade Route' : 'Week 5 · Studio Route');

          this._hudTitle = this.add.text(22, 22, badge, {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: compact ? '15px' : '18px',
            fontStyle: 'bold',
            color: '#FBF6EC'
          }).setOrigin(0, 0.5).setDepth(20);

          this._hudRight = this.add.text(W - 22, 22, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: compact ? '14px' : '16px',
            fontStyle: 'bold',
            color: '#FFC233'
          }).setOrigin(1, 0.5).setDepth(20);

          if (!compact) {
            this._promptText = this.add.text(36, 74, '', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '17px',
              fontStyle: 'bold',
              color: '#241C35',
              backgroundColor: '#FFFFFF',
              padding: {x: 12, y: 6},
              wordWrap: {width: 650}
            }).setOrigin(0, 0.5).setDepth(20);

            this._feedbackText = this.add.text(36, H - 22, '', {
              fontFamily: root.ThinkaPhaser.FONTS.text,
              fontSize: '16px',
              fontStyle: 'bold',
              color: '#8B6CF6'
            }).setOrigin(0, 0.5).setDepth(20);

            // Command panel on the right (x: 730..1150)
            this._panelTitle = this.add.text(746, 74, 'Your Program', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '19px',
              fontStyle: 'bold',
              color: '#241C35'
            }).setOrigin(0, 0.5).setDepth(20);

            this._queueText = this.add.text(746, 128, 'Tap arrows below to add steps', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '18px',
              fontStyle: 'bold',
              color: '#5B5170',
              wordWrap: {width: 390}
            }).setOrigin(0, 0).setDepth(20);

            this._buildControls();
          }

          this._syncHud();
        },
        update: function(time, delta) {
          var dt = Math.min(0.05, (delta || 16) / 1000);
          this._t += dt;
          if (bumpTimer > 0) bumpTimer = Math.max(0, bumpTimer - dt);
          if (cheerTimer > 0) cheerTimer = Math.max(0, cheerTimer - dt);

          var m = curMission();
          var target = cellCenter(m, botCell.x, botCell.y);
          botVisual.x += (target.x - botVisual.x) * Math.min(1, dt * 14);
          botVisual.y += (target.y - botVisual.y) * Math.min(1, dt * 14);

          this._drawBackdrop(m);
          this._drawGrid(m);
          this._drawTrailAndWaypoints(m);
          this._drawBot(m);
          this._drawPanel();
          this._drawParticles(dt);
        },
        extend: {
        _buildControls: function() {
          var self = this;
          var defs = [
            {id: 'U', label: '⬆ Up', x: 890, y: 244, w: 96, h: 48, fill: C.ember, text: '#FFFFFF'},
            {id: 'L', label: '⬅ Left', x: 786, y: 300, w: 96, h: 48, fill: C.ember, text: '#FFFFFF'},
            {id: 'D', label: '⬇ Down', x: 890, y: 300, w: 96, h: 48, fill: C.ember, text: '#FFFFFF'},
            {id: 'R', label: '➡ Right', x: 994, y: 300, w: 96, h: 48, fill: C.ember, text: '#FFFFFF'},
            {id: 'RUN', label: '▶ Run', x: 822, y: 382, w: 164, h: 52, fill: C.fyn, text: '#FFFFFF'},
            {id: 'CLR', label: '↺ Clear', x: 996, y: 382, w: 132, h: 52, fill: C.paper1, text: '#241C35'}
          ];
          this._btnDefs = defs;
          defs.forEach(function(b) {
            uiButtons[b.id] = {x: b.x, y: b.y, w: b.w, h: b.h};
            var zone = self.add.zone(b.x, b.y, b.w, b.h).setDepth(25).setInteractive({useHandCursor: true});
            self.add.text(b.x, b.y, b.label, {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '18px',
              fontStyle: 'bold',
              color: b.text
            }).setOrigin(0.5).setDepth(22);
            zone.on('pointerdown', function() {
              if (b.id === 'RUN') runProgram();
              else if (b.id === 'CLR') clearCmds();
              else addCmd(b.id);
            });
          });
        },
        _syncHud: function() {
          var m = curMission();
          if (this._hudRight) {
            this._hudRight.setText(compact ?
                ('Steps: ' + compactProgress + '/' + compactTotal) :
                ('Mission ' + (missionIndex + 1) + '/' + missions.length + '  ·  Steps: ' + commands.length));
          }
          if (this._promptText) {
            this._promptText.setText(m.prompt);
          }
          if (this._feedbackText) {
            this._feedbackText.setText(feedbackMsg || '');
            this._feedbackText.setColor(completed || cheerTimer > 0 ? '#1FA463' : '#8B6CF6');
          }
          if (this._queueText) {
            if (!commands.length) {
              this._queueText.setText('Tap arrows below to add steps');
              this._queueText.setColor('#5B5170');
            } else {
              this._queueText.setText(commands.map(function(c) { return DIR_DELTA[c].arrow; }).join('  '));
              this._queueText.setColor('#241C35');
            }
          }
        },
        _drawBackdrop: function(m) {
          var g = this._bg;
          g.clear();
          var topFill = m.theme === 'studio' ? C.night0 : C.paper0;
          g.fillStyle(topFill, 1);
          g.fillRect(0, 0, W, H);
          if (m.theme !== 'studio') {
            g.fillStyle(C.paper2, 0.7);
            g.fillRoundedRect(14, 48, W - 28, H - 62, 16);
          } else {
            g.fillStyle(C.night1, 0.85);
            g.fillRoundedRect(14, 48, W - 28, H - 62, 16);
          }
          // Header strip
          g.fillStyle(C.ink, 1);
          g.fillRect(0, 0, W, 44);
          g.fillStyle(week === 6 ? C.fyn : C.ember, 1);
          g.fillRect(0, 41, W, 3);
        },
        _drawGrid: function(m) {
          var g = this._gridGfx;
          g.clear();
          var gm = gridMetrics(m);
          // Board frame
          g.fillStyle(C.ink, 0.12);
          g.fillRoundedRect(gm.ox - 6, gm.oy - 2, gm.w + 16, gm.h + 16, 16);
          g.fillStyle(C.paper1, 1);
          g.fillRoundedRect(gm.ox - 8, gm.oy - 8, gm.w + 16, gm.h + 16, 16);
          g.lineStyle(3, C.ink, 1);
          g.strokeRoundedRect(gm.ox - 8, gm.oy - 8, gm.w + 16, gm.h + 16, 16);

          for (var r = 0; r < m.rows; r++) {
            for (var c = 0; c < m.cols; c++) {
              var x = gm.ox + c * gm.cell + 3;
              var y = gm.oy + r * gm.cell + 3;
              var s = gm.cell - 6;
              var alt = (r + c) % 2 === 0;
              var tileColor = m.theme === 'garden' ? (alt ? 0xE7F6EC : 0xD7EFE0) :
                  (m.theme === 'studio' ? (alt ? 0xE8F3FC : 0xDDF0FE) :
                  (alt ? C.paper0 : C.paper2));
              g.fillStyle(tileColor, 1);
              g.fillRoundedRect(x, y, s, s, 10);
              g.lineStyle(1.5, C.ink, 0.18);
              g.strokeRoundedRect(x, y, s, s, 10);

              if (isObstacle(m, c, r)) {
                g.fillStyle(C.ink2, 1);
                g.fillRoundedRect(x + 6, y + 8, s - 12, s - 14, 10);
                g.fillStyle(C.ink, 0.25);
                g.fillRoundedRect(x + 12, y + 14, s - 24, (s - 20) * 0.45, 6);
              }
            }
          }

          // Start badge
          var sp = cellCenter(m, m.start.x, m.start.y);
          g.fillStyle(C.tide, 0.22);
          g.fillCircle(sp.x, sp.y, gm.cell * 0.34);

          // Pulsing Goal Beacon with sparkles
          var gp = cellCenter(m, m.goal.x, m.goal.y);
          var pulse = 1 + Math.sin(this._t * 5) * 0.12;
          g.fillStyle(C.sun, 0.32);
          g.fillCircle(gp.x, gp.y, gm.cell * 0.42 * pulse);
          g.fillStyle(C.fyn, 1);
          g.fillCircle(gp.x, gp.y, gm.cell * 0.26);
          g.lineStyle(3, C.ink, 1);
          g.strokeCircle(gp.x, gp.y, gm.cell * 0.26);
          g.fillStyle(C.sun, 1);
          g.fillCircle(gp.x, gp.y, gm.cell * 0.11);
          // Rotating sparkles around goal
          for (var k = 0; k < 4; k++) {
            var a = this._t * 2.2 + k * Math.PI * 0.5;
            var sx = gp.x + Math.cos(a) * gm.cell * 0.36;
            var sy = gp.y + Math.sin(a) * gm.cell * 0.36;
            g.fillStyle(C.sun, 0.9);
            g.fillCircle(sx, sy, 3.5);
          }
        },
        _drawTrailAndWaypoints: function(m) {
          var g = this._trailGfx;
          g.clear();
          var gm = gridMetrics(m);
          // Glowing breadcrumbs
          if (trail.length > 1) {
            g.lineStyle(5, C.tide, 0.55);
            g.beginPath();
            for (var i = 0; i < trail.length; i++) {
              var pt = cellCenter(m, trail[i].x, trail[i].y);
              if (i === 0) g.moveTo(pt.x, pt.y);
              else g.lineTo(pt.x, pt.y);
            }
            g.strokePath();
          }
          for (var j = 0; j < trail.length; j++) {
            var tp = cellCenter(m, trail[j].x, trail[j].y);
            g.fillStyle(C.sun, 0.85);
            g.fillCircle(tp.x, tp.y, 6);
            g.lineStyle(2, C.ink, 0.8);
            g.strokeCircle(tp.x, tp.y, 6);
          }
          // Waypoints
          for (var w = 0; w < m.waypoints.length; w++) {
            if (collected[w]) continue;
            var wp = m.waypoints[w];
            var p = cellCenter(m, wp.x, wp.y);
            var bob = Math.sin(this._t * 4 + w) * 4;
            g.fillStyle(week === 6 ? C.fyn : C.sky, 1);
            g.fillCircle(p.x, p.y + bob, gm.cell * 0.18);
            g.lineStyle(2.5, C.ink, 1);
            g.strokeCircle(p.x, p.y + bob, gm.cell * 0.18);
            g.fillStyle(C.paper1, 0.9);
            g.fillCircle(p.x - 3, p.y + bob - 3, 3);
          }
        },
        _drawBot: function(m) {
          var g = this._botGfx;
          g.clear();
          var gm = gridMetrics(m);
          var wobbleX = bumpTimer > 0 ? Math.sin(this._t * 48) * 7 : 0;
          var hopY = cheerTimer > 0 ? -Math.abs(Math.sin(this._t * 14)) * 12 : Math.sin(this._t * 4) * 2.5;
          var bx = botVisual.x + wobbleX;
          var by = botVisual.y + hopY;

          // Jacaranda gentle bump halo on mistake (NEVER red)
          if (bumpTimer > 0) {
            g.fillStyle(C.jac, 0.32);
            g.fillCircle(bx, by, gm.cell * 0.44);
          }
          // Ground shadow
          g.fillStyle(C.ink, 0.18);
          g.fillEllipse(botVisual.x, botVisual.y + gm.cell * 0.28, gm.cell * 0.44, 10);

          if (this._botSprite) {
            var targetSize = Math.min(58, gm.cell * 0.72);
            this._botSprite.setPosition(bx, by - 2);
            this._botSprite.setDisplaySize(targetSize, targetSize);
            this._botSprite.setFlipX(botFacing < 0);
            this._botSprite.setTint(bumpTimer > 0 ? C.jac : 0xFFFFFF);
          } else {
            g.fillStyle(bumpTimer > 0 ? C.jac : C.ember, 1);
            g.fillRoundedRect(bx - 18, by - 20, 36, 36, 10);
            g.lineStyle(3, C.ink, 1);
            g.strokeRoundedRect(bx - 18, by - 20, 36, 36, 10);
            g.fillStyle(C.paper1, 1);
            g.fillCircle(bx - 6, by - 6, 4);
            g.fillCircle(bx + 6, by - 6, 4);
          }
        },
        _drawPanel: function() {
          if (compact || !this._btnDefs) return;
          var g = this._uiGfx;
          g.clear();
          // Right card
          g.fillStyle(C.paper1, 1);
          g.fillRoundedRect(728, 56, 428, 392, 16);
          g.lineStyle(3, C.ink, 1);
          g.strokeRoundedRect(728, 56, 428, 392, 16);
          // Queue well
          g.fillStyle(C.paper0, 1);
          g.fillRoundedRect(740, 108, 404, 98, 12);
          g.lineStyle(2, C.ink, 0.25);
          g.strokeRoundedRect(740, 108, 404, 98, 12);

          // Buttons
          this._btnDefs.forEach(function(b) {
            g.fillStyle(C.ink, 1);
            g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2 + 4, b.w, b.h, 12);
            g.fillStyle(b.fill, 1);
            g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 12);
            g.lineStyle(2.5, C.ink, 1);
            g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 12);
          });
        },
        _drawParticles: function(dt) {
          var g = this._fxGfx;
          g.clear();
          for (var i = particles.length - 1; i >= 0; i--) {
            var p = particles[i];
            p.life -= dt;
            if (p.life <= 0) {
              particles.splice(i, 1);
              continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 180 * dt;
            g.fillStyle(p.color, Math.max(0, p.life / p.maxLife));
            g.fillCircle(p.x, p.y, p.r);
          }
        }
        }
      };
    }

    root.ThinkaPhaser.load(function(Phaser) {
      if (destroyed) return;
      handle = root.ThinkaPhaser.mount(stage, {
        width: W,
        height: H,
        backgroundColor: '#FBF6EC',
        scene: createScene(Phaser)
      });
    }, function() {
      if (!destroyed && opts.onFallback) opts.onFallback();
    });

    current = {
      addCmd: addCmd,
      clearCmds: clearCmds,
      runProgram: runProgram,
      setProgress: function(stepCount) {
        compactProgress = Math.max(0, Math.min(compactTotal, Number(stepCount) || 0));
        var m = curMission();
        var col = Math.min(m.cols - 1, Math.round((compactProgress / Math.max(1, compactTotal)) * (m.cols - 1)));
        botCell = {x: col, y: m.start.y};
        trail = [];
        for (var c = 0; c <= col; c++) trail.push({x: c, y: m.start.y});
        var p = cellCenter(m, botCell.x, botCell.y);
        spawnBurst(p.x, p.y, [C.fyn, C.sun, C.tide], 12);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      bump: function(msg) {
        bumps++;
        bumpTimer = 0.65;
        feedbackMsg = msg || 'Try again!';
        var m = curMission();
        var p = cellCenter(m, botCell.x, botCell.y);
        spawnBurst(p.x, p.y, [C.jac, C.jacTint], 10);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      celebrate: function(msg) {
        cheerTimer = 1.0;
        feedbackMsg = msg || 'Well done!';
        var m = curMission();
        var gp = cellCenter(m, m.goal.x, m.goal.y);
        spawnBurst(gp.x, gp.y, [C.fyn, C.sun, C.ember, C.tide], 22);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      debug: function() {
        var m = curMission();
        return {
          ready: !!sceneRef,
          renderer: 'canvas',
          tier: tier,
          week: week,
          compact: compact,
          prompt: compact ? compactPrompt : m.prompt,
          missionIndex: missionIndex,
          bot: {x: botCell.x, y: botCell.y},
          goal: {x: m.goal.x, y: m.goal.y},
          solution: m.solution.slice(),
          commands: commands.slice(),
          bumps: bumps,
          completed: completed,
          buttons: uiButtons
        };
      },
      destroy: function() {
        destroyed = true;
        if (stepTimer) {
          root.clearTimeout(stepTimer);
          stepTimer = null;
        }
        if (handle && handle.destroy) handle.destroy();
        handle = null;
        sceneRef = null;
        if (stage.parentNode) stage.parentNode.removeChild(stage);
      }
    };
    return current;
  }

  function destroy() {
    if (current) {
      var c = current;
      current = null;
      c.destroy();
    }
  }

  root.ThinkaW56Phaser = {
    canUse: canUse,
    missionsFor: missionsFor,
    mount: mount,
    destroy: destroy,
    get current() { return current; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
