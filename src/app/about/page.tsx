import type { Metadata } from 'next';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'About and licences' };

export default function AboutPage() {
  return (
    <Prose title="About Reelhaven">
      <p>
        Reelhaven is a free place to watch films and series that are meant to be shared. There are no
        accounts and no ads: what you save stays in your own browser.
      </p>
      <h2>Where the films come from</h2>
      <p>Every title on Reelhaven is one of these:</p>
      <ul>
        <li>Public domain, so anyone may show it.</li>
        <li>Released under a Creative Commons licence, such as the Blender Studio open movies (CC BY).</li>
        <li>Licensed to Reelhaven by the people who own it.</li>
      </ul>
      <p>The licence for each title is shown on its page, under Licence.</p>
      <h2>Credits</h2>
      <p>
        Open movies © Blender Foundation, <a href="https://studio.blender.org">studio.blender.org</a>,
        licensed under CC BY. Some film data and images come from{' '}
        <a href="https://www.themoviedb.org">TMDB</a>. This product uses the TMDB API but is not endorsed
        or certified by TMDB.
      </p>
    </Prose>
  );
}
