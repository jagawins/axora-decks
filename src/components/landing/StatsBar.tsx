/**
 * StatsBar — Horizontal stats strip with key numbers.
 * Like Linear's confidence-building numbers section.
 */

export default function StatsBar() {
  const stats = [
    { value: "< 15s", label: "Deck generation" },
    { value: "96%", label: "Voice accuracy" },
    { value: "98", label: "Templates" },
    { value: "7", label: "Interactive types" },
    { value: "1-click", label: "Meeting to deck" },
  ];

  return (
    <section className="border-y border-border/30 bg-muted/20 px-4 py-8">
      <div className="container-wide">
        <div className="flex flex-wrap items-center justify-between gap-6">
          {stats.map((s) => (
            <div key={s.label} className="text-center flex-1 min-w-[100px]">
              <p className="text-2xl font-bold tracking-tight text-accent sm:text-3xl">
                {s.value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
