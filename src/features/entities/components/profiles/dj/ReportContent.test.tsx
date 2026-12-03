import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ReportContent } from "./ReportContent";

const submit = vi.hoisted(() => vi.fn());
vi.mock("../../../api/contentReports", () => ({ submitContentReport: submit }));
beforeEach(() => { submit.mockReset(); });
it("submits a comment report with the chosen reason and note", async () => {
  submit.mockResolvedValue(undefined);
  render(<ReportContent kind="comment" id="comment-1" />);
  fireEvent.click(screen.getByRole("button", { name: "Report comment" }));
  fireEvent.click(screen.getByRole("radio", { name: "Harassment" }));
  fireEvent.change(screen.getByLabelText("Details (optional)"), { target: { value: "Details" } });
  fireEvent.click(screen.getByRole("button", { name: "Submit report" }));
  await waitFor(() => expect(submit).toHaveBeenCalledWith("comment", "comment-1", "harassment", "Details"));
  expect(await screen.findByText("Report submitted.")).toBeInTheDocument();
});
it("keeps the form and displays duplicate report errors", async () => {
  submit.mockRejectedValue(new Error("You already have an open report for this content."));
  render(<ReportContent kind="dj" id="dj-1" />);
  fireEvent.click(screen.getByRole("button", { name: "Report profile" }));
  fireEvent.click(screen.getByRole("button", { name: "Submit report" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("already have an open report");
});
