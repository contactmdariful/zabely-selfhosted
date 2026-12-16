import { Link } from 'react-router-dom';
import { LayoutTemplate } from 'lucide-react';

/** Marks an order that was placed on a landing page, and which one (links to the landing pages' performance). */
export default function LandingBadge({ slug, className = '' }: { slug?: string | null; className?: string }) {
  if (!slug) return null;
  return (
    <Link to="/admin/landing-pages/performance" title={`Placed on the landing page /lp/${slug}`} onClick={(e) => e.stopPropagation()} data-testid="order-landing-badge"
      className={`inline-flex items-center gap-1 rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300 ${className}`}>
      <LayoutTemplate className="h-3 w-3" aria-hidden />Landing: {slug}
    </Link>
  );
}
