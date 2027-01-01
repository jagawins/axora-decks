import { Link } from "react-router-dom";
import axivaWordmarkDark from "@/assets/axiva-wordmark-dark.svg";
import axivaWordmarkLight from "@/assets/axiva-wordmark.svg";
import { useTheme } from "@/contexts/ThemeContext";

interface FooterProps {
  compact?: boolean;
}

const compactLinks = [
  ["Features", "/features"],
  ["Pricing", "/pricing"],
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
] as const;

const Footer = ({ compact = false }: FooterProps) => {
  const { theme } = useTheme();
  const axivaWordmark = theme === "light" ? axivaWordmarkLight : axivaWordmarkDark;

  if (compact) {
    return (
      <footer className="border-t border-white/[0.04] py-10 pb-safe">
        <div className="container-wide px-4">
          {/* Tetris-style modular footer grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {/* Logo block */}
            <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4 flex flex-col justify-between">
              <img src={axivaWordmark} alt="AXIVA" className="h-5 w-auto" />
              <p className="text-[10px] text-muted-foreground/50 mt-3">AI presentation platform</p>
            </div>
            {/* Links block */}
            <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
              <nav aria-label="Footer" className="flex flex-col gap-2">
                {compactLinks.slice(0, 4).map(([label, to]) => (
                  <Link key={to} to={to} className="text-xs text-muted-foreground hover:text-accent transition-colors">
                    {label}
                  </Link>
                ))}
              </nav>
            </div>
            {/* CTA block */}
            <div className="rounded-xl border border-accent/20 bg-accent/[0.05] p-4 flex flex-col justify-center items-center text-center">
              <p className="text-xs font-semibold mb-2">Start free</p>
              <Link
                to="/auth?mode=signup&next=%2Fcreate"
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-accent/90 transition-colors"
              >
                Create a deck →
              </Link>
            </div>
            {/* Social block */}
            <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
              <p className="text-[10px] font-semibold text-muted-foreground mb-2">Follow</p>
              <div className="flex flex-col gap-2">
                {[
                  ["X / Twitter", "https://x.com/inaxiva"],
                  ["LinkedIn", "https://www.linkedin.com/company/111021149/"],
                  ["Substack", "https://axiva.substack.com"],
                ].map(([label, href]) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-accent transition-colors">
                    {label}
                  </a>
                ))}
              </div>
            </div>
          </div>
          {/* Bottom bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/[0.04]">
            <p className="text-[10px] text-muted-foreground/40">© 2025-27 AXIVA. All rights reserved.</p>
            <div className="flex gap-4">
              {compactLinks.slice(4).map(([label, to]) => (
                <Link key={to} to={to} className="text-[10px] text-muted-foreground/40 hover:text-muted-foreground">
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-border py-12 md:py-16 pb-safe">
      <div className="container-wide">
        {/* 4-Column Grid - stacks on mobile */}
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {/* Column 1: Product */}
          <div>
            <h3 className="text-sm font-semibold mb-4">Product</h3>
            <ul className="space-y-3">
              <li>
                <Link to="/ai-deck-generator" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  AI Deck Generator
                </Link>
              </li>
              <li>
                <Link to="/gamma-alternative" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Gamma Alternative
                </Link>
              </li>
              <li>
                <Link to="/powerpoint-ai" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  PowerPoint AI
                </Link>
              </li>
              <li>
                <Link to="/features" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Features
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Compare */}
          <div>
            <h3 className="text-sm font-semibold mb-4">Compare</h3>
            <ul className="space-y-3">
              <li>
                <Link to="/gamma-alternative" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  AXIVA vs Gamma
                </Link>
              </li>
              <li>
                <Link to="/gamma-alternative" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Gamma AI Alternative
                </Link>
              </li>
              <li>
                <Link to="/powerpoint-ai" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  PowerPoint AI Generator
                </Link>
              </li>
              <li>
                <Link to="/ai-deck-generator" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  AI Slide Generator
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Resources */}
          <div>
            <h3 className="text-sm font-semibold mb-4">Resources</h3>
            <ul className="space-y-3">
              <li>
                <Link to="/templates" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Templates
                </Link>
              </li>
              <li>
                <Link to="/demo" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Live Demo
                </Link>
              </li>
              <li>
                <Link to="/all-hands" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  All-Hands Meetings
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/blog" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Blog
                </Link>
              </li>
              <li>
                <Link to="/roadmap" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Roadmap
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Company */}
          <div>
            <h3 className="text-sm font-semibold mb-4">Company</h3>
            <ul className="space-y-3">
              <li>
                <Link to="/about" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-sm text-muted-foreground hover:text-accent transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Founder Signature */}
        <div className="border-t border-border/40 pt-8 mb-8">
          <p className="text-sm text-center text-muted-foreground">
            Built by{" "}
            <Link to="/about" className="text-accent hover:underline font-medium">
              Jag Mariappan
            </Link>{" "}
, Founder of AXIVA
          </p>
        </div>

        {/* Bottom Bar - stacks on mobile */}
        <div className="flex flex-col items-center gap-4 md:flex-row md:justify-between md:gap-6">
          {/* Logo */}
          <div className="flex items-center">
            <img src={axivaWordmark} alt="AXIVA" className="h-5 sm:h-6 w-auto" />
          </div>

          {/* Micro-copy */}
          <p className="text-xs sm:text-sm text-muted-foreground text-center max-w-md order-3 md:order-2">
            AXIVA is an AI deck generator built for executives who need structured, presentation-ready slides.
          </p>

          {/* Copyright */}
          <p className="text-xs sm:text-sm text-muted-foreground order-2 md:order-3">
            © 2025-26 AXIVA. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
