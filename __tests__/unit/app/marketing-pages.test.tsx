import { fireEvent, render, screen } from "@testing-library/react";

import LandingPage from "@/app/page";

describe("public marketing pages", () => {
  it("presents Juntas Seguras as a zero-custody P2P savings pool platform", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("heading", { name: /community savings, made transparent/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("$0")).toBeInTheDocument();
    expect(screen.getByText(/platform custody/i)).toBeInTheDocument();
    expect(screen.getByText(/we never hold your money/i)).toBeInTheDocument();
    expect(screen.queryByText(/portfolio project/i)).not.toBeInTheDocument();
    expect(screen.queryByText("99.9%")).not.toBeInTheDocument();
  });

  it("keeps mobile navigation keyboard-operable", () => {
    render(<LandingPage />);

    const trigger = screen.getByRole("button", { name: /open navigation/i });
    fireEvent.click(trigger);

    expect(screen.getByRole("navigation", { name: /mobile navigation/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /close navigation/i })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});
