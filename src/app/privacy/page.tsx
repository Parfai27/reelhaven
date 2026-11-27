import type { Metadata } from 'next';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <Prose title="Privacy" updated="27 November 2026">
      <p>Reelhaven has no accounts, so we don’t ask for your name, email address or password.</p>
      <h2>What stays in your browser</h2>
      <ul>
        <li>My List: the titles you save.</li>
        <li>Continue watching: where you stopped in each title.</li>
        <li>Your theme choice: light, dark or matching your device.</li>
      </ul>
      <p>
        These are kept in your browser’s local storage and are never sent to us. Clearing your browser data
        removes them. When you share your list, the link contains only the title numbers.
      </p>
      <h2>Trailers</h2>
      <p>
        Trailers play from YouTube in privacy-enhanced mode and load only when you press Trailer. YouTube’s
        own privacy policy applies to them.
      </p>
      <h2>Server logs</h2>
      <p>Like most websites, our hosting provider keeps short-lived technical logs, such as IP addresses, to keep the site running and secure.</p>
    </Prose>
  );
}
