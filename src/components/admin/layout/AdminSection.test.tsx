import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AdminSection } from "./AdminSection";

describe("AdminSection", () => {
  it("is folded by default, keeps its fields mounted and reports its opening", () => {
    const onOpenChange = vi.fn();
    render(<AdminSection title="Expert" collapsible onOpenChange={onOpenChange} testId="s"><input aria-label="Délai" /></AdminSection>);
    const section = screen.getByTestId("s") as HTMLDetailsElement;
    expect(section.open).toBe(false);
    expect(screen.getByLabelText("Délai")).toBeInTheDocument();
    section.open = true;
    fireEvent(section, new Event("toggle"));
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("counts the modified settings, and says nothing at zero", () => {
    const { rerender } = render(<AdminSection title="Essentiel" modified={0} testId="s">x</AdminSection>);
    expect(screen.queryByTestId("s-modified")).toBeNull();
    rerender(<AdminSection title="Essentiel" modified={1} testId="s">x</AdminSection>);
    expect(screen.getByTestId("s-modified")).toHaveTextContent("1 réglage modifié par rapport au défaut");
    rerender(<AdminSection title="Essentiel" modified={3} testId="s">x</AdminSection>);
    expect(screen.getByTestId("s-modified")).toHaveTextContent("3 réglages modifiés par rapport au défaut");
  });
});
