# Credits and licences

Everything Moonlight uses is stored in this repository. Nothing is loaded from another server.

## Lunar imagery and elevation

| Files | Source | Terms |
| --- | --- | --- |
| `assets/textures/moon/moon-color-*.jpg` | CGI Moon Kit, NASA's Scientific Visualization Studio, `lroc_color_16bit_srgb_4k.tif` | NASA media, see below |
| `assets/textures/moon/moon-relief-*.jpg` | CGI Moon Kit, `ldem_16_uint.tif`, converted to surface normals and height | NASA media, see below |

Source page: https://science.nasa.gov/svs/cgi-moon-kit (visualization 4720, Ernie Wright, USRA; scientist Noah Petro, NASA/GSFC). Colour data: Lunar Reconnaissance Orbiter Camera (LROC) WAC mosaic, NASA/GSFC/Arizona State University. Elevation data: LOLA instrument, NASA/GSFC.

The kit page states no separate licence. NASA's media guidelines (https://www.nasa.gov/nasa-brand-center/images-and-media/) say NASA content, including texture maps, is generally not subject to copyright in the United States, and allow its use on personal web pages with NASA acknowledged as the source. NASA does not endorse this project.

The images were resized and converted with `tools/build-textures.mjs`.

## Sound

All files in `assets/audio` are original. They were synthesised from noise and sine waves by `tools/render-audio.mjs`. They contain no recordings or samples, and they are released with this project under CC0 1.0.

## Night scenes, icons and envelopes

Original work made for this project: shaders, SVG and CSS.

## Star data

`assets/data/sky.json` is derived from [d3-celestial](https://github.com/ofrohn/d3-celestial) 0.7.35: stars to magnitude 6, names, constellation lines. The star, constellation and deep-sky descriptions in `js/stars/sky-info.js` were written for this project.

> Copyright (c) 2015, Olaf Frohn. All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met: 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer. 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution. 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## Libraries

| File | Library | Licence |
| --- | --- | --- |
| `vendor/three.module.min.js` | [three.js](https://threejs.org) 0.188.0, only the classes used here, minified with esbuild | MIT, © 2010-2026 three.js authors |
| `vendor/astronomy.min.js` | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19, minified with esbuild | MIT, © 2019-2023 Don Cross |

MIT licence text: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Fonts

Cormorant Garamond (Christian Thalmann), Figtree (Erik Kennedy) and Bad Script (Gaslight), under the [SIL Open Font License 1.1](https://openfontlicense.org), as packaged by Fontsource. Unmodified Latin subsets.
