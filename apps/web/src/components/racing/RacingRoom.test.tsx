import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { getDictionary } from "@/i18n";
import { SAMPLE_CHIPS, SAMPLE_DEFAULT_PICK, SAMPLE_RACE } from "@/mocks/landing";

import { RacingRoom } from "./RacingRoom";

const t = getDictionary().racing;

function renderPanel() {
  return render(
    <RacingRoom t={t} race={SAMPLE_RACE} chips={SAMPLE_CHIPS} defaultPick={SAMPLE_DEFAULT_PICK} />,
  );
}

describe("RacingRoom", () => {
  it("shows race details and the initial countdown", () => {
    renderPanel();
    expect(screen.getByRole("heading", { name: "Racing Room" })).toBeInTheDocument();
    expect(screen.getByText("RACE #108 • NIGHT MILE • 1,200m")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("04:12");
  });

  it("preselects the default runner in the pick button", () => {
    renderPanel();
    expect(screen.getByRole("radio", { name: /Lucky Fedora/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Pick #3 – 9/2" })).toBeInTheDocument();
  });

  it("updates the pick button when another runner is chosen", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByText("Midnight Ledger"));
    expect(screen.getByRole("radio", { name: /Midnight Ledger/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Pick #1 – 5/2" })).toBeInTheDocument();
  });

  it("supports keyboard selection of runners", async () => {
    const user = userEvent.setup();
    renderPanel();

    screen.getByRole("radio", { name: /Lucky Fedora/ }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "Pick #4 – 8/1" })).toBeInTheDocument();
  });

  it("lets the user choose demo chips", async () => {
    const user = userEvent.setup();
    renderPanel();

    const chips = screen.getByRole("group", { name: t.chipsLegend });
    expect(within(chips).getByRole("radio", { name: "10 demo points" })).toBeChecked();

    await user.click(within(chips).getByRole("radio", { name: "50 demo points" }));
    expect(within(chips).getByRole("radio", { name: "50 demo points" })).toBeChecked();
  });

  it("states that the race is simulated with no real money", () => {
    renderPanel();
    const pick = screen.getByRole("button", { name: /Pick #3/ });
    expect(pick).toHaveAccessibleDescription("Simulated · no real money");
  });

  it("labels odds trends for assistive tech", () => {
    renderPanel();
    expect(screen.getByRole("img", { name: "Odds shortening" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Odds drifting" })).toBeInTheDocument();
  });
});
