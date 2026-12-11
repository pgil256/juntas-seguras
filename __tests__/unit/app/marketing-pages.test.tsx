import { fireEvent, render, screen } from "@testing-library/react";

import CaseStudyPage from "@/app/case-study/page";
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

  it("documents architecture, security boundaries, and self-hosted operations in the case study", () => {
    render(<CaseStudyPage />);

    expect(
      screen.getByRole("heading", { name: /designing trust into community finance/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Zero-custody P2P scope/i)).toBeInTheDocument();
    expect(screen.getByText("64")).toBeInTheDocument();
    expect(screen.getByText("97")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /view source on github/i }).length).toBeGreaterThan(0);
  });
});
