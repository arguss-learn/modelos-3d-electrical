/* Adds a link back to the catalogue in every model page.
   Included from models/<name>/index.html as ../../back.js. */
(() => {
  const link = document.createElement('a');
  link.href = '../../';
  link.textContent = '\u2190 Todos los modelos';
  link.style.cssText = [
    'font: 500 11px/1.2 "Geist Mono", ui-monospace, monospace',
    'letter-spacing: .06em',
    'text-transform: uppercase',
    'color: #2f7de1',
    'text-decoration: none',
    'white-space: nowrap',
    'margin-left: 16px',
  ].join(';');

  const tick = setInterval(() => {
    const sheetBar = document.querySelector('.topbar .fig-tag');
    const figureBar = document.querySelector('.fig-head .status');
    const host = sheetBar || figureBar;
    if (!host) return;
    clearInterval(tick);
    if (sheetBar) host.appendChild(link);
    else host.insertBefore(link, host.firstChild);
  }, 150);
})();
