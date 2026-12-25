/* =============================================================================================
   EVERYTHING PERSONAL LIVES IN THIS FILE.

   All texts marked EXAMPLE are neutral placeholders. Replace them with your own words, save, and
   publish again. Nothing else needs to change.

   Letters:  { category, title, message, unlock? }
     - category  one of the ids in CATEGORIES
     - message   plain text; leave an empty line between paragraphs
     - unlock    optional. { sections: 3 } opens after visiting 3 sections,
                 { found: 'constellation' } opens after that discovery.
   A category without letters simply does not appear.

   Please note: a free GitHub Pages site comes from a public repository, so anyone who finds the
   repository could read this file. Avoid full names, addresses and anything truly private.
   ============================================================================================= */

export const CATEGORIES = [
  { id: 'reminder', name: 'Um pequeno lembrete', seal: '#b7a6d9' },
  { id: 'quiet', name: 'Para uma noite tranquila', seal: '#6f93a3' },
  { id: 'smile', name: 'Algo para te fazer sorrir', seal: '#d9b48f' },
  { id: 'secret', name: 'Um segredinho', seal: '#8f7fb8' },
  { id: 'because', name: 'Só porque sim', seal: '#c9a3b4' },
];

export const NOTES = [
  // EXAMPLE
  { category: 'reminder', title: 'Vá com calma', message: 'Sei que nesse momento as coisas podem estar complicadas, mas tudo se resolve, não se coloque pressão sobre isso.\n\nA Lua leva um mês inteiro para fazer uma coisa só, e ninguém nunca a chamou de lenta.' },
  // EXAMPLE
  { category: 'reminder', title: 'Continua lá', message: 'Em algumas noites, não dá para ver a Lua.\n\nTudo fica escuro, é como eu me sinto quando não estou falando contigo.' },
  // EXAMPLE
  { category: 'quiet', title: 'Para hoje à noite', message: 'Deixa os problemas dia de lado um pouco, lê o livro do senhor dos anéis. Os problemas esperam até amanhã.\n\nTem chuva na sala ao lado, se você quiser um pouco.' },
  // EXAMPLE
  { category: 'quiet', title: 'Se o sono não vier', message: 'Em algum lugar, mais alguém também está sem dormir, pode me chamar que sempre vou estar aqui.\n\nVocê está em boa companhia.' },
  // EXAMPLE
  { category: 'smile', title: 'Um fato engraçado', message: 'Existem duas bolas de golfe na Lua.\n\nAlguém viajou 384 mil quilômetros e pensou: é isso, golfe, Ntj.' },
  // EXAMPLE
  { category: 'secret', title: 'Cá entre nós', message: 'Nem tudo no mapa das estrelas está nos livros de astronomia.\n\nÉ só isso que eu vou dizer.' },
  // EXAMPLE: opens after three sections have been visited
  { category: 'secret', title: 'Sobre a luazinha', message: 'A menor lua deste lugar gosta que segurem ela por um tempinho.', unlock: { sections: 3 } },
  // EXAMPLE
  { category: 'because', title: 'Sem motivo', message: 'Esta aqui não tem ocasião especial nem nada pra provar.\n\nEu só queria que tu tivesse algo pra abrir, e tudo isso foi só pra te deixar feliz e ajudar quando tu estiver mal.' },
];

// The special letter. It appears once all five sections were visited, a letter was opened,
// and the sky or the calendar was explored.
export const HIDDEN_LETTER = {
  category: 'Para você', seal: '#e8dcc9', title: 'Você encontrou',
  // EXAMPLE
  message: 'Você olhou em cada canto deste lugarzinho, então aqui está a última coisa que há nele.\n\nEu o fiz para as noites que parecem longas, e também para as que são lindas. Apareça quando quiser. Não há nada para acompanhar, e nada aqui tem prazo.\n\nÉ só um cantinho, sob a mesma lua.',
};

// Lines revealed by the hidden moments.
export const MOMENTS = {
  sameMoon: 'Não importa onde estejamos, estamos olhando para a mesma lua.',
  // EXAMPLE
  constellation: 'Esta não está em nenhum mapa. Eu a deixei aqui para você.',
  // EXAMPLE
  credits: 'Cada estrela aqui foi colocada pensando em alguém (tu, obviamente).',
};

// The secret constellation. Points are [right, up] in degrees around its centre; pairs in `lines` connect them.
export const SECRET_CONSTELLATION = {
  name: 'A Luazinha', ra: 129, dec: -13,
  points: [[2.6, 4.4], [-1.7, 4.5], [-4.7, 0.2], [-2.0, -4.4], [2.5, -4.3], [-0.6, -2.1], [-1.4, 0.3], [-0.4, 2.6], [3.4, 0.4]],
  lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]],
};

// Small lights to stumble upon. EXAMPLE texts.
export const WONDERS = [
  { id: 'lantern', ra: 112, dec: 48, title: 'Uma lanterna de papel', text: 'Alguém a soltou há muito tempo. Ela parece feliz aqui em cima.' },
  { id: 'candy', ra: 276, dec: 14, title: 'Um docinho em órbita', text: 'Alguém guardou o último docinho aqui em cima, onde ninguém ia procurar. É seu.', shape: 'candy' },
  { id: 'window', ra: 322, dec: -52, title: 'Uma janela acesa', text: 'Muito longe daqui, alguém deixou uma luz acesa.' },
];

// The Moon has a temper. Poke it quickly on the home screen: each line appears at that number of taps.
export const MOOD = {
  pokes: { 3: 'Ei.', 5: 'Eu vi isso.', 7: 'Estou ficando irritadinha.', 9: 'Pronto. Virei de costas.' },
  sorry: 'Tá bom, passou. Mas foi por pouco.',
};

// Settings: tap the line about cookies, then eat the cookie. One line per bite; the last one ends it.
export const COOKIE = ['Mas guardou um para você.', 'Nhac.', 'Com gotas de chocolate.', 'Ninguém está contando.', 'Acabou. Amanhã tem mais.'];

// Runes that only show in the Moon Journal on the day of a full moon, a nod to Tolkien's moon-letters.
// They really spell A MESMA LUA. The text appears when they are touched.
export const MOON_LETTERS = 'Letras da lua: só se deixam ler sob a lua cheia. Dizem “a mesma lua”. Quem ama a Terra-média já desconfiava.';

export const PHRASES = {
  morning: ['A Lua continua por aí, atrás da luz.', 'Bom dia. Certeza que acordei pensando em ti.'],
  day: ['Ela está lá em cima, mesmo de dia.', 'Um minuto de calma, no meio de tudo.'],
  sunset: ['A luz está ficando mais suave.', 'Quase na hora das estrelas.'],
  night: ['Esta noite está meio mágica, não está?', 'Fique o quanto quiser.', 'A lua tá linda hoje.'],
  late: ['Ta tudo quieto agora.', 'Ainda sem sono? A Lua também.', 'Vai olhar ela.'],
};
