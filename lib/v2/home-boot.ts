import { TOKEN_STORAGE } from '@/lib/client/settings';

/**
 * Inline in <head> before first paint: a visitor who already holds a session
 * never sees the landing page. On `/` with a token in localStorage, go straight
 * to the chat (or to a `returnTo` deep link under /chat). Runs before React
 * mounts, so there is no frame of the landing page before the redirect.
 */
export const HOME_BOOT = `try{if(location.pathname==="/"&&localStorage.getItem("${TOKEN_STORAGE}")){var r=new URLSearchParams(location.search).get("returnTo");location.replace(r&&/^\\/chat(?:\\?|$)/.test(r)?r:"/chat")}}catch(e){}`;
