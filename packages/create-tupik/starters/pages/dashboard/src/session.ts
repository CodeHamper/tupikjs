/** DEMO ONLY: the cookie the demo sign-in sets. A real app sets its own session id, HttpOnly and Secure, and looks it up. */
export const SESSION_COOKIE = 'session';
export const DEMO_SESSION = 'demo';

export const SIGN_IN_COOKIE = `${SESSION_COOKIE}=${DEMO_SESSION}; Path=/; HttpOnly; SameSite=Lax`;
export const SIGN_OUT_COOKIE = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
