import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import UsernameEditor from "./UsernameEditor";
import { AccountRpcError } from "../api/accountRepo";

function renderEditor(overrides: Partial<Parameters<typeof UsernameEditor>[0]> = {}) {
  return render(
    <MemoryRouter>
      <UsernameEditor
        currentUsername="mariasalsa"
        usernameVersion={1}
        publicProfile
        profileAddressResolves
        {...overrides}
      />
    </MemoryRouter>
  );
}

describe("UsernameEditor", () => {
  it("stays locked without the authorized save handler", () => {
    renderEditor();

    const input = screen.getByLabelText("Username") as HTMLInputElement;
    expect(input).toBeDisabled();
    expect(input.value).toBe("mariasalsa");
    expect(screen.getByRole("button", { name: "Save username" })).toBeDisabled();
    expect(screen.getByText(/cannot change its username right now/i)).toBeInTheDocument();
  });

  it("shows the current username and its profile address", () => {
    renderEditor();

    expect(screen.getByLabelText("Username")).toHaveValue("mariasalsa");
    expect(screen.getByRole("link", { name: "salsasegura.com/u/mariasalsa" })).toHaveAttribute(
      "href",
      "/u/mariasalsa"
    );
  });

  it("shows no address when the profile is private", () => {
    renderEditor({ publicProfile: false });

    expect(screen.getByText(/your profile is private/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /salsasegura\.com\/u\// })).not.toBeInTheDocument();
  });

  it("shows create-address prompt when no username is set", () => {
    renderEditor({ currentUsername: null, onSave: vi.fn() });

    expect(screen.getByText(/choose a username to create your public profile address/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create username" })).toBeDisabled();
  });

  it("labels the input and describes it with the address and the locked note", () => {
    renderEditor();

    const input = screen.getByLabelText("Username");
    const describedBy = input.getAttribute("aria-describedby") ?? "";
    expect(describedBy.split(" ")).toHaveLength(2);
    const text = describedBy
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(text).toMatch(/salsasegura\.com\/u\/mariasalsa/);
    expect(text).toMatch(/cannot change its username right now/i);
  });

  it("rejects a username that breaks the format rule", async () => {
    const user = userEvent.setup();
    renderEditor({ onSave: vi.fn() });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "ab");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("status")).toHaveTextContent(/3-24 letters, numbers, or underscores/i);
    expect(screen.getByRole("button", { name: "Save username" })).toBeDisabled();
  });

  it("strips characters the username rule does not allow", async () => {
    const user = userEvent.setup();
    renderEditor({ onSave: vi.fn(), checkAvailability: vi.fn().mockResolvedValue(true) });

    const input = screen.getByLabelText("Username") as HTMLInputElement;
    await user.clear(input);
    await user.type(input, "maria!salsa");

    expect(input.value).toBe("mariasalsa");
  });

  it("asks the server whether a reserved address belongs to this member", async () => {
    const user = userEvent.setup();
    const checkAvailability = vi.fn().mockResolvedValue(false);
    renderEditor({ onSave: vi.fn(), checkAvailability, checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "admin");

    expect(await screen.findByRole("status")).toHaveTextContent(/already taken/i);
    expect(input).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(checkAvailability).toHaveBeenCalledWith("admin"));
  });

  it("allows reclaiming an owned reserved username when the server approves", async () => {
    const user = userEvent.setup();
    renderEditor({ onSave: vi.fn(), checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });
    await user.clear(screen.getByLabelText("Username"));
    await user.type(screen.getByLabelText("Username"), "admin");
    expect(await screen.findByText("admin is available.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save username" })).toBeEnabled();
  });

  it("reports the unchanged state for the current username", async () => {
    const user = userEvent.setup();
    renderEditor({ onSave: vi.fn(), checkAvailability: vi.fn().mockResolvedValue(true) });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "mariasalsa");

    expect(screen.getByRole("status")).toHaveTextContent(/that is your current username/i);
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.getByRole("button", { name: "Save username" })).toBeDisabled();
  });

  it("enables Save only for an available username", async () => {
    const user = userEvent.setup();
    renderEditor({
      onSave: vi.fn().mockResolvedValue(undefined),
      checkAvailability: vi.fn().mockResolvedValue(true),
      checkDelayMs: 0,
    });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "marialucia");

    expect(await screen.findByText("marialucia is available.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save username" })).toBeEnabled();
  });

  it("blocks Save for an unavailable username", async () => {
    const user = userEvent.setup();
    renderEditor({
      onSave: vi.fn().mockResolvedValue(undefined),
      checkAvailability: vi.fn().mockResolvedValue(false),
      checkDelayMs: 0,
    });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "marialucia");

    expect(await screen.findByText("That username is already taken.")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Save username" })).toBeDisabled();
  });

  it("saves an available username and shows the new address", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue({ username: "MariaLucia", username_version: 2 });
    renderEditor({ onSave, usernameVersion: 1, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "MariaLucia");
    await user.click(await screen.findByRole("button", { name: "Save username" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith("marialucia", 1));
    expect(await screen.findByText(/username saved/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toHaveValue("MariaLucia");
    expect(screen.getByRole("link", { name: "salsasegura.com/u/MariaLucia" })).toHaveAttribute(
      "href",
      "/u/MariaLucia"
    );
  });

  it("prevents duplicate submissions while waiting for confirmation", async () => {
    const user = userEvent.setup();
    let resolve!: (value: { username: string; username_version: number }) => void;
    const onSave = vi.fn(() => new Promise<{ username: string; username_version: number }>((done) => { resolve = done; }));
    renderEditor({ onSave, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });
    await user.clear(screen.getByLabelText("Username"));
    await user.type(screen.getByLabelText("Username"), "newname");
    await user.click(await screen.findByRole("button", { name: "Save username" }));
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(screen.queryByText(/username saved/i)).not.toBeInTheDocument();
    expect(onSave).toHaveBeenCalledTimes(1);
    resolve({ username: "newname", username_version: 2 });
    expect(await screen.findByText(/username saved/i)).toBeInTheDocument();
  });

  it("ignores an availability answer that resolves after a confirmed save", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (value: boolean) => void;
    const checkAvailability = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValue(true);
    const onSave = vi.fn().mockResolvedValue({ username: "newerone", username_version: 2 });
    renderEditor({ onSave, checkAvailability, checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    fireEvent.change(input, { target: { value: "slowname" } });
    await waitFor(() => expect(checkAvailability).toHaveBeenCalledWith("slowname"));

    fireEvent.change(input, { target: { value: "newerone" } });
    expect(await screen.findByText("newerone is available.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save username" }));
    expect(await screen.findByText(/username saved/i)).toBeInTheDocument();

    await act(async () => {
      resolveFirst(false);
    });

    expect(screen.getByText(/that is your current username/i)).toBeInTheDocument();
    expect(screen.queryByText(/already taken/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/couldn't save your username/i)).not.toBeInTheDocument();
  });

  it("reports a name claimed between availability check and save", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new AccountRpcError("23505", "taken"));
    renderEditor({ onSave, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });
    await user.clear(screen.getByLabelText("Username"));
    await user.type(screen.getByLabelText("Username"), "newname");
    await user.click(await screen.findByRole("button", { name: "Save username" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/just taken/i);
    expect(screen.getByRole("button", { name: "Save username" })).toBeDisabled();
  });

  it("does not retry a stale concurrent rename without a new edit", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new AccountRpcError("PT409", "Username changed"));
    renderEditor({ onSave, usernameVersion: 3, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    await user.clear(input);
    await user.type(input, "newname");
    await user.click(await screen.findByRole("button", { name: "Save username" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/changed while you were editing/i);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Save username" })).toBeDisabled();
  });

  it("shows an authorization failure without claiming the save succeeded", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new AccountRpcError("42501", "Forbidden"));
    renderEditor({ onSave, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });

    await user.clear(screen.getByLabelText("Username"));
    await user.type(screen.getByLabelText("Username"), "newname");
    await user.click(await screen.findByRole("button", { name: "Save username" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/account can no longer change usernames/i);
    expect(screen.queryByText(/username saved/i)).not.toBeInTheDocument();
  });


  it("creates a first-time username and shows the profile address", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue({ username: "mariasalsa", username_version: 1 });
    renderEditor({ currentUsername: null, onSave, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    expect(input).not.toBeDisabled();
    await user.type(input, "mariasalsa");

    expect(await screen.findByText("mariasalsa is available.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create username" })).toBeEnabled();
    await user.click(await screen.findByRole("button", { name: "Create username" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith("mariasalsa", undefined));
    expect(await screen.findByText(/username saved/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "salsasegura.com/u/mariasalsa" })).toHaveAttribute(
      "href",
      "/u/mariasalsa"
    );
  });

  it("does not show validation errors for empty untouched input", () => {
    renderEditor({ currentUsername: null, onSave: vi.fn() });

    const input = screen.getByLabelText("Username");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create username" })).toBeDisabled();
  });

  it("rejects invalid format for first-time creation", async () => {
    const user = userEvent.setup();
    renderEditor({ currentUsername: null, onSave: vi.fn(), checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    await user.type(input, "ab");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("status")).toHaveTextContent(/3-24 letters, numbers, or underscores/i);
    expect(screen.getByRole("button", { name: "Create username" })).toBeDisabled();
  });

  it("shows checking state during availability lookup", async () => {
    const user = userEvent.setup();
    let availabilityResolver!: (value: boolean) => void;
    const checkAvailability = vi.fn().mockImplementation(
      () => new Promise<boolean>((res) => { availabilityResolver = res; })
    );
    renderEditor({ currentUsername: null, onSave: vi.fn(), checkAvailability, checkDelayMs: 0 });

    const input = screen.getByLabelText("Username");
    await user.type(input, "newname");

    expect(await screen.findByText(/checking/i)).toBeInTheDocument();
    availabilityResolver(true);
    expect(await screen.findByText("newname is available.")).toBeInTheDocument();
  });

  it("shows a retry after a failed save and keeps the typed value", async () => {
    const user = userEvent.setup();
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ username: "marialucia", username_version: 2 });
    renderEditor({ onSave, checkAvailability: vi.fn().mockResolvedValue(true), checkDelayMs: 0 });

    const input = screen.getByLabelText("Username") as HTMLInputElement;
    await user.clear(input);
    await user.type(input, "marialucia");
    await user.click(await screen.findByRole("button", { name: "Save username" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't save your username/i);
    expect(input.value).toBe("marialucia");

    const retry = screen.getByRole("button", { name: "Try again" });
    expect(retry).toBeEnabled();
    await user.click(retry);

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    expect(onSave.mock.calls[0]).toEqual(onSave.mock.calls[1]);
    expect(await screen.findByText(/username saved/i)).toBeInTheDocument();
  });
});
