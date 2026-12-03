import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DjMusicPlayer } from "./DjMusicPlayer";

const spotify = "https://open.spotify.com/playlist/37i9dQZF1DX4o1oenSJRJd";

describe("DJ turntable", () => {
  it.each([
    [`${spotify}?si=tracking`, "Spotify", "https://open.spotify.com/embed/playlist/37i9dQZF1DX4o1oenSJRJd"],
    ["https://soundcloud.com/salsa/sets/friday", "SoundCloud", "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fsalsa%2Fsets%2Ffriday"],
    ["https://music.apple.com/us/album/salsa/12345?i=67890", "Apple Music", "https://embed.music.apple.com/us/album/salsa/12345?i=67890"],
    ["https://youtu.be/abcdefghijk?si=tracking", "YouTube", "https://www.youtube-nocookie.com/embed/abcdefghijk"],
    ["https://m.mixcloud.com/dj-luna/friday-social/?utm=x", "Mixcloud", "https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&feed=%2Fdj-luna%2Ffriday-social%2F"],
  ])("opens the official player only on request: %s", (url, provider, embed) => {
    const { container, rerender } = render(<DjMusicPlayer links={[url]} />);
    expect(container.querySelector("iframe")).toBeNull();
    const direct = screen.getByRole("link", { name: `Open on ${provider}` });
    expect(direct.getAttribute("href")).not.toMatch(/tracking|utm/);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Load ${provider} player`) }));
    const player = screen.getByTitle(`${provider} music player`);
    expect(player).toHaveAttribute("src", embed);
    expect(player.getAttribute("src")).not.toMatch(/autoplay/);
    expect(player.getAttribute("sandbox")).not.toMatch(/allow-top-navigation/);
    expect(direct).toBeVisible();
    rerender(<DjMusicPlayer links={["https://soundcloud.com/other/live"]} />);
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("sends Bandcamp to Bandcamp, since its player needs an id the link lacks", () => {
    const { container } = render(<DjMusicPlayer links={["https://dj-luna.bandcamp.com/album/salsa-dura"]} />);
    expect(screen.getByRole("link", { name: /Listen on Bandcamp/ })).toHaveAttribute("href", "https://dj-luna.bandcamp.com/album/salsa-dura");
    expect(container.querySelector("iframe, button")).toBeNull();
  });

  it("switches records without loading any provider until asked", () => {
    const { container } = render(<DjMusicPlayer links={[spotify, "https://youtu.be/abcdefghijk", spotify, "https://youtu.be/bbcdefghijk"]} />);
    expect(within(screen.getByRole("group", { name: "Choose a record" })).getAllByRole("button")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Spotify playlist", pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "YouTube video 2" }));
    expect(screen.getByRole("button", { name: "YouTube video 2", pressed: true })).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("link", { name: "Open on YouTube" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=bbcdefghijk");
  });

  it.each([[[null]], [["<iframe>"]], [["https://open.spotify.com@other.example/track/123"]], [["https://soundcloud.com/user"]], [["https://soundcloud.com/user/sets"]], [["https://soundcloud.com.evil.example/user/song"]], [["https://youtube.com/watch?v=wrong"]], [["http://youtu.be/abcdefghijk"]], [["https://music.apple.com/us/browse"]], [["https://www.mixcloud.com/dj-luna/"]], [["https://bandcamp.com/album/x"]], [["https://dj.bandcamp.com/merch"]], [[]]])("shows an empty turntable for invalid or missing music: %s", (links) => {
    const { container } = render(<DjMusicPlayer links={links} />);
    expect(screen.getByRole("region", { name: "On my turntable" })).toHaveTextContent("No track on the turntable");
    expect(container.querySelector("iframe, button, a")).toBeNull();
  });
});
