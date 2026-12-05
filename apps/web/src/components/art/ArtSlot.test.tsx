import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ART } from "@/config/art";
import type { ResolvedArt } from "@/lib/art.server";

import { ArtSlot } from "./ArtSlot";

const base: ResolvedArt = { ...ART.racehorses, key: "racehorses", available: false };

describe("ArtSlot", () => {
  it("shows a labelled placeholder naming the expected file when art is missing", () => {
    render(<ArtSlot art={base} alt="Racehorses" pendingLabel="Art pending" />);
    const slot = screen.getByRole("img", { name: "Racehorses" });
    expect(slot).toHaveAttribute("data-state", "pending");
    expect(slot).toHaveTextContent("art/scene/racehorses.webp");
    expect(slot).toHaveTextContent("Art pending");
  });

  it("renders the image when the file is available", () => {
    render(
      <ArtSlot art={{ ...base, available: true }} alt="Racehorses" pendingLabel="Art pending" />,
    );
    const img = screen.getByRole("img", { name: "Racehorses" });
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toContain("/art/scene/racehorses.webp");
  });
});
