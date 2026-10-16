// Kleiner Helfer zum Bauen von DOM-Elementen (keine festen Texte, kein innerHTML).
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
