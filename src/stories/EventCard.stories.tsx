import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router-dom";
import { expect, fn } from "storybook/test";
import EventCard from "../features/events/components/EventCard";
import { linkedConcert, socialEvent, workshopWithoutDetails } from "./eventCardFixtures";
import "../styles/index.css";

const meta = {
  component: EventCard,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <div style={{ width: "min(24rem, calc(100vw - 2rem))" }}>
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],
  args: { event: socialEvent, onSelect: fn() },
} satisfies Meta<typeof EventCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Social: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const open = canvas.getByRole("button", { name: args.event.title });
    await userEvent.tab();
    await expect(open).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelect).toHaveBeenCalledWith(args.event);
  },
};

export const RecentlyApprovedConcert: Story = {
  args: { event: linkedConcert },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("Just approved")).toBeVisible();
    const venue = canvas.getByRole("link", { name: "Seaport Dance Hall" });
    await expect(venue).toHaveAttribute("href", "/v/seaport-dance-hall");
    await userEvent.click(venue);
    await expect(args.onSelect).not.toHaveBeenCalled();
  },
};

export const WorkshopWithoutLocation: Story = {
  args: { event: workshopWithoutDetails },
};

export const BrokenFlyer: Story = {
  args: { event: { ...socialEvent, imageUrl: "data:image/png;base64,AA==" } },
};
