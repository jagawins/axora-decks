/**
 * FinalCTA — Bottom call-to-action section.
 * Strong, clean, one message: start building.
 */

import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function FinalCTA() {
  return (
    <section className="px-4 py-20 sm:py-28">
      <div className="container-wide text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
          Your next presentation starts here
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
          Describe what you need. AI builds the deck. You present with confidence.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Button variant="hero" size="lg" asChild className="h-12 gap-2 px-8 text-base">
            <Link to="/auth?mode=signup&next=%2Fcreate">
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild className="h-12 px-8">
            <Link to="/demo">View sample deck</Link>
          </Button>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Free forever for 3 decks. No credit card.
        </p>
      </div>
    </section>
  );
}
