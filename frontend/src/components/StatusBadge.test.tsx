import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatusBadge from "./StatusBadge";

describe("StatusBadge", () => {
  it("shows the monitor status", () => {
    render(<StatusBadge status="DOWN" />);
    expect(screen.getByText("Down")).toBeTruthy();
  });

  it("shows Paused instead of the last status when paused", () => {
    render(<StatusBadge status="UP" isPaused />);
    expect(screen.getByText("Paused")).toBeTruthy();
    expect(screen.queryByText("Up")).toBeNull();
  });
});
