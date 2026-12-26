/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Grand Prix — Phaser 3 animated racing circuit for Market Dash
 * (race.html and inline Teacher Dashboard race in live.html).
 *
 * Features:
 *   - 3 selectable themes: Safari Loop, City Skyline, Space Circuit
 *   - Zooming Thinka Bots along a smooth closed stadium circuit
 *   - Turbo boost flames & particle trails on 3-in-a-row streaks
 *   - Optional Team Mode (Ember vs Teal vs Gold totals alongside positions)
 *   - Joyful animated Podium Celebration with confetti & crown
 *
 * 100% offline, Canvas 2D renderer, Signal & Paper palette, zero scrolling
 * at 1366x768. Falls back cleanly to DOM lanes if ?phaser=0 or no canvas.
 */
(function(root) {
  'use strict';

  var W = 1280;
  var H = 440;

  var TEAMS = [
    {id: 'ember', name: 'Ember', hex: '#FF5A1F', num: 0xFF5A1F, tint: '#FFE3D6'},
    {id: 'teal', name: 'Teal', hex: '#14B8A6', num: 0x14B8A6, tint: '#D8F6F2'},
    {id: 'gold', name: 'Gold', hex: '#FFC233', num: 0xFFC233, tint: '#FFF3CC'}
  ];

  var THEMES = {
    safari: {
      id: 'safari',
      label: 'Safari Loop',
      skyTop: 0xFFF3CC,
      skyBottom: 0xFBF6EC,
      ground: 0xEEDB9F,
      hillFar: 0xDFC178,
      hillNear: 0xC9A255,
      trackOuter: 0x8F6836,
      trackSurface: 0xB88A4B,
      trackInner: 0xD9C27E,
      kerbA: 0xFF5A1F,
      kerbB: 0xFFFFFF,
      hudBg: 0x241C35,
      hudText: '#FBF6EC',
      accent: 0xFF5A1F
    },
    city: {
      id: 'city',
      label: 'City Skyline',
      skyTop: 0x2A2147,
      skyBottom: 0x6E4FE0,
      ground: 0x241C35,
      hillFar: 0x3A2F5E,
      hillNear: 0x1B1530,
      trackOuter: 0x14B8A6,
      trackSurface: 0x353147,
      trackInner: 0x241C35,
      kerbA: 0x14B8A6,
      kerbB: 0xFFC233,
      hudBg: 0x1B1530,
      hudText: '#FBF6EC',
      accent: 0x14B8A6
    },
    space: {
      id: 'space',
      label: 'Space Circuit',
      skyTop: 0x120E24,
      skyBottom: 0x241C35,
      ground: 0x1B1530,
      hillFar: 0x2A2147,
      hillNear: 0x3A2F5E,
      trackOuter: 0x8B6CF6,
      trackSurface: 0x2B244B,
      trackInner: 0x18122B,
      kerbA: 0x8B6CF6,
      kerbB: 0xFFE066,
      hudBg: 0x120E24,
      hudText: '#FBF6EC',
      accent: 0xFFC233
    }
  };

  function parseHex(color, fallback) {
    if (typeof color === 'number') return color;
    var s = String(color || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) {
      return parseInt(s.slice(1), 16);
    }
    return fallback || 0xFF5A1F;
  }

  function teamForIndex(index) {
    return TEAMS[index % TEAMS.length];
  }

  /**
   * Closed rounded-stadium circuit parameterized by progress t in [0, 1).
   * Returns {x, y, angle}.
   */
  function trackPoint(t, laneOffset) {
    var cx = W * 0.5;
    var cy = H * 0.57;
    var straight = 420;
    var radius = 112 + (laneOffset || 0);
    var halfS = straight * 0.5;
    var arcLen = Math.PI * radius;
    var perim = 2 * straight + 2 * arcLen;
    var d = (((t % 1) + 1) % 1) * perim;

    var x, y, angle;
    if (d < straight) {
      // Bottom straight (left -> right)
      x = cx - halfS + d;
      y = cy + radius;
      angle = 0;
    } else if (d < straight + arcLen) {
      // Right semicircle (bottom -> top)
      var a1 = Math.PI * 0.5 - ((d - straight) / arcLen) * Math.PI;
      x = cx + halfS + Math.cos(a1) * radius;
      y = cy + Math.sin(a1) * radius;
      angle = a1 - Math.PI * 0.5;
    } else if (d < 2 * straight + arcLen) {
      // Top straight (right -> left)
      var u = d - (straight + arcLen);
      x = cx + halfS - u;
      y = cy - radius;
      angle = Math.PI;
    } else {
      // Left semicircle (top -> bottom)
      var a2 = -Math.PI * 0.5 - ((d - (2 * straight + arcLen)) / arcLen) * Math.PI;
      x = cx - halfS + Math.cos(a2) * radius;
      y = cy + Math.sin(a2) * radius;
      angle = a2 - Math.PI * 0.5;
    }
    return {x: x, y: y, angle: angle};
  }

  function computeTeamTotals(players) {
    var totals = TEAMS.map(function(t) {
      return {id: t.id, name: t.name, hex: t.hex, num: t.num, score: 0, count: 0};
    });
    (players || []).forEach(function(p, idx) {
      var ti = (typeof p.teamIndex === 'number' ? p.teamIndex : idx) % TEAMS.length;
      totals[ti].score += Number(p.pos) || 0;
      totals[ti].count += 1;
    });
    totals.sort(function(a, b) { return b.score - a.score; });
    return totals;
  }

  var current = null;

  function canUse() {
    return !!(root.ThinkaPhaser && !root.ThinkaPhaser.disabled());
  }

  function mount(parentEl, initialOpts) {
    if (!canUse() || !parentEl) return null;
    destroy();

    var opts = initialOpts || {};
    var themeId = THEMES[opts.theme] ? opts.theme : 'safari';
    var teamMode = !!opts.teamMode;
    var raceState = opts.state || {phase: 'race', players: [], countdown: 3, msLeft: 30000};
    var destroyed = false;
    var handle = null;
    var sceneRef = null;

    var stage = root.document.createElement('div');
    stage.className = 'gp-phaser-stage';
    parentEl.innerHTML = '';
    parentEl.appendChild(stage);

    function createScene(Phaser) {
      var sc = {
        key: 'ThinkaGrandPrix',
        create: function() {
          sceneRef = this;
          this._themeId = '';
          this._phase = '';
          this._bgGfx = this.add.graphics().setDepth(0);
          this._trackGfx = this.add.graphics().setDepth(2);
          this._fxGfx = this.add.graphics().setDepth(6);
          this._podiumGfx = this.add.graphics().setDepth(12);
          this._hudGroup = this.add.container(0, 0).setDepth(20);
          this._podiumGroup = this.add.container(0, 0).setDepth(15);
          this._bots = {};
          this._particles = [];
          this._confetti = [];
          this._stars = [];
          for (var s = 0; s < 48; s++) {
            this._stars.push({
              x: (s * 97) % W,
              y: 14 + ((s * 53) % 135),
              r: 1 + (s % 3) * 0.7,
              phase: s * 0.5
            });
          }
          this._t = 0;
          this._redrawBackdrop(themeId);
          this._syncState(raceState);
        },

        extend: {
        _redrawBackdrop: function(tid) {
          var th = THEMES[tid] || THEMES.safari;
          this._themeId = th.id;
          var bg = this._bgGfx;
          bg.clear();

          // Sky band
          bg.fillStyle(th.skyTop, 1);
          bg.fillRect(0, 0, W, 150);
          bg.fillStyle(th.skyBottom, 1);
          bg.fillRect(0, 110, W, 80);

          // Ground
          bg.fillStyle(th.ground, 1);
          bg.fillRect(0, 155, W, H - 155);

          if (th.id === 'safari') {
            // Warm sun
            bg.fillStyle(0xFFC233, 0.9);
            bg.fillCircle(1140, 72, 34);
            bg.fillStyle(0xFFE066, 0.35);
            bg.fillCircle(1140, 72, 50);
            // Distant koppies
            bg.fillStyle(th.hillFar, 1);
            bg.fillRoundedRect(60, 112, 260, 60, 18);
            bg.fillRoundedRect(460, 102, 320, 68, 22);
            bg.fillRoundedRect(920, 118, 250, 52, 16);
            // Stylized acacia trees
            var trees = [110, 360, 880, 1170];
            trees.forEach(function(tx) {
              bg.fillStyle(0x6E4B2A, 1);
              bg.fillRect(tx - 4, 122, 8, 36);
              bg.fillStyle(0x1FA463, 0.9);
              bg.fillEllipse(tx, 118, 66, 20);
            });
          } else if (th.id === 'city') {
            // Table Mountain silhouette + Joburg skyline
            bg.fillStyle(th.hillFar, 0.95);
            bg.fillPoints([
              {x: 60, y: 158}, {x: 130, y: 92}, {x: 340, y: 92}, {x: 410, y: 158}
            ], true);
            var towers = [
              [480, 72, 44, 86], [536, 56, 38, 102], [588, 84, 52, 74],
              [660, 48, 48, 110], [724, 78, 42, 80], [820, 64, 46, 94],
              [880, 88, 56, 70], [960, 60, 40, 98], [1020, 80, 48, 78]
            ];
            towers.forEach(function(b) {
              bg.fillStyle(th.hillNear, 1);
              bg.fillRect(b[0], b[1], b[2], b[3]);
              bg.fillStyle(0xFFC233, 0.8);
              for (var wy = b[1] + 10; wy < 146; wy += 16) {
                for (var wx = b[0] + 8; wx < b[0] + b[2] - 10; wx += 12) {
                  bg.fillRect(wx, wy, 5, 7);
                }
              }
            });
          } else {
            // Space ringed planet + moon
            bg.fillStyle(0x8B6CF6, 0.85);
            bg.fillCircle(1060, 76, 30);
            bg.lineStyle(5, 0xFFC233, 0.85);
            bg.strokeEllipse(1060, 78, 96, 22);
            bg.fillStyle(0x14B8A6, 0.65);
            bg.fillCircle(190, 68, 16);
          }

          // Circuit track
          var tr = this._trackGfx;
          tr.clear();
          var cx = W * 0.5;
          var cy = H * 0.57;

          // Outer shadow
          tr.fillStyle(0x000000, 0.14);
          tr.fillRoundedRect(cx - 386, cy - 154, 772, 316, 154);

          // Outer kerb border
          tr.fillStyle(th.trackOuter, 1);
          tr.fillRoundedRect(cx - 380, cy - 150, 760, 300, 150);

          // Road surface
          tr.fillStyle(th.trackSurface, 1);
          tr.fillRoundedRect(cx - 368, cy - 138, 736, 276, 138);

          // Dashed centre line around loop
          tr.lineStyle(3, th.kerbB, 0.5);
          for (var i = 0; i < 40; i++) {
            var p1 = trackPoint(i / 40, 0);
            var p2 = trackPoint((i + 0.45) / 40, 0);
            tr.beginPath();
            tr.moveTo(p1.x, p1.y);
            tr.lineTo(p2.x, p2.y);
            tr.strokePath();
          }

          // Inner infield
          tr.fillStyle(th.trackInner, 1);
          tr.fillRoundedRect(cx - 284, cy - 68, 568, 136, 68);
          tr.lineStyle(4, th.kerbA, 0.85);
          tr.strokeRoundedRect(cx - 284, cy - 68, 568, 136, 68);

          // Start / finish checkered strip on bottom straight
          var sx = cx - 190;
          var sy = cy + 70;
          for (var r = 0; r < 8; r++) {
            for (var c = 0; c < 2; c++) {
              tr.fillStyle((r + c) % 2 === 0 ? 0xFFFFFF : 0x241C35, 1);
              tr.fillRect(sx + c * 9, sy + r * 8.5, 9, 8.5);
            }
          }

          // Infield centre emblem
          if (this._emblemText) this._emblemText.destroy();
          this._emblemText = this.add.text(cx, cy - 12, 'THINKA GRAND PRIX', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '26px',
            fontStyle: 'bold',
            color: th.id === 'safari' ? '#241C35' : '#FBF6EC'
          }).setOrigin(0.5).setDepth(4);
          if (this._subEmblem) this._subEmblem.destroy();
          this._subEmblem = this.add.text(cx, cy + 20, th.label.toUpperCase(), {
            fontFamily: root.ThinkaPhaser.FONTS.text,
            fontSize: '15px',
            fontStyle: 'bold',
            color: th.id === 'safari' ? '#FF5A1F' : '#FFC233'
          }).setOrigin(0.5).setDepth(4);
        },

        _ensureBot: function(player, idx) {
          var key = String(player.id || idx);
          if (this._bots[key]) return this._bots[key];

          var container = this.add.container(0, 0).setDepth(8 + (idx % 6));
          var flame = this.add.graphics();
          var shield = this.add.graphics();
          var body = this.add.graphics();

          var tagBg = this.add.graphics();
          var label = this.add.text(0, -34, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#241C35'
          }).setOrigin(0.5);

          var turboBadge = this.add.text(0, -52, 'TURBO!', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#FF5A1F',
            backgroundColor: '#FFF3CC',
            padding: {x: 5, y: 2}
          }).setOrigin(0.5).setVisible(false);

          container.add([flame, shield, body, tagBg, label, turboBadge]);

          var rec = {
            key: key,
            container: container,
            flame: flame,
            shield: shield,
            body: body,
            tagBg: tagBg,
            label: label,
            turboBadge: turboBadge,
            visualT: 0.02 + idx * 0.01,
            targetT: 0.02 + idx * 0.01,
            lane: ((idx % 4) - 1.5) * 14,
            player: player,
            idx: idx
          };
          this._bots[key] = rec;
          return rec;
        },

        _drawBotGraphic: function(rec, colorHex, isTurbo, hasShield, facingLeft) {
          var col = parseHex(colorHex, 0xFF5A1F);
          var g = rec.body;
          g.clear();
          var dir = facingLeft ? -1 : 1;

          // Wheels
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(-18, 6, 12, 7, 3);
          g.fillRoundedRect(6, 6, 12, 7, 3);

          // Kart chassis
          g.fillStyle(col, 1);
          g.fillRoundedRect(-22, -6, 44, 15, 7);
          g.lineStyle(2, 0x241C35, 1);
          g.strokeRoundedRect(-22, -6, 44, 15, 7);

          // Racing stripe
          g.fillStyle(0xFFFFFF, 0.85);
          g.fillRect(-10, -3, 20, 4);

          // Thinka Bot head in cockpit
          g.fillStyle(0xFBF6EC, 1);
          g.fillRoundedRect(-10, -21, 20, 16, 6);
          g.lineStyle(2, 0x241C35, 1);
          g.strokeRoundedRect(-10, -21, 20, 16, 6);

          // Visor & eyes
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(-7, -18, 14, 8, 3);
          g.fillStyle(isTurbo ? 0xFFC233 : 0x14B8A6, 1);
          g.fillCircle(dir > 0 ? -1 : -4, -14, 2.2);
          g.fillCircle(dir > 0 ? 4 : 1, -14, 2.2);

          // Antenna
          g.lineStyle(2, 0x241C35, 1);
          g.beginPath();
          g.moveTo(0, -21);
          g.lineTo(0, -27);
          g.strokePath();
          g.fillStyle(isTurbo ? 0xFF5A1F : 0xFFC233, 1);
          g.fillCircle(0, -28, 3);

          // Shield bubble
          rec.shield.clear();
          if (hasShield) {
            rec.shield.lineStyle(3, 0x14B8A6, 0.9);
            rec.shield.fillStyle(0x14B8A6, 0.16);
            rec.shield.fillCircle(0, -6, 30);
            rec.shield.strokeCircle(0, -6, 30);
          }

          // Turbo exhaust flame
          rec.flame.clear();
          if (isTurbo) {
            var tailX = -dir * 23;
            var flick = 10 + Math.sin(this._t * 28 + rec.idx) * 6;
            rec.flame.fillStyle(0xFF5A1F, 0.95);
            rec.flame.fillTriangle(
              tailX, -4,
              tailX, 8,
              tailX - dir * (18 + flick), 2
            );
            rec.flame.fillStyle(0xFFC233, 1);
            rec.flame.fillTriangle(
              tailX, -1,
              tailX, 5,
              tailX - dir * (10 + flick * 0.6), 2
            );
          }
        },

        _syncHud: function(st) {
          this._hudGroup.removeAll(true);
          var players = st.players || [];
          var th = THEMES[this._themeId] || THEMES.safari;

          // Top-left: Leaderboard pills (top 4 racers)
          var card = this.add.graphics();
          card.fillStyle(th.hudBg, 0.88);
          card.fillRoundedRect(16, 12, 340, 44, 12);
          this._hudGroup.add(card);

          var topNames = players.slice(0, 3).map(function(p, i) {
            return '#' + (i + 1) + ' ' + p.name + ' (' + (p.pos || 0) + ')';
          }).join('  ·  ');
          var leadTxt = this.add.text(28, 34, topNames || 'Waiting for racers...', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '13px',
            fontStyle: 'bold',
            color: th.hudText
          }).setOrigin(0, 0.5);
          this._hudGroup.add(leadTxt);

          // Top-right: Team Mode scoreboard when active
          if (teamMode) {
            var totals = computeTeamTotals(players);
            var tBox = this.add.graphics();
            tBox.fillStyle(th.hudBg, 0.9);
            tBox.fillRoundedRect(W - 436, 12, 420, 44, 12);
            this._hudGroup.add(tBox);

            var tx = W - 422;
            var badge = this.add.text(tx, 34, 'TEAMS', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '12px',
              fontStyle: 'bold',
              color: '#FFC233'
            }).setOrigin(0, 0.5);
            this._hudGroup.add(badge);
            tx += 58;

            totals.forEach(function(team, ti) {
              var pill = this.add.graphics();
              pill.fillStyle(team.num, ti === 0 ? 1 : 0.25);
              pill.fillRoundedRect(tx, 20, 110, 28, 8);
              this._hudGroup.add(pill);
              var txt = this.add.text(tx + 55, 34,
                team.name + ' ' + team.score + (ti === 0 ? ' ★' : ''), {
                  fontFamily: root.ThinkaPhaser.FONTS.display,
                  fontSize: '13px',
                  fontStyle: 'bold',
                  color: ti === 0 ? '#241C35' : '#FBF6EC'
                }).setOrigin(0.5);
              this._hudGroup.add(txt);
              tx += 118;
            }, this);
          }
        },

        _syncPodium: function(st) {
          this._podiumGroup.removeAll(true);
          this._podiumGfx.clear();
          if (st.phase !== 'podium') return;

          var players = (st.players || []).slice(0, 3);
          var g = this._podiumGfx;
          // Soft celebratory backdrop card over infield
          g.fillStyle(0x241C35, 0.88);
          g.fillRoundedRect(W * 0.5 - 320, 68, 640, 316, 22);
          g.lineStyle(4, 0xFFC233, 1);
          g.strokeRoundedRect(W * 0.5 - 320, 68, 640, 316, 22);

          var title = this.add.text(W * 0.5, 102,
            players[0] ? (players[0].name + ' Wins the Grand Prix!') : 'Grand Prix Finish!', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '28px',
              fontStyle: 'bold',
              color: '#FFC233'
            }).setOrigin(0.5);
          this._podiumGroup.add(title);

          if (teamMode) {
            var totals = computeTeamTotals(st.players || []);
            var winTeam = totals[0];
            if (winTeam) {
              var teamBanner = this.add.text(W * 0.5, 136,
                'Team Trophy: ' + winTeam.name + ' Team (' + winTeam.score + ' pts)', {
                  fontFamily: root.ThinkaPhaser.FONTS.text,
                  fontSize: '16px',
                  fontStyle: 'bold',
                  color: '#FBF6EC'
                }).setOrigin(0.5);
              this._podiumGroup.add(teamBanner);
            }
          }

          // Stepped podium blocks: 2nd (left), 1st (center), 3rd (right)
          var slots = [
            {idx: 1, x: W * 0.5 - 165, h: 112, col: 0xD8E2EC, rank: '2nd'},
            {idx: 0, x: W * 0.5, h: 152, col: 0xFFC233, rank: '1st'},
            {idx: 2, x: W * 0.5 + 165, h: 86, col: 0xFF9F68, rank: '3rd'}
          ];
          var baseY = 356;
          slots.forEach(function(slot) {
            var p = players[slot.idx];
            if (!p) return;
            var topY = baseY - slot.h;
            g.fillStyle(slot.col, 1);
            g.fillRoundedRect(slot.x - 66, topY, 132, slot.h, 10);
            g.lineStyle(3, 0x241C35, 1);
            g.strokeRoundedRect(slot.x - 66, topY, 132, slot.h, 10);

            var rTxt = this.add.text(slot.x, topY + 26, slot.rank, {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '24px',
              fontStyle: 'bold',
              color: '#241C35'
            }).setOrigin(0.5);
            var nTxt = this.add.text(slot.x, topY + 56, p.name, {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '17px',
              fontStyle: 'bold',
              color: '#241C35'
            }).setOrigin(0.5);
            var sTxt = this.add.text(slot.x, topY + 78, (p.pos || 0) + ' pts', {
              fontFamily: root.ThinkaPhaser.FONTS.text,
              fontSize: '14px',
              fontStyle: 'bold',
              color: '#5B5170'
            }).setOrigin(0.5);
            this._podiumGroup.add([rTxt, nTxt, sTxt]);

            // Crown above 1st place
            if (slot.idx === 0) {
              var crown = this.add.text(slot.x, topY - 22, '👑', {
                fontSize: '28px'
              }).setOrigin(0.5);
              this._podiumGroup.add(crown);
            }
          }, this);

          // Spawn confetti burst
          if (!this._confetti.length) {
            var palette = [0xFF5A1F, 0xFFC233, 0x14B8A6, 0x8B6CF6, 0x1FA463];
            for (var c = 0; c < 42; c++) {
              this._confetti.push({
                x: W * 0.5 - 300 + (c * 37) % 600,
                y: 74 + (c * 23) % 140,
                vy: 0.6 + (c % 5) * 0.3,
                vx: ((c % 7) - 3) * 0.25,
                col: palette[c % palette.length],
                sz: 5 + (c % 4)
              });
            }
          }
        },

        _syncState: function(st) {
          raceState = st || raceState;
          if (this._themeId !== themeId) {
            this._redrawBackdrop(themeId);
          }
          var players = raceState.players || [];
          var seen = {};
          players.forEach(function(p, idx) {
            var rec = this._ensureBot(p, idx);
            seen[rec.key] = true;
            rec.player = p;
            rec.idx = idx;
            rec.targetT = 0.02 + (Number(p.pos) || 0) * 0.011;

            var colorHex = teamMode ? teamForIndex(idx).hex : (p.color || '#FF5A1F');
            var isTurbo = (Number(p.streak) || 0) >= 3 || !!p.speed;
            rec.label.setText('#' + (p.place || (idx + 1)) + ' ' + p.name);
            var w = Math.max(58, rec.label.width + 14);
            rec.tagBg.clear();
            rec.tagBg.fillStyle(0xFBF6EC, 0.94);
            rec.tagBg.fillRoundedRect(-w * 0.5, -44, w, 20, 8);
            rec.tagBg.lineStyle(2, parseHex(colorHex, 0xFF5A1F), 1);
            rec.tagBg.strokeRoundedRect(-w * 0.5, -44, w, 20, 8);

            if (isTurbo) {
              rec.turboBadge.setText('TURBO ×' + Math.max(3, Number(p.streak) || 3));
              rec.turboBadge.setVisible(true);
            } else {
              rec.turboBadge.setVisible(false);
            }
          }, this);

          // Remove bots no longer in roster
          Object.keys(this._bots).forEach(function(k) {
            if (!seen[k]) {
              this._bots[k].container.destroy();
              delete this._bots[k];
            }
          }, this);

          this._syncHud(raceState);
          if (raceState.phase !== 'podium') {
            this._confetti = [];
          }
          this._syncPodium(raceState);
        },

        },
        update: function(time, delta) {
          var dt = Math.min(0.05, (delta || 16) / 1000);
          this._t += dt;
          var fx = this._fxGfx;
          fx.clear();

          // Twinkle stars in space/city mode
          if (this._themeId === 'space' || this._themeId === 'city') {
            this._stars.forEach(function(s) {
              var a = 0.35 + 0.55 * Math.abs(Math.sin(this._t * 1.8 + s.phase));
              fx.fillStyle(0xFFE066, a);
              fx.fillCircle(s.x, s.y, s.r);
            }, this);
          }

          // Smoothly glide bots along circuit
          var reduced = root.ThinkaPhaser.reduced();
          Object.keys(this._bots).forEach(function(k) {
            var rec = this._bots[k];
            var p = rec.player;
            var diff = rec.targetT - rec.visualT;
            rec.visualT += reduced ? diff : diff * Math.min(1, dt * 7);
            var pt = trackPoint(rec.visualT, rec.lane);
            var bob = reduced ? 0 : Math.sin(this._t * 12 + rec.idx) * 1.6;
            rec.container.setPosition(pt.x, pt.y + bob);

            var facingLeft = Math.cos(pt.angle) < -0.15;
            var colorHex = teamMode ? teamForIndex(rec.idx).hex : (p.color || '#FF5A1F');
            var isTurbo = (Number(p.streak) || 0) >= 3 || !!p.speed;
            this._drawBotGraphic(rec, colorHex, isTurbo, !!p.shield, facingLeft);

            // Spawn turbo spark trail
            if (isTurbo && !reduced && Math.random() < 0.45) {
              this._particles.push({
                x: pt.x - (facingLeft ? -22 : 22),
                y: pt.y + (Math.random() - 0.5) * 10,
                vx: (facingLeft ? 1 : -1) * (35 + Math.random() * 35),
                vy: (Math.random() - 0.5) * 20,
                life: 0.4,
                col: Math.random() < 0.5 ? 0xFF5A1F : 0xFFC233
              });
            }
          }, this);

          // Draw & age turbo particles
          for (var i = this._particles.length - 1; i >= 0; i--) {
            var ptcl = this._particles[i];
            ptcl.x += ptcl.vx * dt;
            ptcl.y += ptcl.vy * dt;
            ptcl.life -= dt;
            if (ptcl.life <= 0) {
              this._particles.splice(i, 1);
            } else {
              fx.fillStyle(ptcl.col, Math.min(1, ptcl.life * 2.5));
              fx.fillCircle(ptcl.x, ptcl.y, 4 * ptcl.life * 2);
            }
          }

          // Confetti on podium
          if (this._confetti.length) {
            this._confetti.forEach(function(cf) {
              cf.y += cf.vy;
              cf.x += cf.vx + Math.sin(this._t * 3 + cf.sz) * 0.4;
              if (cf.y > 378) cf.y = 74;
              fx.fillStyle(cf.col, 0.92);
              fx.fillRect(cf.x, cf.y, cf.sz, cf.sz * 0.65);
            }, this);
          }
        }
      };
      return sc;
    }

    var api = {
      update: function(st, nextOpts) {
        if (destroyed) return;
        if (nextOpts) {
          if (nextOpts.theme && THEMES[nextOpts.theme]) themeId = nextOpts.theme;
          if (typeof nextOpts.teamMode === 'boolean') teamMode = nextOpts.teamMode;
        }
        raceState = st || raceState;
        if (sceneRef) {
          sceneRef._syncState(raceState);
        }
      },
      setTheme: function(id) {
        if (THEMES[id]) {
          themeId = id;
          if (sceneRef) sceneRef._syncState(raceState);
        }
      },
      setTeamMode: function(on) {
        teamMode = !!on;
        if (sceneRef) sceneRef._syncState(raceState);
      },
      destroy: function() {
        destroyed = true;
        if (handle) {
          handle.destroy();
          handle = null;
        }
        sceneRef = null;
      },
      debug: function() {
        var players = (raceState && raceState.players) || [];
        var turboCount = players.filter(function(p) {
          return (Number(p.streak) || 0) >= 3 || !!p.speed;
        }).length;
        return {
          ready: !!sceneRef,
          renderer: 'canvas',
          theme: themeId,
          teamMode: teamMode,
          phase: raceState ? raceState.phase : 'idle',
          racers: players.length,
          turboCount: turboCount,
          teamTotals: computeTeamTotals(players),
          width: W,
          height: H
        };
      }
    };

    current = api;
    root.ThinkaPhaser.load(function(Phaser) {
      if (destroyed) return;
      handle = root.ThinkaPhaser.mount(stage, {
        width: W,
        height: H,
        backgroundColor: '#FBF6EC',
        scene: createScene(Phaser)
      });
    }, function() {
      // Fallback handled by race/client.js DOM lanes
    });

    return api;
  }

  function destroy() {
    if (current) {
      current.destroy();
      current = null;
    }
  }

  root.ThinkaGrandPrixPhaser = {
    THEMES: THEMES,
    TEAMS: TEAMS,
    canUse: canUse,
    mount: mount,
    destroy: destroy,
    get current() { return current; }
  };
})(window);
