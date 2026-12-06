import { describe, expect, it, vi } from "vitest";

import { findHostElements, renderHtml } from "@/test/react-tree";
import { LoadErrorAlert } from "./load-error-alert";

describe("LoadErrorAlert", () => {
  it("renders the message as an alert with a retry button", () => {
    const html = renderHtml(
      <LoadErrorAlert message="Could not load the data." onRetry={() => {}} />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Could not load the data.");
    expect(html).toMatch(/<button type="button"[^>]*>.*Retry<\/button>/);
    expect(html).not.toContain("No data available");
  });

  it("calls onRetry when the button is clicked", () => {
    const onRetry = vi.fn();
    const [button] = findHostElements<{ onClick: () => void }>(
      LoadErrorAlert({ message: "Error", onRetry }),
      "button",
    );

    button.props.onClick();

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
