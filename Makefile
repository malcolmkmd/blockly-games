##############################
# Definitions
##############################

# appengine/ is the static web root (legacy folder name from Blockly Games).
# There is no App Engine backend. Runtime is offline-first HTML/JS/CSS.
SHELL := /bin/bash
REQUIRED_BINS = git wget java python3

##############################
# Rules
##############################

all: deps games

index:
	@echo "Hub is static HTML (appengine/index.html + index/hub.js)."
	rm -f appengine/index/generated/compressed.js
	rm -f appengine/index/generated/uncompressed.js

serve:
	python3 build/serve.py --port 8088

puzzle: common
	python3 build/compress.py puzzle

bird: common
	python3 build/compress.py bird

turtle: common
	python3 build/compress.py turtle

movie: common
	python3 build/compress.py movie

music: common
	python3 build/compress.py music

pond-tutor: common
	python3 build/compress.py pond/tutor

pond-duck: common
	python3 build/compress.py pond/duck

keys: common
	python3 build/compress.py keys

arcade: common
	python3 build/compress.py arcade

games: three quest-levels index puzzle bird turtle movie music pond-tutor pond-duck keys arcade

common:
	@# Remove ignored output left by pre-offline builds of the deleted gallery.
	rm -rf appengine/gallery appengine/gallery_api
	@echo "Converting messages.js to JSON for Translatewiki."
	python3 build/messages_to_json.py
	@echo "Converting JSON from Translatewiki to message files."
	python3 build/json_to_js.py
	@echo

# Every maze/path/grid level in the repo is solvable and no two in a row
# repeat (docs/plans/gr4-9-term1-plan.md §4.12). Also runs the Thinka Quest
# level checker (every Quest level proven completable). The 2D maze and its
# own level test are retired (Cycle 17); its levels live on as Quest levels.
test-levels:
	node build/test_levels.js
	node build/quest_check.js

# Thinka Quest level checker on its own (docs/plans/thinka-quest-levels.md):
#   make test-quest                 every level, plus the checker's self-test
#   make test-quest LEVEL=3         one level (id, or theme/id like garden/3)
#   make test-quest THEME=garden    one theme
test-quest:
	node build/quest_check.js $(if $(LEVEL),--level $(LEVEL)) $(if $(THEME),--theme $(THEME))

# Thinka Quest levels: plain text, one file per section (quest/*.txt), packed
# into appengine/maze3d/quest-data.js (tracked) so they work offline.
# make test-quest fails if the packed file is stale.
quest-levels:
	node build/pack_quest.js

# The 3D Thinka Bot model for Thinka Quest (appengine/maze3d/bot-model.js,
# tracked): sculpted, simplified and baked by build/make_quest_bot.js.
# Run after changing the sculpt; test_cycle14 fails if the file is stale.
quest-bot:
	node build/make_quest_bot.js

test: test-levels
	node build/test_teacher_unlock.js
	node build/test_offline_first.js
	node build/test_thinka_theme.js
	node build/test_design_tokens.js
	node build/test_keys.js
	node build/test_arcade.js
	node build/test_reboot.js
	python3 build/test_race.py
	node build/test_race_qr.js
	python3 build/test_class.py
	node build/test_class_sync.js
	node build/test_class_browser.js
	node build/test_lessons.js
	node build/test_lessons_play.js
	node build/test_bench.js
	node build/test_layout_768.js
	node build/test_shortcuts.js
	node build/test_precision.js
	node build/test_w2_browser.js
	node build/test_keyline.js
	node build/test_w3_browser.js
	node build/test_rush.js
	node build/test_w4_browser.js
	node build/test_route.js
	node build/test_w5_browser.js
	node build/test_planner.js
	node build/test_w6_browser.js
	node build/test_tides.js
	node build/test_w7_browser.js
	node build/test_launch.js
	node build/test_w8_browser.js
	node build/test_bonus.js
	node build/test_report_copy.js
	node build/test_rewards.js
	node build/test_ux_flow.js
	python3 build/test_update.py
	node build/test_phaser.js
	node build/test_wave1_arcade_trio.js
	node build/test_wave1_slice2.js
	node build/test_wave1_slice3.js
	node build/test_wave2_slice1.js
	node build/test_wave2_slice2.js
	node build/test_wave3_slice1.js
	node build/test_wave3_slice2.js
	node build/test_wave4_slice1.js
	node build/test_wave4_slice2.js
	node build/test_tutorial.js
	node build/test_navigation.js
	node build/test_lesson_gating.js
	node build/test_unified_blocks.js
	node build/test_cycle1_childfriendly.js
	node build/test_cycle2_games_page.js
	node build/test_cycle3_toybox.js
	node build/test_cycle4_stars.js
	node build/test_cycle5_hints.js
	node build/test_cycle6_mission_help.js
	node build/test_reset_progress.js
	node build/test_cycle7_ux.js
	node build/test_cycle8_classroom.js
	node build/test_cycle9_maze3d.js
	node build/test_cycle10.js
	node build/test_cycle11.js
	node build/test_cycle12.js
	node build/test_cycle13.js
	node build/test_cycle14.js
	node build/test_quest_ports.js
	node build/test_cycle15.js
	node build/test_cycle16.js
	node build/test_cycle17.js
	node build/test_cycle18.js
	node build/test_cycle19.js
	node build/test_cycle20.js
	node build/test_cycle21.js
	node build/test_cycle22.js
	node build/test_cycle23.js
	node build/test_cycle24.js

