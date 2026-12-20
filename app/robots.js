import { SITE, abs } from '@/lib/site';

export default function robots() {
  if (!SITE.prod) return { rules: { userAgent: '*', disallow: '/' } }; // staging and previews stay out of search
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/', '/scoring/'] }, sitemap: abs('/sitemap.xml') };
}
