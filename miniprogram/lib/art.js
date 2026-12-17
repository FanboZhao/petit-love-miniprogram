(function (root) {
  const images = {};
  for (const icon of ['hero', 'hug', 'kiss', 'game', 'movie', 'cup', 'star', 'flower', 'cake', 'letter']) {
    images[icon] = icon + '.png';
  }
  if (typeof module === 'object' && module.exports) module.exports = { images };
  else root.LoveArt = { images };
}(typeof globalThis !== 'undefined' ? globalThis : this));
