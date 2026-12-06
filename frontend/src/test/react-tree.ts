import { type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Helpers for component tests without a DOM: jsdom/testing-library would need new npm
// dependencies, and package-lock.json is restricted by the content exclusion policy.

export function renderHtml(node: ReactElement): string {
  return renderToStaticMarkup(node);
}

// Collects host elements (e.g. "button") from the element tree a component function returns.
// Only walks what that function returns directly; nested components are not rendered.
export function findHostElements<P = Record<string, unknown>>(
  node: ReactNode,
  type: string,
): ReactElement<P>[] {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap((child) => findHostElements<P>(child, type));
  if (!("props" in node)) return [];
  const element = node as ReactElement<{ children?: ReactNode }>;
  const own = element.type === type ? [element as unknown as ReactElement<P>] : [];
  return [...own, ...findHostElements<P>(element.props.children, type)];
}
