/**
 * LogoCloud — Social proof logos below the hero.
 * Shows where AXIVA is used/integrated, not customer logos
 * (we don't have permission for those yet).
 */

import { motion } from "framer-motion";

const LOGOS = [
  { name: "Claude", svg: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5"><path d="M16.1 11.2c.2-.6.3-1.2.3-1.9 0-3.3-2.7-6-6-6s-6 2.7-6 6c0 1.8.8 3.4 2 4.5L4 19.3c-.2.5.2 1 .7 1h5.6c.4 0 .7-.2.8-.5l1.3-3.5c.5.1 1 .2 1.6.2 3.3 0 6-2.7 6-6 0-1.3-.4-2.5-1.1-3.5l-2.8 4.2z"/></svg>
  )},
  { name: "OpenAI", svg: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5"><path d="M22.282 9.821a5.985 5.985 0 00-.516-4.91 6.046 6.046 0 00-6.51-2.9A6.065 6.065 0 0011.584.292a6.046 6.046 0 00-5.773 4.206 5.985 5.985 0 00-3.991 2.9 6.046 6.046 0 00.743 7.097 5.98 5.98 0 00.51 4.911 6.051 6.051 0 006.515 2.9A5.985 5.985 0 0013.584 24a6.051 6.051 0 005.773-4.206 5.985 5.985 0 003.997-2.9 6.056 6.056 0 00-1.072-7.073z"/></svg>
  )},
  { name: "PowerPoint", svg: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5"><path d="M13.5 2H4v20h16V8.5L13.5 2zM13 3.5L18.5 9H13V3.5zM18 20H6V4h5v7h7v9z"/><path d="M9.5 12H8v6h1.5v-2h1a2 2 0 002-2 2 2 0 00-2-2zm0 2.5v-1h1a.5.5 0 010 1h-1z"/></svg>
  )},
  { name: "Supabase", svg: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5"><path d="M13.5 21.75c-.32.4-.95.08-.9-.46l.65-7.79H3.4c-.7 0-1.08-.83-.62-1.37L10.5 2.25c.32-.4.95-.08.9.46l-.65 7.79h9.85c.7 0 1.08.83.62 1.37L13.5 21.75z"/></svg>
  )},
  { name: "PDF Export", svg: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4zm-3.5 9.5a1.5 1.5 0 010 3H8v1.5H6.5V12H9.5a1.5 1.5 0 010 3zm4.5 0h3v1.5h-3v3h-1.5V12H15v1.5z"/></svg>
  )},
];

export default function LogoCloud() {
  return (
    <section className="border-b border-border/30 px-4 py-6">
      <div className="container-wide">
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground/60">
            Powered by
          </p>
          {LOGOS.map((logo, i) => (
            <motion.div
              key={logo.name}
              className="flex items-center gap-2 text-muted-foreground/40 transition-colors hover:text-muted-foreground/70"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.6 + i * 0.1 }}
            >
              {logo.svg}
              <span className="text-sm font-medium">{logo.name}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
