import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AdminField from "./AdminField";
import AdminEntitySelect from "../../entities/components/AdminEntitySelect";

describe("AdminField", () => {
  it("associates the label with the control and ids the helper for aria-describedby", () => {
    render(
      <AdminField htmlFor="name" label="Name" helper="Shown on the public profile.">
        <input id="name" aria-describedby="name-helper" />
      </AdminField>,
    );
    expect(screen.getByLabelText("Name")).toBeDefined();
    const helper = screen.getByText("Shown on the public profile.");
    expect(helper.id).toBe("name-helper");
    expect(helper.className).toBe("admin-field__helper");
  });

  it("announces the error as an alert under the conventional id", () => {
    render(
      <AdminField htmlFor="slug" label="Slug" error="That URL is taken.">
        <input id="slug" aria-invalid="true" aria-describedby="slug-error" />
      </AdminField>,
    );
    const error = screen.getByRole("alert");
    expect(error.textContent).toBe("That URL is taken.");
    expect(error.id).toBe("slug-error");
    expect(error.className).toBe("admin-field__error");
  });

  it("wires aria-describedby and aria-invalid onto a single control automatically", () => {
    render(
      <AdminField htmlFor="email" label="Email" helper="We never share it." error="That address is taken.">
        <input id="email" />
      </AdminField>,
    );
    const control = screen.getByLabelText("Email");
    expect(control.getAttribute("aria-describedby")).toBe("email-helper email-error");
    expect(control.getAttribute("aria-invalid")).toBe("true");
  });

  it("merges with ids the caller already set and never duplicates them", () => {
    render(
      <AdminField htmlFor="slug" label="Slug" error="Taken.">
        <input id="slug" aria-describedby="slug-error extra" />
      </AdminField>,
    );
    expect(screen.getByLabelText("Slug").getAttribute("aria-describedby")).toBe("slug-error extra");
  });

  it("respects an aria-invalid the caller declared", () => {
    render(
      <AdminField htmlFor="code" label="Code" error="Bad code.">
        <input id="code" aria-invalid="false" />
      </AdminField>,
    );
    expect(screen.getByLabelText("Code").getAttribute("aria-invalid")).toBe("false");
  });

  it("forwards the wiring through AdminEntitySelect onto its select", () => {
    render(
      <AdminField htmlFor="city" label="City" error="Pick a city.">
        <AdminEntitySelect id="city" />
      </AdminField>,
    );
    const select = screen.getByLabelText("City");
    expect(select.getAttribute("aria-describedby")).toBe("city-error");
    expect(select.getAttribute("aria-invalid")).toBe("true");
  });

  it("leaves a wrapped, multi-node control for the caller to wire", () => {
    render(
      <AdminField htmlFor="city" label="City" error="Pick a city.">
        <span>
          <select id="city" />
        </span>
      </AdminField>,
    );
    const select = screen.getByLabelText("City");
    expect(select.getAttribute("aria-describedby")).toBeNull();
  });

  it("renders no helper or error line when neither is given", () => {
    render(
      <AdminField htmlFor="city" label="City">
        <input id="city" />
      </AdminField>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.getElementById("city-helper")).toBeNull();
    expect(document.getElementById("city-error")).toBeNull();
  });
});
