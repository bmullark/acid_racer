/** Tiny DOM helpers. The UI is plain DOM; these keep the call sites short and readable. */

/** getElementById shorthand. */
export const $ = (id) => document.getElementById(id);

/** Create an element: el('button', { class: 'go', title: 'x' }, 'Label' | childNode ...). */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k.startsWith('--')) node.style.setProperty(k, v);
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
}

/** Show / hide an element with the shared `.hidden` class. */
export const setHidden = (node, hidden) => node.classList.toggle('hidden', hidden);
