import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ART } from "@/config/art";
import type { ResolvedArt } from "@/lib/art.server";

import { ArtSlot } from "./ArtSlot";

const base: ResolvedArt = { ...ART.horse1, key: "horse1", available: false };

describe("ArtSlot", () => {
  it("shows a labelled placeholder naming the expected file when art is missing", () => {
    render(<ArtSlot art={base} alt="Horse one" pendingLabel="Art pending" />);
    const slot = screen.getByRole("img", { name: "Horse one" });
    expect(slot).toHaveAttribute("data-state", "pending");
    expect(slot).toHaveTextContent("art/scene/horse-1.png");
    expect(slot).toHaveTextContent("Art pending");
  });

  it("renders the image when the file is available", () => {
    render(
      <ArtSlot art={{ ...base, available: true }} alt="Horse one" pendingLabel="Art pending" />,
    );
    const img = screen.getByRole("img", { name: "Horse one" });
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toContain("/art/scene/horse-1.png");
  });

  it("animates sprite sheets with one step per frame", () => {
    render(
      <ArtSlot
        art={{ ...base, available: true, sprite: { frames: 6, fps: 12 } }}
        alt="Horse one"
        pendingLabel="Art pending"
      />,
    );
    const sprite = screen.getByRole("img", { name: "Horse one" });
    expect(sprite).toHaveAttribute("data-state", "sprite");
    expect(sprite.style.getPropertyValue("--sprite-frames")).toBe("6");
    expect(sprite.style.getPropertyValue("--sprite-duration")).toBe("0.5s");
  });
});
