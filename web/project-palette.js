const colors = {
  '#7357c5': 'Violeta',
  '#c7363b': 'Vermelho',
  '#bf345d': 'Rosa',
  '#a64386': 'Malva',
  '#913eaa': 'Roxo',
  '#4259b6': 'Índigo',
  '#2672be': 'Azul',
  '#128398': 'Turquesa',
  '#16796e': 'Verde-azulado',
  '#218258': 'Verde',
  '#628218': 'Oliva',
  '#a88216': 'Mostarda',
  '#bc721c': 'Âmbar',
  '#c55624': 'Laranja',
  '#875f4a': 'Marrom',
  '#686f7e': 'Cinza',
};

export const projectColors = Object.keys(colors);
export const projectColorLabel = (color) => colors[color] ?? 'Violeta';
