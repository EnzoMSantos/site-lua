// Each place mixes looping layers. Layers have different lengths, so the blend does not audibly repeat.
// `loop` is the exact period in seconds. Files carry an extra 0.5 s on both sides for seamless looping.
// To use your own recordings, replace a file in assets/audio and set its loop length here.
export const LAYERS = {
  waves: { file: 'assets/audio/waves.mp3', loop: 52, tone: 480 },
  wind: { file: 'assets/audio/wind.mp3', loop: 43, tone: 380 },
  air: { file: 'assets/audio/air.mp3', loop: 47, tone: 150 },
  rain: { file: 'assets/audio/rain.mp3', loop: 31, tone: 2600 },
  thunder: { file: 'assets/audio/thunder.mp3', loop: 71, tone: 90 },
  crickets: { file: 'assets/audio/crickets.mp3', loop: 37, tone: 0 },
  leaves: { file: 'assets/audio/leaves.mp3', loop: 41, tone: 2400 },
  fire: { file: 'assets/audio/fire.mp3', loop: 45, tone: 260 },
};

export const SOUNDSCAPES = [
  { id: 'ocean', name: 'Mar ao Luar', text: 'Ondas lentas, com o vento ao fundo.', mix: { waves: 1.5, wind: 0.22, air: 0.3 } },
  { id: 'rain', name: 'Janela com Chuva', text: 'Chuva no vidro. Trovões, bem longe.', mix: { rain: 0.75, thunder: 0.8, air: 0.2 } },
  { id: 'forest', name: 'Floresta Quieta', text: 'Grilos, folhas e um pouco de vento.', mix: { crickets: 0.42, leaves: 0.8, wind: 0.32, air: 0.16 } },
  { id: 'cabin', name: 'Cabana na Neve', text: 'Fogo baixo, e o frio do lado de fora.', mix: { fire: 1.05, wind: 0.24, air: 0.12 } },
  { id: 'silent', name: 'Noite em Silêncio', text: 'Nada para ouvir. Só o céu.', mix: null },
];
