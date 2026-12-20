import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy" };
export default function PrivacyPage() {
  return (
    <article className="panel prose-panel stack">
      <h1>Privacy</h1>
      <p>
        The dashboard reads public showcase data from Enka.Network using the UID
        you enter. It has no sign-in, user database, or analytics.
      </p>
      <h2>Showcase lookups</h2>
      <p>
        The server temporarily caches public showcase responses for the duration
        Enka specifies. The lookup service also keeps short-lived, hashed
        IP-based counters to limit requests.
      </p>
      <h2>Your browser data</h2>
      <p>
        Saved teams, themes, the merged roster, local 3D models, and imported
        GOOD inventory stay in browser storage. Team discovery and damage
        calculations run in your browser. You can download your roster and teams
        as JSON or clear this site’s storage to remove local copies.
      </p>
      <h2>Optional plan assistant</h2>
      <p>
        Local guidance works without sending your plan. If you enable remote
        answers and submit a question, our server and OpenAI process your
        question and selected plan summaries (character names, roles, equipment
        names, energy and estimated damage). Do not include personal
        information. The dashboard does not save conversations. The provider may
        retain operational logs. Raw GOOD files are never submitted by the
        assistant.
      </p>
      <h2>External data and images</h2>
      <p>
        Enka.Network serves game images. GitHub hosts the public catalog and
        descriptions the browser loads. Loading those resources makes a request
        to their hosts.
      </p>
    </article>
  );
}
