'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** "Ajuda" no rodapé do menu lateral (boia salva-vidas), acima de "Recolher menu". */
export function HelpLink() {
  const path = usePathname();
  return (
    <Link href="/ajuda" className="nav-link" title="Ajuda" aria-current={path === '/ajuda' ? 'page' : undefined}>
      <svg className="mr-3 size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" />
      </svg>
      <span className="nav-label">Ajuda</span>
    </Link>
  );
}
