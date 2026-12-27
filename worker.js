import { onRequestPost } from './functions/api/contact.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/contact') {
      return request.method === 'POST' ? onRequestPost({ request, env }) : new Response('Method not allowed', { status: 405 });
    }
    return env.ASSETS.fetch(request);
  },
};
