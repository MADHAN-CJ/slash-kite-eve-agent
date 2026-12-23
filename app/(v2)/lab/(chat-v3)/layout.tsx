import type { ReactNode } from 'react';
import '@/styles/v3/kit.css';
import '@/styles/v3/app.css';
import '@/styles/v3/extra.css';

/** The new chat design (feat/v3-homepage) while it is being built; it replaces /chat's stylesheets once every screen is ported. */
export default function ChatV3LabLayout({ children }: { readonly children: ReactNode }) {
  return children;
}
