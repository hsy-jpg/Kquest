import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PersonalizationOnboarding from "./PersonalizationOnboarding";
import { loadPrefs } from "@/lib/personalization";

const PersonalizationGate = ({ ready }: { ready: boolean }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  // Operators (/admin) and store owners (/store-report) never see traveler onboarding.
  const isAdmin = pathname.startsWith("/admin") || pathname.startsWith("/store-report/");

  useEffect(() => {
    if (ready && !isAdmin && !loadPrefs()) setShow(true);
  }, [ready, isAdmin]);

  if (!show || isAdmin) return null;

  return (
    <PersonalizationOnboarding
      onDone={() => {
        setShow(false);
        navigate("/#for-you", { replace: true });
      }}
    />
  );
};

export default PersonalizationGate;
