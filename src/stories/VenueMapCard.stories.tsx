import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router-dom";
import VenueMapCard from "../features/events/components/VenueMapCard";
import "../styles/index.css";

const meta = {
  title: "Salsa Segura/VenueMapCard",
  component: VenueMapCard,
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
} satisfies Meta<typeof VenueMapCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EventDetail: Story = {
  args: {
    venueName: "Ailey Extension",
    streetAddress: "405 W 55th St",
    cityLabel: "New York City",
    directionsHref: "https://www.google.com/maps/search/?api=1&query=Ailey+Extension",
    venuePageHref: "/v/ailey-extension",
    cityPageHref: "/cities/new-york-city",
  },
};

export const SchoolProfile: Story = {
  args: {
    venueName: "Ritmo Vivo Dance School",
    streetAddress: "1 Main St",
    cityLabel: "Boston, MA",
    directionsHref: "https://www.google.com/maps/search/?api=1&query=1+Main+St%2C+Boston%2C+MA",
  },
};
