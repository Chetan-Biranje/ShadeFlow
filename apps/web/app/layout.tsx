import type { ReactNode } from 'react';
import '@xyflow/react/dist/style.css';
import './styles.css';

export const metadata = { title: 'ShadeFlow', description: 'Connect. Automate. Build.' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
