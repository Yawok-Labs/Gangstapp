import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getDictionary } from "@/i18n";
import { tickerItems } from "@/mocks/landing";

const SAMPLE_TICKER = tickerItems(getDictionary().ticker.messages);

import { Ticker } from "./Ticker";

describe("Ticker", () => {
  it("renders a labelled region with the NEWS badge", () => {
    render(<Ticker t={getDictionary().ticker} items={SAMPLE_TICKER} />);
    const region = screen.getByRole("region", { name: "Gangstapp announcements" });
    expect(within(region).getByText("NEWS")).toBeInTheDocument();
  });

  it("lists every update once, without a duplicated marquee copy", () => {
    render(<Ticker t={getDictionary().ticker} items={SAMPLE_TICKER} />);
    expect(screen.getAllByRole("list")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(SAMPLE_TICKER.length);
  });
});
