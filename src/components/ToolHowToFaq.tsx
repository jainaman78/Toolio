type GuideStep = { title: string; description: string };
type GuideFaq = { question: string; answer: string };

type ToolHowToFaqProps = {
  title: string;
  howToTitle: string;
  description: string;
  steps: GuideStep[];
  faqs: GuideFaq[];
};

export default function ToolHowToFaq({
  title,
  howToTitle,
  description,
  steps,
  faqs,
}: ToolHowToFaqProps) {
  const sectionId = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  }).replace(/</g, "\\u003c");

  return (
    <div className="container merge-pdf-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <section className="how-to-section" aria-labelledby={`${sectionId}-how-to`}>
        <div className="how-to-header">
          <span className="section-kicker">HOW IT WORKS</span>
          <h2 id={`${sectionId}-how-to`}>{howToTitle}</h2>
          <p>{description}</p>
        </div>
        <ol className="how-to-grid">
          {steps.map((step, index) => (
            <li className="how-to-card" key={step.title}>
              <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="faq-section" aria-labelledby={`${sectionId}-faq`}>
        <div className="faq-header">
          <span className="section-kicker">HELP AND SUPPORT</span>
          <h2 id={`${sectionId}-faq`}>Frequently asked questions</h2>
          <p>Answers about using {title} in Toolio.</p>
        </div>
        <div className="faq-list">
          {faqs.map((faq) => (
            <details className="faq-item" key={faq.question}>
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