# Phaser 3 (third-party/phaser/, tracked) is copied into the git-ignored
# runtime folder. It runs first so a failed download below still leaves
# Phaser in place. Never fed through Closure: pages load it with <script>.
phaser:
	mkdir -p appengine/third-party/phaser
	cp third-party/phaser/phaser.min.js third-party/phaser/LICENSE.md appengine/third-party/phaser/

# three.js r188 (third-party/three/, tracked; see VERSION.txt) for the 3D
# Maze (maze3d.html). Same pattern as Phaser: a plain <script>, no Closure.
three:
	mkdir -p appengine/third-party/three
	cp third-party/three/three.min.js third-party/three/LICENSE appengine/third-party/three/

deps: phaser three
	$(foreach bin,$(REQUIRED_BINS),\
	    $(if $(shell command -v $(bin) 2> /dev/null),$(info Found `$(bin)`),$(error Please install `$(bin)`)))
	mkdir -p build/third-party-downloads
	wget -N https://unpkg.com/google-closure-compiler-java/compiler.jar;
	mv -f compiler.jar build/third-party-downloads/closure-compiler.jar;

	mkdir -p appengine/third-party
	wget -N https://unpkg.com/@babel/standalone@7.14.8/babel.min.js
	mv babel.min.js appengine/third-party/
	@# Build-time clones only. Runtime uses the copied local files.
	rm -rf build/third-party-downloads/ace-builds
	git clone --depth 1 --filter=blob:none --sparse https://github.com/ajaxorg/ace-builds.git build/third-party-downloads/ace-builds
	git -C build/third-party-downloads/ace-builds sparse-checkout set src-min-noconflict
	rm -rf appengine/third-party/ace
	cp -R build/third-party-downloads/ace-builds/src-min-noconflict appengine/third-party/ace

	rm -rf appengine/third-party/blockly
	git clone --depth 1 https://github.com/NeilFraser/blockly-for-BG.git appengine/third-party/blockly

	rm -rf build/third-party-downloads/SoundJS
	git clone --depth 1 --filter=blob:none --sparse https://github.com/CreateJS/SoundJS.git build/third-party-downloads/SoundJS
	git -C build/third-party-downloads/SoundJS sparse-checkout set lib
	rm -rf appengine/third-party/SoundJS
	cp -R build/third-party-downloads/SoundJS/lib appengine/third-party/SoundJS

	cp third-party/base.js appengine/third-party/
	cp -R third-party/soundfonts appengine/third-party/

	rm -rf appengine/third-party/JS-Interpreter
	git clone --depth 1 https://github.com/NeilFraser/JS-Interpreter.git appengine/third-party/JS-Interpreter
	@# Compile JS-Interpreter using SIMPLE_OPTIMIZATIONS because the Music game needs to mess with the stack.
	java -jar build/third-party-downloads/closure-compiler.jar\
	  --language_out ECMASCRIPT5\
	  --language_in ECMASCRIPT5\
	  --js appengine/third-party/JS-Interpreter/acorn.js\
	  --js appengine/third-party/JS-Interpreter/interpreter.js\
	  --js_output_file appengine/third-party/JS-Interpreter/compressed.js

# Facilitator ZIP: Thinka Coding Games/ with Start Class launchers.
# Requires a prior `make games` so compressed.js bundles exist.
offline: clean-offline
	bash build/pack_offline.sh

clean: clean-games clean-offline clean-deps

clean-games:
	rm -rf appengine/{.,index,puzzle,bird,turtle,movie,music,pond,pond/tutor,pond/duck,keys,arcade}/generated

clean-offline:
	rm -rf offline/

clean-deps:
	rm -rf appengine/third-party
	rm -rf build/third-party-downloads

# Prevent non-traditional rules from exiting with no changes.
.PHONY: deps phaser three games test test-levels test-quest quest-levels quest-bot offline
