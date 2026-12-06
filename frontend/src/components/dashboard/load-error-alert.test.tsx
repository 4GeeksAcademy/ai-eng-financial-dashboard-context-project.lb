import { type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LoadErrorAlert } from "./load-error-alert";

interface ElementProps {
  type?: string;
  onClick?: () => void;
  children?: ReactNode;
}

function findButton(node: ReactNode): ReactElement<ElementProps> | undefined {
  if (!node || typeof node !== "object" || !("props" in node)) return undefined;
  const element = node as ReactElement<ElementProps>;
  if (element.type === "button") return element;
  const children = ([] as ReactNode[]).concat(element.props.children ?? []);
  for (const child of children) {
    const found = findButton(child);
    if (found) return found;
  }
  return undefined;
}

describe("LoadErrorAlert", () => {
  it("renders the message as an alert with a retry button", () => {
    const html = renderToStaticMarkup(
      <LoadErrorAlert message="Could not load the data." onRetry={() => {}} />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Could not load the data.");
    expect(html).toMatch(/<button type="button"[^>]*>.*Retry<\/button>/);
    expect(html).not.toContain("No data available");
  });

  it("calls onRetry when the button is clicked", () => {
    const onRetry = vi.fn();
    const button = findButton(LoadErrorAlert({ message: "Error", onRetry }));

    button?.props.onClick?.();

    expect(button).toBeDefined();
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
