<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application rules
- Keep the source Squawk3D tracker in `src/components/FlightTracker.tsx`, lazy-loaded behind ClientOnly, because MapLibre and Three.js require browser rendering.
- Keep flight normalization and geographic calculations in `src/lib`, reference dictionaries in `src/data`, and aircraft rendering in `src/three` to preserve the source separation.
- Use the existing ADS-B lol and OpenFreeMap providers, with explicit demo fallback; this app has no accounts or persisted application data.
- Preserve the target TanStack package versions during source imports to maintain platform compatibility.
- Serve MapLibre's package worker from `public/maplibre-worker.mjs` because bundled worker URLs are unreliable in preview; refresh it if MapLibre changes.
- Use MapLibre's `globe` projection with its native Mercator transition, initial pitch 55 and maxZoom 18; no automatic rotation or standalone Three.js Earth.
- Render the original aircraft in GPS-origin-relative coordinates and blend MapLibre's globe/Mercator matrices on the CPU to keep runway-scale models aligned without float32 jitter.
- Keep airport styling in `src/three/airportStyle.ts` on real aeroway/building vector geometry; decorative light treatments are not operational airport charts.
- Measure the unchanged flight card to reserve bottom camera space; selection and explicit Follow must keep aircraft above it.
- Fetch the two fixed public emergency feeds through `flights.functions.ts` to avoid provider browser-origin restrictions without exposing arbitrary proxy URLs.

- Keep GLB selection in src/data/aircraftModels.ts and simulated ARFF routing/rendering in src/lib/arff.ts and src/three/arff.ts; preserve imported textures and dispatch only ground incidents.

- Keep the existing squawk HTTP endpoint in src/routes/api.squawk.ts so TanStack discovers it; src/src/routes is not a route directory.
