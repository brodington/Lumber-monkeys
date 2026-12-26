# Lumber Monkeys

A multiplayer VR game that runs in the headset's web browser.

## Play (computer + headset on any network)
1. Install Node.js (nodejs.org).
2. Unzip, open a terminal in this folder, run:  node server.js
3. On the computer you can already preview it at http://localhost:3000
4. VR needs an https link. Install cloudflared, then in a second terminal run:
       cloudflared tunnel --url http://localhost:3000
5. Open the https://...trycloudflare.com link in the headset browser (e.g. Meta Quest Browser) and press Enter VR.
6. Send the same link to friends. Add ?room=anything for a private forest (10 players max per room).

Keep both terminals open while playing. The tunnel link changes each time.
For a permanent link, upload the folder to GitHub and deploy it on a Node host such as Render (start command: node server.js).

## Developer hat, moderators and vents
On your host, add an environment variable named DEV_CODE with a secret word (letters and numbers, up to 14).
In the game, tap CODE on the camp computer, type it, tap ENTER. Never put the code in any file.

## Monster Tag
Touch the red button at camp. Pick a monster, vote for a map. Monsters tag survivors; survive 2 minutes to win.
Playing alone, a robot monster chases you.

## Newer features
- Developer: touch a name on the leaderboard to make or remove a moderator (resets when the server restarts).
- Developer and moderators: grates behind the tool shop, at camp, in the Frost Forest and in the Dark Forest lead into the vents and back out; a stand beside the hat shop takes the staff hat off and on.
- Dark Forest: past the Frost Forest, level 10, logs worth 20.
- Monster mode: GRIP to hold a monkey, grab with both hands and pull apart.

- Swim in the pond: stroke with your hands, grab the rim and push down to climb out.
- Monsters have longer arms. Hold a head with one hand and the body with the other, then pull: the neck stretches before it pops.

- Developer menu: press B or Y (M on a keyboard) after entering your code. Fly with the left stick.

- Plain link: you join a public lobby (20 players). Type a ROOM name for a private one, or `public` to go back.

## Controls
- Move: push off the ground, trees, the cabin and the shredder with your hands, like Gorilla Tag
- Turn: right stick
- Chop: swing the axe (right hand) into a trunk. 5 hits fells a tree; it regrows after 20 s
- Logs: hold GRIP near a log, move it to the bag at your left hip, let go
- Coins: walk up to the red shredder; your bag empties into it, 5 coins per log
- Coins and bag count show above your left hand

## Files
game.js (gameplay), mode.js (Monster Tag), world.js (trees and logs rules), engine.js (graphics), server.js (multiplayer), extras.js (staff hats, fingers, names, Dark Forest monster, vents), scenery.js (sky, lighting, camp decorations), sound.js (sound effects and background sounds), menu.js (developer menu)

## Apples (hat currency)
- Every hat except the Beanie and No Hat costs 25 apples. Coins still buy tools and bags.
- You get 1 apple for every 150 trees you help chop down.
- Developer mod menu: **My apples** gives yourself apples; **Players** can give apples to someone else.
- Buying apples with real money is **not** built. It needs a parent or guardian's payment account, a server-side payment check and a database.
- Apples are saved on each player's device.

## Volcano
East of camp. A lava crawler wanders there. If it catches you it drags you into its cave and you wake up back at camp. It never comes into camp.

## Ember logs
Orange-leaved ember trees grow around the volcano. Their logs are worth 25 coins.

## Monster weapons (Be the Monster)
Yeti: ice club. Shadow: scythe. Swamp: spiked mace. Pumpkin: axe. Swing it at a monkey.

## War (first version)
- Touch **Join Monkeys** or **Join Monsters** near the camp button. First team to 30 splats wins.
- Touch a blaster on your team's rack to pick it. Right trigger fires (desktop: click, or hold F).
- Grip a buggy or tank to get in (desktop: E). Left stick drives. A or X gets out (desktop: X).
- If nobody is on the other team, computer players fill in.
