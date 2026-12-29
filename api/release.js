import { resolveRelease } from '../lib/release.js';

export default async function handler(req, res) {
  const release = await resolveRelease();
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.status(200).json(release);
}
