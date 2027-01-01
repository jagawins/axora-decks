import { motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SeoHead from "@/components/SeoHead";
import "./how-it-works-explainer.css";

const TOTAL_SCENES = 9;
const SCENE_DURATION_MS = 5000;

const WORD_CLOUD = [
  { word: "growth", size: 32, delay: "0.2s", opacity: 1 },
  { word: "market", size: 26, delay: "0.4s", opacity: 0.8 },
  { word: "risk", size: 22, delay: "0.6s", opacity: 0.7 },
  { word: "timing", size: 19, delay: "0.8s", opacity: 0.65 },
  { word: "budget", size: 17, delay: "1s", opacity: 0.6 },
  { word: "execution", size: 16, delay: "1.2s", opacity: 0.55 },
  { word: "talent", size: 18, delay: "1.4s", opacity: 0.6 },
  { word: "regulatory", size: 14, delay: "1.6s", opacity: 0.5 },
  { word: "competition", size: 15, delay: "1.8s", opacity: 0.5 },
  { word: "hiring", size: 13, delay: "2s", opacity: 0.45 },
];

const QA_ITEMS = [
  { votes: 7, text: "What is the timeline for Phase 2?", delay: "0.3s" },
  { votes: 5, text: "How does this compare to last quarter?", delay: "0.6s" },
  { votes: 3, text: "Will the team expand for this?", delay: "0.9s" },
];

const WAVE_BARS = Array.from({ length: 15 }, (_, i) => `${(i * 0.1).toFixed(1)}s`);

export default function HowItWorks() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(0);

  const next = useCallback(() => {
    setCurrent((prev) => (prev < TOTAL_SCENES - 1 ? prev + 1 : 0));
  }, []);

  const prev = useCallback(() => {
    setCurrent((c) => (c > 0 ? c - 1 : c));
  }, []);

  const togglePause = useCallback(() => {
    setPaused((p) => !p);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(next, SCENE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [paused, current, next]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        prev();
      } else if (e.key === "p" || e.key === "P") {
        togglePause();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, prev, togglePause]);

  const sceneClass = (index: number) => {
    if (index === current) return "explainer-scene active";
    if (index < current) return "explainer-scene exit";
    return "explainer-scene";
  };

  return (
    <>
      <SeoHead
        title="AXIVA — How It Works"
        description="One sentence. Full deck. Live audience. See how AXIVA creates presentations, engages audiences live, and turns meetings into decks."
        canonicalPath="/how-it-works"
        keywords="how to create presentations, AI presentation generator, executive deck workflow, presentation software"
      />

      <main
        className="explainer-root"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) touchStartX.current = touch.clientX;
        }}
        onTouchEnd={(e) => {
          const touch = e.changedTouches[0];
          if (!touch) return;
          const diff = touch.clientX - touchStartX.current;
          if (Math.abs(diff) > 50) {
            if (diff < 0) next();
            else prev();
          }
        }}
      >
        <div className="explainer-stage" id="stage">
          {/* Scene 1: Intro */}
          <section className={sceneClass(0)} data-scene="0" aria-hidden={current !== 0}>
            <div className="explainer-badge" style={{ background: "#3b82f620", color: "var(--ex-accent)" }}>
              How AXIVA works
            </div>
            <h1>
              One sentence.<br />Full deck.<br />Live audience.
            </h1>
            <p className="explainer-sub">
              The AI presentation platform that creates, engages, and follows up — in one tool.
            </p>
          </section>

          {/* Scene 2: Type your brief */}
          <section className={sceneClass(1)} data-scene="1" aria-hidden={current !== 1}>
            <div className="explainer-badge" style={{ background: "#7c3aed20", color: "var(--ex-purple)" }}>
              Step 1
            </div>
            <h2>Describe what you need</h2>
            <p className="explainer-sub">
              Type a sentence or speak it aloud. AI understands your intent.
            </p>
            <div className="explainer-mock-input">
              <div className="cursor" />
              <div className="typed">Board update on Q4 results and next year plan</div>
            </div>
          </section>

          {/* Scene 3: AI builds the deck */}
          <section className={sceneClass(2)} data-scene="2" aria-hidden={current !== 2}>
            <div className="explainer-badge" style={{ background: "#7c3aed20", color: "var(--ex-purple)" }}>
              Step 2
            </div>
            <h2>AI builds the deck</h2>
            <p className="explainer-sub">
              Answer-first structure. Action titles. Evidence slides. Under 15 seconds.
            </p>
            <div className="explainer-mock-deck">
              <div className="explainer-mock-slide" style={{ background: "linear-gradient(135deg,#1e1b4b,#312e81)" }}>
                <div className="line title" style={{ background: "#818cf8" }} />
                <div className="line" style={{ background: "#818cf850", width: "60%" }} />
                <div className="line short" style={{ background: "#818cf830" }} />
              </div>
              <div className="explainer-mock-slide" style={{ background: "linear-gradient(135deg,#0f172a,#1e293b)" }}>
                <div className="line title" style={{ background: "#38bdf8" }} />
                <div className="line" style={{ background: "#38bdf850", width: "80%" }} />
                <div className="line" style={{ background: "#38bdf830", width: "65%" }} />
                <div className="line short" style={{ background: "#38bdf820" }} />
              </div>
              <div className="explainer-mock-slide" style={{ background: "linear-gradient(135deg,#064e3b,#065f46)" }}>
                <div className="line title" style={{ background: "#34d399" }} />
                <div className="line" style={{ background: "#34d39950", width: "70%" }} />
                <div className="line short" style={{ background: "#34d39930" }} />
              </div>
            </div>
          </section>

          {/* Scene 4: Live polls */}
          <section className={sceneClass(3)} data-scene="3" aria-hidden={current !== 3}>
            <div className="explainer-badge" style={{ background: "#3b82f620", color: "var(--ex-accent)" }}>
              Engage
            </div>
            <h2>Audience votes live</h2>
            <p className="explainer-sub">
              QR code on screen. Phone to vote. No app needed. Results update in real time.
            </p>
            <div className="explainer-mock-poll">
              <div className="explainer-poll-bar">
                <div className="fill" style={{ width: "68%", background: "#3b82f620" }} />
                <span>Approve EU expansion</span>
                <span className="pct">68%</span>
              </div>
              <div className="explainer-poll-bar">
                <div className="fill" style={{ width: "22%", background: "#3b82f610" }} />
                <span>Delay to Q3</span>
                <span className="pct">22%</span>
              </div>
              <div className="explainer-poll-bar">
                <div className="fill" style={{ width: "10%", background: "#3b82f608" }} />
                <span>Need more data</span>
                <span className="pct">10%</span>
              </div>
            </div>
          </section>

          {/* Scene 5: Word Cloud */}
          <section className={sceneClass(4)} data-scene="4" aria-hidden={current !== 4}>
            <div className="explainer-badge" style={{ background: "#8b5cf620", color: "#8b5cf6" }}>
              Engage
            </div>
            <h2>Word clouds from the room</h2>
            <p className="explainer-sub">
              Audience types a word. The cloud builds live. The biggest concern rises to the top.
            </p>
            <div className="explainer-mock-cloud">
              {WORD_CLOUD.map((item) => (
                <span
                  key={item.word}
                  style={{ fontSize: `${item.size}px`, animationDelay: item.delay, opacity: item.opacity }}
                >
                  {item.word}
                </span>
              ))}
            </div>
          </section>

          {/* Scene 6: Q&A */}
          <section className={sceneClass(5)} data-scene="5" aria-hidden={current !== 5}>
            <div className="explainer-badge" style={{ background: "#ec489920", color: "var(--ex-pink)" }}>
              Engage
            </div>
            <h2>Q&amp;A with upvotes</h2>
            <p className="explainer-sub">
              Audience submits questions. Top-voted rise. No more awkward silence.
            </p>
            <div className="explainer-mock-qa">
              {QA_ITEMS.map((item) => (
                <div key={item.text} className="explainer-qa-item" style={{ animationDelay: item.delay }}>
                  <div className="explainer-qa-vote">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <path d="M18 15l-6-6-6 6" />
                    </svg>
                    {item.votes}
                  </div>
                  <div className="explainer-qa-text">{item.text}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Scene 7: Meeting Notes */}
          <section className={sceneClass(6)} data-scene="6" aria-hidden={current !== 6}>
            <div className="explainer-badge" style={{ background: "#06b6d420", color: "var(--ex-cyan)" }}>
              Capture
            </div>
            <h2>Meeting notes to deck</h2>
            <p className="explainer-sub">
              Record any meeting. AI transcribes and summarizes. Create a deck in one click.
            </p>
            <div className="explainer-mock-meeting">
              <div className="explainer-meeting-wave">
                {WAVE_BARS.map((delay) => (
                  <div key={delay} style={{ animationDelay: delay }} />
                ))}
              </div>
              <div className="explainer-summary-line">
                <div className="dot" style={{ background: "var(--ex-green)" }} />
                <span className="label">Decision</span>
                <span>Approve Q1 budget increase</span>
              </div>
              <div className="explainer-summary-line">
                <div className="dot" style={{ background: "var(--ex-orange)" }} />
                <span className="label">Action</span>
                <span>Sarah to draft revised timeline by Friday</span>
              </div>
              <div className="explainer-summary-line">
                <div className="dot" style={{ background: "var(--ex-cyan)" }} />
                <span className="label">Follow-up</span>
                <span>Reconvene in 2 weeks with updated numbers</span>
              </div>
            </div>
          </section>

          {/* Scene 8: Brand Kit */}
          <section className={sceneClass(7)} data-scene="7" aria-hidden={current !== 7}>
            <div className="explainer-badge" style={{ background: "#f43f5e20", color: "#f43f5e" }}>
              Customize
            </div>
            <h2>Your brand, every deck</h2>
            <p className="explainer-sub">
              Upload your logo. Set your colors and fonts. AI applies them automatically.
            </p>
            <div className="explainer-mock-brand">
              <div className="explainer-brand-logo" aria-hidden="true">🏢</div>
              <div>
                <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.4rem" }}>Acme Corp</div>
                <div className="explainer-brand-colors">
                  <div style={{ background: "#3b82f6" }} />
                  <div style={{ background: "#1e293b" }} />
                  <div style={{ background: "#f59e0b" }} />
                  <div style={{ background: "#f0f0f5" }} />
                </div>
              </div>
            </div>
            <p className="explainer-sub" style={{ marginTop: "1.5rem", fontSize: "0.8rem" }}>
              Logo placement · Custom fonts · Applied to every AI-generated slide
            </p>
          </section>

          {/* Scene 9: Animated Logo + CTA */}
          <section className={sceneClass(8)} data-scene="8" aria-hidden={current !== 8}>
            <div className="explainer-logo-reveal">
              <svg viewBox="0 0 200 48" className="explainer-logo-svg" role="img" aria-label="AXIVA">
                <defs>
                  <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="50%" stopColor="#7c3aed" />
                    <stop offset="100%" stopColor="#3b82f6" />
                  </linearGradient>
                </defs>
                <text
                  x="100"
                  y="38"
                  textAnchor="middle"
                  fontFamily="Inter,system-ui,sans-serif"
                  fontWeight="800"
                  fontSize="44"
                  fill="url(#logoGrad)"
                  className="explainer-logo-text"
                >
                  AXIVA
                </text>
              </svg>
              <div className="explainer-logo-glow" />
            </div>

            <p className="explainer-sub" style={{ marginTop: "1.5rem", fontSize: "1rem", color: "var(--ex-fg)", fontWeight: 500 }}>
              Create. Engage. Present.
            </p>
            <p className="explainer-sub" style={{ marginTop: "0.5rem" }}>
              Free forever for 3 decks. No credit card.
            </p>

            <div className="explainer-cta-buttons">
              <Link to="/auth?mode=signup&next=%2Fcreate" className="explainer-cta-primary">
                Start free →
              </Link>
              <Link to="/demo" className="explainer-cta-secondary">
                View demo
              </Link>
            </div>

            <p className="explainer-sub" style={{ marginTop: "2rem", fontSize: "0.7rem", opacity: 0.5 }}>
              axiva.ai
            </p>
          </section>
        </div>

        <div className="explainer-progress">
          <div className="explainer-progress-bar" style={{ width: `${((current + 1) / TOTAL_SCENES) * 100}%` }} />
        </div>

        <div className="explainer-controls">
          <button type="button" onClick={prev} aria-label="Previous">‹</button>
          <button type="button" onClick={togglePause} aria-label={paused ? "Play" : "Pause"}>
            {paused ? "▶" : "⏸"}
          </button>
          <button type="button" onClick={next} aria-label="Next">›</button>
        </div>

        <div className="explainer-scene-count" aria-live="polite">
          {current + 1} / {TOTAL_SCENES}
        </div>
      </main>
    </>
  );
}
