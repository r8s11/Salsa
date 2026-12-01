import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router-dom";
import { expect, fn } from "storybook/test";
import FeaturedEventCard from "../features/events/components/FeaturedEventCard";
import { linkedConcert, socialEvent, workshopWithoutDetails } from "./eventCardFixtures";
import "../styles/index.css";

const meta = {
  component: FeaturedEventCard,
  parameters: {
    layout: "centered",
    viewport: {
      options: {
        featuredCard: {
          name: "Featured card desktop",
          styles: { width: "1024px", height: "680px" },
        },
      },
    },
  },
  globals: { viewport: { value: "featuredCard", isRotated: false } },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <div className="featured-event-card-story" style={{ width: "min(64rem, calc(100vw - 2rem))" }}>
          {new URLSearchParams(window.location.search).get("embed") === "true" && (
            <style>{".featured-event-card-story .featured-card-word { animation: none; }"}</style>
          )}
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],
  args: { event: socialEvent, onSelect: fn() },
} satisfies Meta<typeof FeaturedEventCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Social: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: args.event.title }));
    await expect(args.onSelect).toHaveBeenCalledWith(args.event);
  },
};

export const RecentlyApprovedConcert: Story = {
  args: { event: linkedConcert },
};

export const WorkshopWithoutDetails: Story = {
  args: { event: workshopWithoutDetails },
};
