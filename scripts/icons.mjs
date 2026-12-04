// Hand-written 24x24 stroke icons (no icon library). Inline in the HTML, decorative only, presentation attributes only
// (the CSP forbids style="" attributes). Used in templates as {{{icon.name}}}.
const svg = (inner) =>
  `<svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

export const icons = {
  arrow: svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>'),
  github: svg('<path d="M12 3.2a8.8 8.8 0 0 0-2.8 17.15c.44.08.6-.19.6-.42v-1.55c-2.45.53-2.97-1.18-2.97-1.18-.4-1.02-.98-1.29-.98-1.29-.8-.55.06-.54.06-.54.88.06 1.35.91 1.35.91.79 1.35 2.07.96 2.57.73.08-.57.31-.96.56-1.18-1.96-.22-4.01-.98-4.01-4.35 0-.96.34-1.75.91-2.36-.09-.22-.4-1.12.09-2.33 0 0 .74-.24 2.42.9a8.4 8.4 0 0 1 4.4 0c1.68-1.14 2.42-.9 2.42-.9.49 1.21.18 2.11.09 2.33.57.61.91 1.4.91 2.36 0 3.38-2.06 4.12-4.02 4.34.32.28.6.82.6 1.65v2.45c0 .24.16.51.61.42A8.8 8.8 0 0 0 12 3.2z"/>'),
  cap: svg('<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.8V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2"/><path d="M21.5 9.5V15"/>'),
  award: svg('<circle cx="12" cy="9" r="5.5"/><path d="M8.7 13.6 7.5 20.5 12 18l4.5 2.5-1.2-6.9"/>'),
  code: svg('<path d="M8 8 3.5 12 8 16"/><path d="M16 8l4.5 4-4.5 4"/><path d="M13.8 5.5 10.2 18.5"/>'),
  route: svg('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6.5a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6H16"/>'),
  chevronUp: svg('<path d="M6 15l6-6 6 6"/>'),
};
