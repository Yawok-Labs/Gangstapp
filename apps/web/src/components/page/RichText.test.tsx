import { render } from "@testing-library/react";

import { RichText } from "./RichText";

describe("RichText", () => {
  it("renders code and links and keeps the rest as text", () => {
    const { container } = render(
      <p>
        <RichText text="Send `Idempotency-Key` and read [the docs](https://example.com/x) now." />
      </p>,
    );
    expect(container.querySelector("code")?.textContent).toBe("Idempotency-Key");
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://example.com/x");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(container.textContent).toBe("Send Idempotency-Key and read the docs now.");
  });

  it("leaves unmatched marks as plain text", () => {
    const { container } = render(<RichText text="a ` b [c] (d)" />);
    expect(container.textContent).toBe("a ` b [c] (d)");
    expect(container.querySelector("code, a")).toBeNull();
  });
});
