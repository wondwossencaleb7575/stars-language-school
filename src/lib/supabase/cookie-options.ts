/**
 * Session cookie settings shared by the proxy and the server client.
 *
 * HttpOnly: page scripts can never read the session tokens (an XSS bug could not
 * steal them). That works because every authenticated read and write in this
 * app happens on the server (Server Components, Server Actions, Route Handlers);
 * the browser client is only for public, anonymous data.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
