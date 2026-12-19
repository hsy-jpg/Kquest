import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LEGAL_LAST_UPDATED, LEGAL_OPERATOR_NAME, contactLine } from "@/lib/legal";
import { LOCATION_TERMS_VERSION } from "@/lib/consent";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2">
    <h2 className="text-base font-extrabold">{title}</h2>
    <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </section>
);

const LegalShell = ({ title, children, updated = LEGAL_LAST_UPDATED }: { title: string; children: ReactNode; updated?: string }) => {
  const navigate = useNavigate();
  return (
    <div className="px-5 pt-6 pb-8">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm font-bold text-primary">
        <ArrowLeft size={16} /> Back
      </button>
      <h1 className="mt-4 text-2xl font-extrabold">{title}</h1>
      <p className="mt-1 text-xs text-muted-foreground">Last updated: {updated}</p>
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
        <li><b>Account:</b> an anonymous account is created when you start; if you sign up, your email and password (stored hashed by our auth provider), and a record of which terms you agreed to and when. Used to keep your progress.</li>
        <li><b>Profile & activity:</b> display name, country flag, completed quests, XP, streaks, saved quests, friends, journal posts, comments, likes and group chat messages. Used to run the game and community features.</li>
        <li><b>Quest photos:</b> photos you upload as proof. Used to verify completion. Photos may be checked automatically by an AI image model and reviewed by our staff.</li>
        <li><b>Usage events:</b> which quests you view, start and complete, and button taps. Used for recommendations and aggregate statistics for partner stores.</li>
        <li><b>Preferences:</b> your onboarding answers (mood, activities, region) are stored on your device only.</li>
      </ul>
    </Section>
    <Section title="Location">
      <p>Location is optional and only requested after you choose a "near me" feature and agree to our <a href="/location-terms" className="font-bold text-primary underline">Location-Based Service Terms</a>. Your coordinates are used <b>on your device</b> to sort quests by distance and show how far a quest is. We do not send your location to our servers, store it, or track you in the background. As the Location Information Act requires, we automatically record the fact that location was used (your account, the time and which feature, never the coordinates) and keep that record for 6 months. Partner stores never receive your location. You can turn it off any time in your browser or phone settings and still use the app by choosing a region.</p>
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
      <p>You keep the rights to photos and posts you upload, and you allow us to store and display them in the app to run its features. We have zero tolerance for objectionable content or abusive users: do not upload content that is illegal, hateful, harassing, sexual, violent, or that shows other people without their consent. You can report any post, comment, review, message or profile and block its author from the ⋯ menu. We review reports within 24 hours, remove content that breaks these terms, and may suspend the accounts that posted it.</p>
    </Section>
    <Section title="XP and rewards">
      <p>XP, levels, items and badges have no cash value and cannot be exchanged or transferred.</p>
    </Section>
    <Section title="Changes and contact">
      <p>We may update these terms and will show the new date above. Questions: {contactLine()}.</p>
    </Section>
  </LegalShell>
);

/*
 * Location-Based Service Terms (위치기반서비스 이용약관), required by the Act on the
 * Protection, Use, etc. of Location Information (위치정보법) Art. 18–19 for services
 * that use a person's location. Modeled on the KCC standard terms; have it reviewed.
 */
export const LocationTerms = () => (
  <LegalShell title="Location-Based Service Terms" updated={`December 19, 2026 (v${LOCATION_TERMS_VERSION})`}>
    <Section title="1. Purpose">
      <p>These terms set out how {LEGAL_OPERATOR_NAME} ("we") provides the location-based features of K-Quest and the rights of people who use them, under the Korean Act on the Protection, Use, etc. of Location Information.</p>
    </Section>
    <Section title="2. Features that use your location">
      <ul className="list-disc space-y-1 pl-5">
        <li>Showing quests and events near you ("Near me", "Near You", "Locate" on the map).</li>
        <li>Sorting quests by distance and showing how far each one is.</li>
        <li>Showing your position on the map.</li>
      </ul>
      <p>All of these are optional. You can use K-Quest fully by choosing a region instead.</p>
    </Section>
    <Section title="3. Fees">
      <p>The location features are free. Your mobile carrier may charge for data.</p>
    </Section>
    <Section title="4. How your location is obtained">
      <p>Your device's operating system or browser determines your position (GPS, Wi‑Fi or mobile network) only after you agree to these terms and allow location access. We obtain it only while you use one of the features above, never in the background.</p>
    </Section>
    <Section title="5. Use and retention">
      <p>Your coordinates are used <b>on your device</b> to calculate distances and are kept only in the app's memory until you close it, then discarded. We do not send your location to our servers, store it, or build a location history.</p>
      <p><b>Record of use (위치정보 이용·제공사실 확인자료):</b> each time a feature uses your location, our system automatically records your account, the date and time, and which feature was used. The coordinates are not recorded. We keep these records for 6 months and then delete them, unless another law requires longer.</p>
      <p>When you center the map on your position, the map provider (Google Maps) loads map images for that area, as described in our <a href="/privacy" className="font-bold text-primary underline">Privacy Policy</a>.</p>
    </Section>
    <Section title="6. Sharing with others">
      <p>We do not provide your location to third parties, including partner stores. Partner store visits are confirmed without your location. If we ever need to provide it, we will first tell you who receives it and why, ask for your separate consent, and notify you each time it is provided, as the law requires.</p>
    </Section>
    <Section title="7. Your rights">
      <ul className="list-disc space-y-1 pl-5">
        <li>You can withdraw your consent at any time: Profile → Settings (⚙️) → "Withdraw location consent", or turn off location access in your phone or browser settings.</li>
        <li>You can ask us to stop processing your location temporarily.</li>
        <li>You can ask to see, or to correct, the record of how your location was used, by contacting us at the address below. We will respond without delay.</li>
      </ul>
    </Section>
    <Section title="8. Children">
      <p>Only people aged 14 or older may use K-Quest's location features: you confirm your age when you sign up and when you agree to these terms. We do not offer location features to children under 14, because that would require a legal guardian's consent.</p>
    </Section>
    <Section title="9. Location information manager and contact">
      <p>{LEGAL_OPERATOR_NAME}. Location information manager and contact: {contactLine()}.</p>
    </Section>
    <Section title="10. Disputes">
      <p>Please contact us first. If we cannot resolve your concern, you can apply for mediation to the Korea Communications Commission (Art. 28 of the Act) or the Personal Information Dispute Mediation Committee (www.kopico.go.kr, 1833-6972).</p>
    </Section>
    <Section title="11. Changes">
      <p>If these terms change, we will show the new date above and ask for your agreement again before you use location features.</p>
    </Section>
  </LegalShell>
);
