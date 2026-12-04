import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getDictionary } from "@/i18n";
import { SAMPLE_TICKER } from "@/mocks/landing";

import { Ticker } from "./Ticker";

describe("Ticker", () => {
  it("renders a labelled region with the LIVE badge", () => {
    render(<Ticker t={getDictionary().ticker} items={SAMPLE_TICKER} />);
    const region = screen.getByRole("region", { name: "Live race and family updates" });
    expect(within(region).getByText("LIVE")).toBeInTheDocument();
  });

  it("exposes each update once to assistive tech despite the duplicated loop", () => {
    render(<Ticker t={getDictionary().ticker} items={SAMPLE_TICKER} />);
    const lists = screen.getAllByRole("list", { hidden: true });
    expect(lists).toHaveLength(2);
    expect(lists[1]).toHaveAttribute("aria-hidden", "true");
    expect(screen.getAllByRole("listitem")).toHaveLength(SAMPLE_TICKER.length);
  });
});
