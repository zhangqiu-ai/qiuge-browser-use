type JsonLdObject = Record<string, unknown>;

type SeoJsonLdProps = {
  data: JsonLdObject | JsonLdObject[];
};

export function SeoJsonLd({ data }: SeoJsonLdProps) {
  const items = Array.isArray(data) ? data : [data];

  return (
    <>
      {items.map((item, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(item) }}
        />
      ))}
    </>
  );
}
