import { useHomeContent } from "@/hooks/use-home-content";

export function ManifestoStrip() {
  const { manifesto } = useHomeContent();
  const phrases = manifesto?.phrases?.length
    ? manifesto.phrases
    : ["ZERO BOTTLENECKS", "ABSOLUTE POWER", "ENGINEERED PRECISION", "MAXIMUM THROUGHPUT", "RENDER AT LIGHT SPEED"];

  const items = [...phrases, ...phrases];

  return (
    <section className="manifesto-strip-section">
      <div className="manifesto-marquee-track">
        <div className="marquee-ltr manifesto-marquee-inner">
          {items.map((phrase, index) => (
            <span key={index} className="manifesto-phrase">
              {phrase}
              <span className="manifesto-phrase-separator" aria-hidden="true">✦</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
