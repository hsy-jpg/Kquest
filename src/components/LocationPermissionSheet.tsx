import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";
import { hasLocationConsent, recordLocationConsent } from "@/lib/consent";
import { Loader2, MapPin, Navigation, ShieldCheck, Smartphone } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import tigerMap from "@/assets/tiger-poses-clean/tiger-map-clean.webp";
import { useUserLocation } from "@/features/location/userLocation";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a position was obtained. */
  onGranted?: () => void;
  /** Fallback when the traveler does not want to share location. */
  onChooseRegion?: () => void;
};

function deviceHelp(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return "iPhone: Settings → Privacy & Security → Location Services → Safari Websites → While Using. Then reload K-Quest.";
  }
  if (/Android/i.test(ua)) {
    return "Android Chrome: tap the icon left of the address bar → Permissions → Location → Allow. Then reload K-Quest.";
  }
  return "Click the icon left of the address bar, allow Location for this site, then reload the page.";
}

/**
 * Pre-permission sheet: explains why K-Quest wants location *before* the
 * browser's system prompt appears, so travelers know what they agree to and
 * have a clear fallback if they say no.
 */
const LocationPermissionSheet = ({ open, onOpenChange, onGranted, onChooseRegion }: Props) => {
  const { status, request } = useUserLocation();
  const [alreadyAgreed, setAlreadyAgreed] = useState(hasLocationConsent);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (open) {
      setAlreadyAgreed(hasLocationConsent());
      setAgreed(false);
    }
  }, [open]);

  const allow = async () => {
    if (!alreadyAgreed) {
      if (!agreed) return;
      recordLocationConsent();
      setAlreadyAgreed(true);
    }
    const position = await request();
    if (position) {
      onGranted?.();
      onOpenChange(false);
    }
  };

  const chooseRegion = () => {
    onOpenChange(false);
    onChooseRegion?.();
  };

  const denied = status === "denied";
  const unavailable = status === "unavailable";
  const unsupported = status === "unsupported";

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md rounded-t-3xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="relative mx-auto mt-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <img src={tigerMap} alt="" className="h-20 w-20 object-contain" />
          <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
            <MapPin size={16} />
          </span>
        </div>

        {denied ? (
          <>
            <DrawerTitle className="mt-4 text-center text-xl font-extrabold">Location is turned off</DrawerTitle>
            <DrawerDescription className="mt-2 text-center text-sm text-muted-foreground">
              No problem! You can still explore by region. To see quests near you later, turn location back on:
            </DrawerDescription>
            <div className="mt-4 flex gap-3 rounded-2xl bg-muted p-4 text-xs font-semibold leading-relaxed">
              <Smartphone size={18} className="shrink-0 text-primary" />
              <span>{deviceHelp()}</span>
            </div>
          </>
        ) : unavailable || unsupported ? (
          <>
            <DrawerTitle className="mt-4 text-center text-xl font-extrabold">We couldn't find you</DrawerTitle>
            <DrawerDescription className="mt-2 text-center text-sm text-muted-foreground">
              {unsupported
                ? "This browser can't share location. Pick a region instead."
                : "Your device didn't return a location. Check that GPS or Wi‑Fi is on, then try again."}
            </DrawerDescription>
          </>
        ) : (
          <>
            <DrawerTitle className="mt-4 text-center text-xl font-extrabold">Find quests around you</DrawerTitle>
            <DrawerDescription className="mt-2 text-center text-sm text-muted-foreground">
              Share your location to see quests within walking distance.
            </DrawerDescription>
            <ul className="mt-5 space-y-3 text-sm">
              <li className="flex gap-3">
                <Navigation size={18} className="mt-0.5 shrink-0 text-primary" />
                <span><b>Nearby first.</b> Quests are sorted by real distance from you.</span>
              </li>
              <li className="flex gap-3">
                <MapPin size={18} className="mt-0.5 shrink-0 text-primary" />
                <span><b>Only while you use the app.</b> We never track you in the background.</span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" />
                <span><b>Stays on your phone.</b> Distances are calculated on your device; we don't store your location.</span>
              </li>
            </ul>
            {alreadyAgreed ? (
              <p className="mt-4 text-center text-[11px] text-muted-foreground">
                Your phone will ask next. See our{" "}
                <Link to="/location-terms" className="font-bold text-primary underline" onClick={() => onOpenChange(false)}>Location-Based Service Terms</Link>.
              </p>
            ) : (
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-muted/50 p-3 text-xs leading-relaxed">
                <Checkbox checked={agreed} onCheckedChange={(value) => setAgreed(value === true)} className="mt-0.5" aria-label="I am 14 or older and agree to the Location-Based Service Terms" />
                <span>
                  <b>(Required)</b> I am 14 or older and agree to the{" "}
                  <Link to="/location-terms" className="font-bold text-primary underline" onClick={() => onOpenChange(false)}>Location-Based Service Terms</Link>{" "}
                  for using my location. Your phone will ask for permission next.
                </span>
              </label>
            )}
          </>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {!denied && !unsupported && (
            <Button className="h-12 rounded-xl text-base font-extrabold" onClick={allow} disabled={status === "locating" || (!alreadyAgreed && !agreed)}>
              {status === "locating" ? <><Loader2 className="animate-spin" size={18} /> Finding you…</> : unavailable ? "Try again" : "Allow location"}
            </Button>
          )}
          <Button variant={denied || unsupported ? "default" : "ghost"} className="h-11 rounded-xl font-bold" onClick={chooseRegion}>
            {denied || unsupported ? "Choose a region instead" : "Not now — pick a region"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default LocationPermissionSheet;
