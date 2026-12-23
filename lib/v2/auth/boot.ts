import { TOKEN_STORAGE } from '@/lib/client/settings';
import { SIGN_IN, SIGN_UP } from './routes';

/**
 * Inline in <head> before first paint: a visitor who already holds a session never sees the sign-in or
 * sign-up page. They go straight to the chat (or to a `returnTo` deep link under /chat).
 */
export const AUTH_BOOT = `try{if((location.pathname==="${SIGN_IN}"||location.pathname==="${SIGN_UP}")&&localStorage.getItem("${TOKEN_STORAGE}")){var r=new URLSearchParams(location.search).get("returnTo");location.replace(r&&/^\\/chat(?:\\?|$)/.test(r)?r:"/chat")}}catch(e){}`;
