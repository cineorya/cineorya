import { ViewTransition } from 'react';

// template.tsx is re-keyed on every navigation (unlike layout.tsx), so this
// ViewTransition gets a real exit/enter pair on each route change. The
// `.page` animation lives in globals.css; browsers without the View
// Transitions API just render the new page instantly.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
