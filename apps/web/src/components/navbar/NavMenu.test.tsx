import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { NavMenu } from "./NavMenu";

const props = {
  links: [
    { href: "/collection", label: "Collection", active: false, current: false },
    { href: "/racing", label: "Racing Room", active: true, current: true },
  ],
  language: {
    href: "/es/racing",
    label: "ES",
    ariaLabel: "Ver en español",
    hrefLang: "es",
  },
  navLabel: "Main",
  network: "TESTNET",
  networkLabel: "Connected network: Hedera Testnet",
  connectWallet: "Connect Wallet",
  connectWalletSoon: "Wallet login is coming soon",
  openMenu: "Open menu",
  closeMenu: "Close menu",
};

describe("NavMenu", () => {
  it("links to the same page in the other language", () => {
    render(<NavMenu {...props} />);
    const link = screen.getByRole("link", { name: "Ver en español" });
    expect(link).toHaveAttribute("href", "/es/racing");
    expect(link).toHaveAttribute("hreflang", "es");
    expect(link).toHaveTextContent("ES");
  });

  it("toggles the mobile panel and updates aria-expanded", async () => {
    const user = userEvent.setup();
    render(<NavMenu {...props} />);

    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("closes with Escape", async () => {
    const user = userEvent.setup();
    render(<NavMenu {...props} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("marks the active link and exposes the network to screen readers", () => {
    render(<NavMenu {...props} />);
    expect(screen.getByRole("link", { name: "Racing Room" })).toHaveAttribute(
      "data-active",
      "true",
    );
    expect(screen.getByText("Connected network: Hedera Testnet")).toBeInTheDocument();
  });

  it("marks the current page and explains the disabled wallet button", () => {
    render(<NavMenu {...props} />);
    expect(screen.getByRole("link", { name: "Racing Room" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Collection" })).not.toHaveAttribute("aria-current");
    const wallet = screen.getByRole("button", { name: "Connect Wallet" });
    expect(wallet).toBeDisabled();
    expect(wallet).toHaveAccessibleDescription("Wallet login is coming soon");
  });
});
