# The Returning Call

The score lives in [score.ts](../src/web/score.ts). It synthesizes every sound locally, including the choir waveform and the short filtered bursts used for hull and drive sounds. There are no downloads, sample licenses, or background timers.

The opening signal is **D4 → A4 → E4 → F4**. The map leaves a note out. In battle the low voices fall into groups of three, three and two. At the gate the answer falls a semitone instead of rising. Victory carries it up to D5, and defeat lets it sink to D3. The harmony and melody move in cycles of different lengths, so their alignments change between phrases.

## Integration

Keep one `Score` for the lifetime of the page. Call `enable(true)` from a user gesture and `enable(false)` to silence both buses. `setMix(music,effects)` accepts independent values from 0 to 1 even before the first gesture. The host owns preference storage.

Call `scene(name)` when the view changes and `frame(t)` from the render loop. The audio clock keeps a steady tempo regardless of simulation speed. An identical scene preserves the current phrase. Hiding the page stops pending voices and suspends playback. Invoke `cue(name)` only for information already available to the player.

The helm distinguishes the fall and rise of Crash reverse from a forward burst. A short high interval acknowledges a salvo that reached a hull or shield. A double descending note warns of a projected collision within two seconds at 80 m/s closure or more. That warning sounds once on approach and has a four-second cooldown on the audio clock. A bearing arc and a time estimate work with sound off.

## Listening check

After building, run `node tests/score.cjs` to check scheduling against a fake device. For a listening pass, open the standalone game and enable audio. Listen for the four notes over the first seven seconds on the title screen. Check the map, a normal encounter and the guardian with effects at zero. Then isolate effects and try fast pointer movement, successive orders, a reward and a change of scene. Check both buses at zero, switch tabs during a jump, and return. Confirm no delayed barrage or stale reward plays.

The automated tests check scheduled pitches, lifetimes, levels and transitions. Loudness, stereo image and long-session fatigue still need a human listening pass.

A completed pair earns the discovery chord. The contact and broadside special gets a quick repeated figure to mark the faster reload window.
