import type { Metadata } from 'next';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return (
    <Prose title="Terms of use" updated="27 November 2026">
      <p>By using Reelhaven you agree to these terms. If you don’t agree, please don’t use the site.</p>
      <h2>Using the films</h2>
      <p>
        You may watch any title for personal viewing. Re-using a film elsewhere is allowed only as its own
        licence permits; the licence is listed on each title’s page.
      </p>
      <h2>What you must not do</h2>
      <ul>
        <li>Upload, or ask us to host, material you don’t have the rights to.</li>
        <li>Try to break, overload or get around the security of the site.</li>
        <li>Scrape the site in a way that slows it down for others.</li>
      </ul>
      <h2>No guarantees</h2>
      <p>
        Reelhaven is provided as it is. Titles can be added or removed at any time, and we can’t promise
        the site will always be available.
      </p>
      <h2>Changes</h2>
      <p>We may update these terms. The date at the top shows when they last changed.</p>
    </Prose>
  );
}
