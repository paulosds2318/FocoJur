export const THEME_KEY = 'focojur-theme';
export const MENU_KEY = 'focojur-menu';
export type Theme = 'auto' | 'light' | 'dark';

/** Executa antes da pintura (no <head>) para a página já nascer no tema escolhido, sem piscar. */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){document.documentElement.dataset.theme='light'}try{document.documentElement.dataset.menu=sessionStorage.getItem('${MENU_KEY}')==='collapsed'?'collapsed':'open'}catch(e){}`;
