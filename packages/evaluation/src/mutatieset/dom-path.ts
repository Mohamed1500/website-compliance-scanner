/** Zelfde vorm als `ancestry` van axe-core: `:nth-child` staat er alleen bij als er broers zijn. */
export function domPath(element: Element): string {
  const steps: string[] = [];
  for (let current: Element | null = element; current; current = current.parentElement) {
    const tag = current.localName;
    const siblings = current.parentElement?.children ?? [];
    const isRoot = tag === 'html' || tag === 'head' || tag === 'body';
    const place = [...siblings].indexOf(current) + 1;
    steps.unshift(isRoot || siblings.length < 2 ? tag : `${tag}:nth-child(${place})`);
  }
  return steps.join(' > ');
}
