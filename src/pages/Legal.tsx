import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LEGAL_LAST_UPDATED, LEGAL_OPERATOR_NAME, contactLine } from "@/lib/legal";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2">
    <h2 className="text-base font-extrabold">{title}</h2>
    <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </section>
);

const LegalShell = ({ title, children }: { title: string; children: ReactNode }) => {
  const navigate = useNavigate();
  return (
    <div className="px-5 pt-6 pb-8">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm font-bold text-primary">
        <ArrowLeft size={16} /> Back
      </button>
      <h1 className="mt-4 text-2xl font-extrabold">{title}</h1>
      <p className="mt-1 text-xs text-muted-foreground">Last updated: {LEGAL_LAST_UPDATED}</p>
      <div className="mt-6 space-y-6">{children}</div>
    </div>
  );
};

/*
 * Draft written from what the code actually does (Dec 2026). Have it reviewed
 * before launch, and keep it in sync when data handling changes.
 */
export const PrivacyPolicy = () => (
  <LegalShell title="Privacy Policy">
    <Section title="Who we are">
      <p>{LEGAL_OPERATOR_NAME} ("we") runs the K-Quest app, which helps visitors explore Korea through real-world quests. Questions or requests: {contactLine()}.</p>
    </Section>
    <Section title="What we collect and why">
      <ul className="list-disc space-y-1 pl-5">
        <li><b>Account:</b> an anonymous account is created when you start; if you sign up, your email and password (stored hashed by our auth provider). Used to keep your progress.</li>
        <li><b>Profile & activity:</b> display name, country flag, completed quests, XP, streaks, saved quests, friends, journal posts, comments, likes and group chat messages. Used to run the game and community features.</li>
        <li><b>Quest photos:</b> photos you upload as proof. Used to verify completion. Photos may be checked automatically by an AI image model and reviewed by our staff.</li>
        <li><b>Usage events:</b> which quests you view, start and complete, and button taps. Used for recommendations and aggregate statistics for partner stores.</li>
        <li><b>Preferences:</b> your onboarding answers (mood, activities, region) are stored on your device only.</li>
      </ul>
    </Section>
    <Section title="Location">
      <p>Location is optional and only requested after you choose a "near me" feature. Your coordinates are used <b>on your device</b> to sort quests by distance and show how far a quest is. We do not send your location to our servers, store it, or track you in the background. You can turn it off any time in your browser or phone settings and still use the app by choosing a region.</p>
    </Section>
    <Section title="Who processes your data">
      <ul className="list-disc space-y-1 pl-5">
        <li><b>Supabase</b> (database, authentication and photo storage; servers in the Mumbai, India region).</li>
        <li><b>Vercel</b> (app hosting).</li>
        <li><b>Google</b> (Gemini API to check quest photos; Google Maps to display the map, which receives your IP address when the map loads).</li>
        <li><b>Have I Been Pwned</b> (when you set a password, your browser sends only the first 5 characters of a hash of it to check for known breaches; the password itself never leaves your device).</li>
      </ul>
      <p>Using these services means your data is transferred to and stored outside Korea. We do not sell your personal information.</p>
    </Section>
    <Section title="What others can see">
      <p>Your display name, flag, XP, journal posts and comments are visible to other signed-in travelers. Photos you add to journal posts are public to anyone with the link. Quest proof photos and quest ideas you submit are private: only you and our staff can see them.</p>
    </Section>
    <Section title="How long we keep it">
      <p>We keep your data while your account exists. You can delete your account at any time in Profile → Settings (⚙️) → Delete account. This immediately and permanently deletes your profile, photos, posts and activity. Copies in our providers' backups are removed when those backups expire.</p>
    </Section>
    <Section title="Your rights">
      <p>You can ask to access, correct, delete or stop the processing of your personal information by contacting {contactLine()}. K-Quest is not intended for children under 14.</p>
    </Section>
  </LegalShell>
);

export const TermsOfService = () => (
  <LegalShell title="Terms of Service">
    <Section title="Using K-Quest">
      <p>K-Quest suggests real-world activities in Korea. You take part at your own discretion. Follow local laws, venue rules and staff instructions, respect private property and people's privacy, and ask before photographing people.</p>
    </Section>
    <Section title="Event information">
      <p>Event dates, hours and prices come from official or public sources and can change. Always check the linked official information before you go. We are not responsible for changes made by organizers.</p>
    </Section>
    <Section title="Your content">
      <p>You keep the rights to photos and posts you upload, and you allow us to store and display them in the app to run its features. Do not upload content that is illegal, hateful, or that shows other people without their consent. We may remove such content.</p>
    </Section>
    <Section title="XP and rewards">
      <p>XP, levels, items and badges have no cash value and cannot be exchanged or transferred.</p>
    </Section>
    <Section title="Changes and contact">
      <p>We may update these terms and will show the new date above. Questions: {contactLine()}.</p>
    </Section>
  </LegalShell>
);
