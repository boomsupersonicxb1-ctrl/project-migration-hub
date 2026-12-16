import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/Squawk3D_by_Runway_Report.html')({
  beforeLoad: () => { throw redirect({ to: '/', replace: true }); },
});
