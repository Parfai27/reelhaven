import type { Metadata } from 'next';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'About and licences' };

export default function AboutPage() {
  return (
    <Prose title="About Reelhaven">
      <p>
        Reelhaven follows feature films, series, anime and cartoons: what’s trending, what’s new this week and when the next
        episode airs. There are no accounts: what you save stays in your own browser.
      </p>
      <h2>What’s on Reelhaven</h2>
      <ul>
        <li>Feature films of 40 minutes or more.</li>
        <li>Full-length series, anime and cartoons.</li>
        <li>No short films, documentaries, concert films, talk shows, news or reality TV.</li>
      </ul>
      <h2>Where the streams come from</h2>
      <p>A title has a Play button only when Reelhaven may show it. Every stream is one of these:</p>
      <ul>
        <li>An official upload by the film’s studio, distributor or creator, such as their own YouTube channel.</li>
        <li>Licensed to Reelhaven by the people who own it.</li>
        <li>Public domain, so anyone may show it.</li>
      </ul>
      <p>The licence for each stream is shown on its title’s page.</p>
      <h2>Credits</h2>
      <p>
        Film and TV data and images come from <a href="https://www.themoviedb.org">TMDB</a>. This product uses the TMDB
        API but is not endorsed or certified by TMDB.
      </p>
    </Prose>
  );
}
