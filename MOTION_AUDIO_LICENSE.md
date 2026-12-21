# Movement sound effects — v56.88

The five running steps are excerpts from [Footsteps Running On Concrete Floor Fast Pace.wav](https://freesound.org/people/ralph.whitehead/sounds/565708/) by ralph.whitehead (CC0). Each step was trimmed, levelled and faded for animation-synced playback.

The recordings used to create the takeoff sounds are from Kenney's **Impact Sounds** and **RPG Audio** packs. They are distributed under Creative Commons CC0 1.0 Universal.

- https://kenney.nl/assets/impact-sounds
- https://kenney.nl/assets/rpg-audio
- https://creativecommons.org/publicdomain/zero/1.0/
- Source mirror and license information: https://github.com/Mcamento8/open-game-sfx-index/blob/main/ATTRIBUTION.md

Source files:
- `audio/rpg-audio/cloth2.ogg` and `cloth4.ogg`

Adapted for Astana Rush with filtering, gain shaping, short fades, and a push-off / fabric mix for normal and boosted jumps. Converted to mono PCM16 at 24 kHz and embedded in `src/motion-sfx.js` for cached playback with no runtime file requests. No ElevenLabs audio is used for these effects.
