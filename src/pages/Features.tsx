import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Brain, FileOutput, BarChart3, Timer, ExternalLink, MousePointerClick, LayoutGrid, GitBranch, Target, TrendingUp, Calendar, Layers, Image, ToggleLeft, Shield, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion, useInView } from "framer-motion";
import MarketingHeader from "@/components/MarketingHeader";
import Footer from "@/components/landing/Footer";
import AIChatbot from "@/components/AIChatbot";
import { cn } from "@/lib/utils";
import { SparkBars } from "@/components/micro/SparkBars";

const heroFeatures = [
  { label: "Delivery Coaching", icon: Target },
  { label: "Q&A Readiness", icon: Shield },
  { label: "Webinar-Ready", icon: Calendar },
  { label: "23 Timelines", icon: Timer },
  { label: "PPTX Export", icon: FileOutput },
];

const featureBlocks = [
  { icon: Target, title: "Speech Prep + Delivery Coaching", subtitle: "No competitor has this. Coaching built into deck generation", description: "Prepare what to say AND how to say it. Vocal coaching (pace, volume, strategic pausing), storytelling structure (head → heart → head, looping technique), body language tips, and a pre-flight checklist. Techniques from Vinh Giang, Simon Sinek, and Carmine Gallo, integrated into your workflow.", color: "#3B82F6", details: ["Vocal coaching: pace control, volume variation, strategic pauses", "Story structure: head → heart → head, looping, audience as hero", "Body language: eye contact rotation, purposeful movement, open with a question", "Pre-flight checklist: 5 items to verify before you present", "3 speech types: Get a decision, Drive change, Handle a crisis"], cta: { text: "Try Speech Prep", href: "/executive" } },
  { icon: Shield, title: "Voice-Powered Smart Slides", subtitle: "No competitor has this. Your deck listens and adapts.", description: "Speak naturally during your presentation. OpenAI-powered transcription captures what the audience says with 96% accuracy, even in noisy rooms. Downstream slides regenerate in real-time. The customer says their RPO is 15 minutes, and by slide 6 the architecture has already adapted.", color: "#EF4444", details: ["OpenAI GPT Transcribe: 96%+ accuracy, works in noisy conference rooms", "Live Input: type requirements during the meeting (text, number, select)", "Voice Input: AI transcription extracts key parameters from natural speech", "Adaptive Blocks: downstream slides detect new data and regenerate instantly", "Example: customer shares RPO/RTO on slide 3, architecture adapts by slide 6"], cta: { text: "Try Voice Input", href: "/create?prompt=Create+a+Smart+Slides+deck+with+voice_input+and+adaptive_blocks" } },
  { icon: FileOutput, title: "Meeting Notes", subtitle: "No presentation tool has this. Record, transcribe, summarize, present.", description: "Record any meeting. OpenAI transcribes with 96% accuracy. AI summarizes decisions, action items, topics, and follow-ups. Then create a deck from the transcript in one click. Like Granola, built into your presentation tool.", color: "#06B6D4", details: ["Record meetings via browser microphone, no app to install", "OpenAI GPT Transcribe: 96%+ accuracy, even in noisy rooms", "AI-structured summary: decisions, action items with owners, topics, follow-ups", "Full-text search across all your past meetings", "One-click 'Create Deck from Meeting' turns any transcript into a presentation", "Auto-generated titles when you don't name the meeting"], cta: { text: "Try Meeting Notes", href: "/dashboard?tab=meeting-notes" } },
  { icon: Calendar, title: "Webinar-Ready Platform", subtitle: "One tool replaces PowerPoint + Slido + speaker notes", description: "Stop juggling separate tools. AXIVA generates your deck, writes your speech with delivery coaching, runs live polls with QR codes, and saves results. Before, during, and after your webinar.", color: "#F59E0B", details: ["Before: AI deck generation + speech prep + pre-event Q&A collection", "During: live polls with QR codes + delivery coaching + audience Q&A", "After: poll results saved + unanswered questions exported + outcomes tracked", "AI suggests 3 audience polls based on your speech content", "Replaces PowerPoint + Slido + Google Docs + Excel. One subscription"], cta: { text: "See Webinar Solution", href: "/webinars" } },
  { icon: Timer, title: "23 Timeline Styles", subtitle: "The most advanced timeline generator available", description: "One dataset generates multiple narrative views. Enter events once, switch between Gantt charts, roadmaps, scenario branching, cause-effect chains, three-horizon models, and more.", color: "#10B981", details: ["Core: Horizontal, Vertical, Gantt, Milestones, Swim Lanes, Alternating", "Strategy: Strategic Phase, Three Horizon, Product Evolution, Decision Gate", "Visual: S-Curve, Calendar, Step Process, Layered Theme, Before/After", "Advanced: Scenario Branching, Impact Magnitude, Cause & Effect", "Viral: Life Journey, Company Story, Tech Evolution, Then vs Now, Future Prediction"], cta: { text: "Try Timeline Generator", href: "/templates" } },
  { icon: BarChart3, title: "Live Audience Polls", subtitle: "Built-in Slido alternative, no separate tool", description: "Add live polls, Q&A, word clouds, and surveys directly into your deck. Audience joins by scanning a QR code or entering a 6-digit code. Results update in real-time on screen. No downloads, no logins, no extra tools.", color: "#8B5CF6", details: ["Live polls: multiple choice, rating (1-5), yes/no vote with instant results", "Audience Q&A: submit and upvote questions, anonymous option, sorted by votes", "Word cloud: one-word submissions rendered live, bigger = more popular", "Feedback survey: post-presentation rating + text + yes/no questions", "QR code + 6-digit event code generated for each interaction block"], cta: { text: "Try Live Polls", href: "/executive" } },
  { icon: FileOutput, title: "Export + Integrations", subtitle: "PowerPoint, PDF, PNG, and shareable web links", description: "Native .pptx export with proper scaling. PDF for email. PNG for social. Live dashboard embeds (Google Sheets, PowerBI, Figma). CTA buttons for approvals.", color: "#06B6D4", details: ["PowerPoint (.pptx) with uniform scaling and autoFit", "Live Embeds: Google Sheets, PowerBI, Tableau, Figma, Miro", "CTA Buttons: Calendly, mailto, custom links", "Smart Executive Layouts: 6 consulting patterns", "Shareable web links with presenter mode"], cta: { text: "Start Free", href: "/auth" } },
];

