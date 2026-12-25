# Moonlight

*A little place under the same moon.*

A static website: a real 3D Moon, a lunar calendar, night sounds, a star map and a few letters. It has no build step, accounts, tracking or external requests.

## Make it yours

Everything personal is in **`js/notes/notes-data.js`**: letters, the hidden letter, the lines behind the hidden moments, the secret constellation and the home phrases. Texts marked `EXAMPLE` are neutral placeholders. Replace them before sending the link.

GitHub Pages is free for **public** repositories, so anyone who finds the repository can read that file. The site asks search engines not to index it, but keep surnames, addresses and private details out.

## Run it locally

ES modules need a server, so opening `index.html` directly will not work.

```
npx serve .
```

- `?at=2026-12-24T21:00` previews another date and time.
- On `localhost`, `window.moonlight` exposes the engine, star map, sounds and storage. To start again as a first-time visitor, run `localStorage.removeItem('moonlight')`.

## Publish on GitHub Pages

1. On github.com choose **New repository**. Name it, for example, `moonlight`, set it to **Public**, and leave it empty.
2. In this folder:

   ```
   git init -b main
   git add .
   git commit -m "Moonlight"
   git remote add origin https://github.com/YOUR-USERNAME/moonlight.git
   git push -u origin main
   ```

3. In the repository open **Settings > Pages**. Under *Build and deployment* choose **Deploy from a branch**, then branch `main`, folder `/ (root)`, and **Save**.
4. After a minute or two the site is at `https://YOUR-USERNAME.github.io/moonlight/`.

The repository name is part of the link she will see. All paths are relative, so any name works.

**Updating:** edit, then `git add . && git commit -m "New letter" && git push`. Pages takes a minute or two, and returning visitors get the new version on their next visit.

**Before sending the link**, open it once on a real iPhone in Safari. Rotate and pinch the Moon, play a sound with the silent switch on, and lock the screen for a minute while it plays.

## Hidden things (spoilers)

| Where | How |
| --- | --- |
| The Same Moon | Home: hold the tiny moon by the date for about two seconds |
| Secret constellation | Star Map: linger near right ascension 129°, declination -13°, between Hydra and Puppis, or tap one of its warm stars |
| Three wonders | Star Map: tap the slow-pulsing warm lights in Lynx, in Indus, and near Hercules and Ophiuchus. The last one is a sweet when seen up close |
| The grumpy Moon | Home: poke the Moon nine times in a row, without long pauses |
| The cookie | Settings: tap "Este site não usa cookies.", then eat it bite by bite |
| Moon-letters | Journal: choose the day of a full moon, scroll down and touch the faint runes. They spell A MESMA LUA |
| Hidden letter | Appears after visiting all five sections, opening a letter, and exploring the sky or the calendar |
| Credits | Settings: tap the moon five times |

## How it works

- **Moon.** NASA LRO colour and LOLA elevation on a `SphereGeometry`, with a custom shader. Lunar soil does not shade like a ball, so the shader blends a Lommel-Seeliger term with Lambert, adds earthshine, and ray-marches crater shadows near the terminator. The Sun and Earth directions come from Astronomy Engine in Moon-fixed coordinates, so phase and libration are calculated.
- **Rotation.** The Moon always turns the same face to us. Its idle motion is therefore a very slow sway rather than a full spin. Dragging moves the viewpoint, so you can travel to the night side.
- **Hemisphere.** In the southern half of the world the Moon appears upside down. The time zone decides this, with an override in settings.
- **Rendering.** One WebGL renderer serves the Moon and the five night scenes. It runs at full rate during interaction, about 24 fps when idle, and stops when the page is hidden. Resolution drops automatically if frames run slow. The Star Map uses Canvas 2D and also works without WebGL, as does a software-rendered Moon.
- **Sound.** Web Audio plays layers of different lengths. Gains, not element volume, control loudness because iOS ignores `HTMLMediaElement.volume`. The sleep-timer fade is scheduled on the audio clock.

## Known limits on iOS

- Sound starts only after a tap. This is a Safari rule.
- **Locked screen:** Moonlight asks Safari to treat it as a media player (`navigator.audioSession`, Safari 16.4 and later). WebKit bug reports say background Web Audio has worked in some iOS versions and stopped in others. If it pauses when locked, it resumes on return.
- Tilt parallax is off on iPhone because Safari would show a permission prompt. Touch parallax works.
- Safari offers no web haptics, so none are used.
- Moonrise and moonset appear only if location is turned on in settings. The position is rounded to about 10 km and stays on the device.

## Replacing assets

- **Sounds:** replace a file in `assets/audio` and set its `loop` length in `js/audio/soundscapes.js`. The player loops from 0.5 s to 0.5 s + `loop`.
- **Textures and sounds** can be rebuilt with the scripts in `tools/`. The website does not use that folder.
