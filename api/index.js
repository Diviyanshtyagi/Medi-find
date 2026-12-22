import { createApp } from '../server/app.js';

const app = createApp({ io: null, autoConnectDb: true });

export default function handler(req, res) {
  if (req.url && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
  }
  return app(req, res);
}