const blockTypeGrid = [
  { icon: BarChart3, name: "KPI Dashboards", color: "#3B82F6" },
  { icon: Target, name: "Decision Panels", color: "#EF4444" },
  { icon: GitBranch, name: "Scenario Branching", color: "#7C3AED" },
  { icon: TrendingUp, name: "Chart Blocks", color: "#F97316" },
  { icon: Layers, name: "Three Pillars", color: "#10B981" },
  { icon: ToggleLeft, name: "Interactive Tabs", color: "#8B5CF6" },
  { icon: Calendar, name: "Calendar Timelines", color: "#06B6D4" },
  { icon: Image, name: "AI Images", color: "#EC4899" },
];

function AnimatedSection({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: [0.25, 0.1, 0.25, 1] }}
      className={className}
    >{children}</motion.div>
  );
}

const Features = () => (
  <div className="min-h-screen bg-background">
    <Helmet>
      <title>AXIVA Features — AI decks, live polls, word clouds, meeting notes, speech coaching</title>
      <meta name="description" content="AXIVA features: AI deck generation, live polls, word clouds, Q&A, meeting notes, speech coaching, brand kit, 98 templates, PPTX export. One tool for the full presentation lifecycle." />
      <link rel="canonical" href="https://axiva.ai/features" />
      <meta property="og:title" content="AXIVA Features — Create, engage, present, follow up" />
      <meta property="og:description" content="AI deck generation, live polls, word clouds, Q&A, meeting notes to deck, speech coaching, brand kit, PPTX export." />
      <meta property="og:url" content="https://axiva.ai/features" />
    </Helmet>
    <MarketingHeader />
    <main>
      {/* Hero */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/3 w-[700px] h-[500px] bg-[#3b82f6]/[0.08] rounded-full blur-[160px]" />
          <div className="absolute top-1/3 right-1/4 w-[400px] h-[300px] bg-[#7c3aed]/[0.05] rounded-full blur-[140px]" />
        </div>
        <div className="container-narrow relative z-10 text-center max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/[0.06] bg-white/[0.025] backdrop-blur-md text-accent text-sm font-medium mb-8"
          >
            <Sparkles className="h-4 w-4" /><span>Full Platform</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.1] mb-6"
          >
            Create. Engage.{" "}<span className="text-accent">Present.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-lg sm:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed mb-10"
          >
            AI builds the deck. Audience interacts via QR. Meetings become slides. Brand applied automatically. One tool for the full lifecycle.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.35 }}
            className="flex flex-wrap justify-center gap-3"
          >
            {heroFeatures.map((f, i) => (
              <motion.div
                key={f.label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, delay: 0.4 + i * 0.06 }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/[0.06] bg-white/[0.025] backdrop-blur-md text-sm font-medium"
              >
                <f.icon className="h-4 w-4 text-accent" />{f.label}
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Feature blocks — frosted glass cards with scroll animations */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="container-narrow space-y-16">
          {featureBlocks.map((feature, i) => (
            <AnimatedSection key={i} delay={0.05}>
              <div className={cn("flex flex-col gap-6", i % 2 === 1 ? "md:flex-row-reverse" : "md:flex-row")}>
                <div className="flex-1">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg mb-4" style={{ background: `${feature.color}15` }}>
                    <feature.icon className="h-5 w-5" style={{ color: feature.color }} />
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: feature.color }}>{feature.subtitle}</p>
                  <h2 className="text-2xl sm:text-3xl font-bold mb-3">{feature.title}</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-5">{feature.description}</p>
                  <Link to={feature.cta.href}>
                    <Button variant="hero" size="sm" className="group gap-1.5">
                      {feature.cta.text}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Button>
                  </Link>
                </div>
                <div className="flex-1">
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] backdrop-blur-md p-5 space-y-2.5">
                    {feature.details.map((d, j) => (
                      <div key={j} className="flex items-start gap-3">
                        <div className="w-1.5 h-1.5 rounded-full mt-2 shrink-0" style={{ background: feature.color }} />
                        <p className="text-xs text-foreground/80 leading-relaxed">{d}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </section>

      {/* Block types — glass grid */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="container-narrow">
          <AnimatedSection>
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold mb-3">25+ Specialized Block Types</h2>
              <p className="text-sm text-muted-foreground">Every block designed for executive communication</p>
            </div>
          </AnimatedSection>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {blockTypeGrid.map((b, i) => (
              <AnimatedSection key={b.name} delay={i * 0.05}>
                <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.025] backdrop-blur-md text-center transition-all hover:border-white/[0.12] hover:bg-white/[0.04]">
                  <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg mb-2" style={{ background: `${b.color}15` }}>
                    <b.icon className="h-4 w-4" style={{ color: b.color }} />
                  </div>
                  <p className="text-xs font-semibold">{b.name}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-20 border-t border-white/[0.04] overflow-hidden">
        <div className="absolute inset-0"><div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#3b82f6]/[0.07] rounded-full blur-[150px]" /></div>
        <AnimatedSection className="container-narrow relative">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] backdrop-blur-md p-10 sm:p-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">See it in action</h2>
            <p className="text-sm text-muted-foreground mb-6 max-w-lg mx-auto">Create a board-ready deck in under 2 minutes. Free to start. No credit card.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/auth"><Button variant="hero" className="group gap-1.5 shadow-lg shadow-accent/20">Try AXIVA Free<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Button></Link>
              <Link to="/templates"><Button variant="outline">Browse Templates</Button></Link>
            </div>
          </div>
        </AnimatedSection>
      </section>
    </main>
    <Footer compact />
    <AIChatbot />
  </div>
);

export default Features;
