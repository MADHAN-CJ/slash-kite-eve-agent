/** The localStorage key of the chat theme (the prototype's own key). */
export const THEME_KEY = 'theme';

/** Inline in <head> before first paint: only /chat picks up a saved light theme; every other page stays dark. */
export const THEME_BOOT = `try{if(location.pathname.indexOf("/chat")===0&&localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;
