'use client';

import { openTour } from '@/components/tour';

export function TourButton() {
  return <button type="button" className="btn-secondary print:hidden" onClick={openTour}>Rever o tour guiado</button>;
}
