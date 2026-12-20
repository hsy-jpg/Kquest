import { useSyncExternalStore } from "react";
import { hasLocationConsent } from "@/lib/consent";

/**
 * One shared, in-memory location state for the whole app.
 *
 * Privacy: coordinates are kept only in memory for this session and are used
 * on the device to measure distances. They are never written to storage or
 * sent to K-Quest servers. Only the fact of use (who, when, which feature) is
 * logged, as the Location Information Act requires.
 */
export type LocationStatus =
  | "unknown" // not checked yet
  | "prompt" // the browser will ask when we request it
  | "locating"
  | "granted"
  | "denied"
  | "unavailable" // permission ok but the device could not get a fix (timeout, no GPS)
  | "unsupported";

export type Coordinates = { latitude: number; longitude: number };

export type LocationState = {
  status: LocationStatus;
  position: Coordinates | null;
};

let state: LocationState = { status: "unknown", position: null };
const listeners = new Set<() => void>();
let permissionWatched = false;

function setState(next: Partial<LocationState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void checkPermission();
  return () => listeners.delete(listener);
}

/** Reads the permission without prompting, where the Permissions API exists (not on older iOS Safari). */
export async function checkPermission(): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    if (state.status !== "unsupported") setState({ status: "unsupported" });
    return;
  }
  if (permissionWatched || !navigator.permissions?.query) return;
  permissionWatched = true;
  try {
    const permission = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    const apply = () => {
      if (permission.state === "denied") setState({ status: "denied", position: null });
      else if (permission.state === "granted") {
        // Only use an existing OS permission once the traveler agreed to the Location-Based Service Terms.
        if (!state.position && state.status !== "locating" && hasLocationConsent()) void requestLocation();
        else if (!state.position && state.status === "unknown") setState({ status: "prompt" });
      } else if (state.status === "unknown") setState({ status: "prompt" });
    };
    apply();
    permission.onchange = apply;
  } catch {
    // Some browsers reject the geolocation permission name; we'll learn the state on request.
  }
}

/** Records the use (no coordinates) for 위치정보법 Art. 16(2); loaded lazily so tests and boot stay light. */
function logUse(feature: "NEARBY_QUESTS" | "MAP_LOCATE") {
  return import("./locationUsageLog").then((m) => m.logLocationUse(feature)).catch(() => undefined);
}

/** Asks the browser for the current position. Call only after the user tapped "Allow". */
export function requestLocation(): Promise<Coordinates | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    setState({ status: "unsupported" });
    return Promise.resolve(null);
  }
  setState({ status: "locating" });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = { latitude: coords.latitude, longitude: coords.longitude };
        setState({ status: "granted", position });
        void logUse("NEARBY_QUESTS");
        resolve(position);
      },
      (error) => {
        setState({ status: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable", position: null });
        resolve(null);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  });
}

export function useUserLocation(): LocationState & { request: () => Promise<Coordinates | null> } {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state);
  return { ...snapshot, request: requestLocation };
}

export function distanceKm(from: Coordinates, latitude: number, longitude: number): number {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(latitude - from.latitude);
  const dLon = radians(longitude - from.longitude);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(from.latitude)) * Math.cos(radians(latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round(km * 1000 / 50) * 50)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Drops the in-memory position, e.g. after location consent is withdrawn. */
export function forgetLocation() {
  setState({ status: state.status === "unsupported" ? "unsupported" : "prompt", position: null });
}

/** Test helper. */
export function __resetLocationForTests() {
  state = { status: "unknown", position: null };
  permissionWatched = false;
}
