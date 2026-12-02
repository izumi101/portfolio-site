// Runs before first paint (tiny, same-origin, so CSP-safe): lets the CSS render the collapsed mobile menu
// from the start, which avoids a layout shift when main.js loads. Without JS the menu simply stays expanded.
document.documentElement.classList.add('js');
