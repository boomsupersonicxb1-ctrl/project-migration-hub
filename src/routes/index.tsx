import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const FlightTracker = lazy(() => import("@/components/FlightTracker"));
const description = "Interactive 3D globe tracking aircraft squawking 7700 emergency or 7600 radio failure, with flight trails, diversion arcs and radar rings.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Squawk3D by Runway Report" },
    { name: "description", content: description },
    { property: "og:title", content: "Squawk3D by Runway Report" },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  return (
    <ClientOnly fallback={<LoadingMap />}>
      <Suspense fallback={<LoadingMap />}><FlightTracker /></Suspense>
    </ClientOnly>
  );
}

function LoadingMap() {
  return <div className="fixed inset-0 flex items-center justify-center bg-night text-ink">Connecting to Squawk3D…</div>;
}
