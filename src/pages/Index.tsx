import { Helmet } from "react-helmet-async";
import MarketingHeader from "@/components/MarketingHeader";
import Hero from "@/components/landing/Hero";
import LogoCloud from "@/components/landing/LogoCloud";
import StatsBar from "@/components/landing/StatsBar";
import FeatureShowcase from "@/components/landing/FeatureShowcase";
import TemplateSampler from "@/components/landing/TemplateSampler";
import CompactPricing from "@/components/landing/CompactPricing";
import FinalCTA from "@/components/landing/FinalCTA";
import Footer from "@/components/landing/Footer";
import AIChatbot from "@/components/AIChatbot";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>AXIVA</title>
        <meta
          name="description"
          content="Speak your brief, build your deck, engage your audience. AXIVA turns one sentence into consulting-grade slides with live polls, word clouds, Q&A, meeting notes, and delivery coaching."
        />
        <link rel="canonical" href="https://axiva.ai/" />
        <meta property="og:title" content="AXIVA" />
        <meta
          property="og:description"
          content="AI builds the deck. Audience votes via QR — polls, word clouds, Q&A. Record meetings, turn them into slides. Brand kit auto-applied. 98 templates. Under 15 seconds."
        />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="prefetch" href="/demo" />
        <link rel="prefetch" href="/create" />
      </Helmet>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
      >
        Skip to content
      </a>

      <MarketingHeader />

      <main id="main-content">
        {/* 1. Hero: headline + brief input + product proof */}
        <Hero />

        {/* 2. Logo cloud: "Powered by" strip (builds credibility) */}
        <LogoCloud />

        {/* 3. Stats bar: key numbers that prove speed/scale */}
        <StatsBar />

        {/* 4. Features: 6 cards with bold color accents */}
        <FeatureShowcase />

        {/* 5. Templates: colorful grid that makes you want to click */}
        <TemplateSampler />

        {/* 6. Pricing: simple free vs pro */}
        <CompactPricing />

        {/* 7. Final CTA: one clear action */}
        <FinalCTA />
      </main>

      <Footer compact />
      <AIChatbot />
    </div>
  );
};

export default Index;
