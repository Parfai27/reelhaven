import type { Metadata } from 'next';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'Copyright and takedowns' };

const contact = process.env.NEXT_PUBLIC_DMCA_EMAIL;

export default function DmcaPage() {
  return (
    <Prose title="Copyright and takedowns" updated="27 November 2026">
      <p>
        We only show films that are public domain, openly licensed or licensed to us. If you believe a title
        on Reelhaven infringes your copyright, tell us and we will review it quickly.
      </p>
      <h2>What to include</h2>
      <ul>
        <li>The link to the title on Reelhaven.</li>
        <li>The work you own and proof that you own it, or are authorised to act for the owner.</li>
        <li>Your contact details.</li>
        <li>A statement that the information is accurate and that you believe the use isn’t authorised.</li>
      </ul>
      <h2>Where to send it</h2>
      <p>
        {contact ? (
          <>
            Email <a href={`mailto:${contact}`}>{contact}</a>.
          </>
        ) : (
          'A takedown contact address will be listed here.'
        )}{' '}
        We remove titles while a claim is reviewed.
      </p>
    </Prose>
  );
}
