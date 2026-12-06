export function setPageMeta(title: string, description: string, canonicalPath: string = '/') {
  if (typeof document === 'undefined') return;
  document.title = title;

  const upsertMeta = (attrName: 'name' | 'property', attrValue: string, content: string) => {
    let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute(attrName, attrValue);
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', content);
  };

  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);

  if (typeof window !== 'undefined') {
    const canonicalUrl = `${window.location.origin}${canonicalPath}`;
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
    upsertMeta('property', 'og:url', canonicalUrl);
  }
}
