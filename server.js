/**
 * Serves the built client (client/dist) on fly.io.
 *
 * The app fetches tournament data straight from pokedata in the browser, and
 * history and card data are static files in client/dist, so the server only
 * serves files and falls back to index.html for client-side routes.
 */
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distFolder = path.join(__dirname, 'client/dist');
const port = process.env.PORT || 5001;

const app = express();

app.set('trust proxy', true);

app.use((req, res, next) => {
  const host = req.headers.host ?? '';
  if (host.startsWith('www.')) {
    return res.redirect(
      301,
      `${req.protocol}://${host.slice(4)}${req.originalUrl}`,
    );
  }
  next();
});

app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  });
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(express.static(distFolder));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distFolder, 'index.html'));
});

app.listen(port, () => {
  console.log(`Serving ${distFolder} on port ${port}`);
});
