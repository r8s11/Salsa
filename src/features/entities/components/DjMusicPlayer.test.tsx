import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DjMusicPlayer } from "./DjMusicPlayer";

const spotify = "https://open.spotify.com/playlist/37i9dQZF1DX4o1oenSJRJd";

describe("DJ featured music", () => {
  it.each([
    [`${spotify}?si=tracking`, "Spotify", "https://open.spotify.com/embed/playlist/37i9dQZF1DX4o1oenSJRJd"],
    ["https://soundcloud.com/salsa/sets/friday", "SoundCloud", "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fsalsa%2Fsets%2Ffriday"],
    ["https://music.apple.com/us/album/salsa/12345?i=67890", "Apple Music", "https://embed.music.apple.com/us/album/salsa/12345?i=67890"],
    ["https://youtu.be/abcdefghijk?si=tracking", "YouTube", "https://www.youtube-nocookie.com/embed/abcdefghijk"],
  ])("opens the official embed only on request: %s", (url, provider, embed) => {
    const { container, rerender } = render(<DjMusicPlayer url={url} />);
    expect(container.querySelector("iframe")).toBeNull();
    const direct = screen.getByRole("link", { name: `Open on ${provider}` });
    expect(direct.getAttribute("href")).not.toContain("tracking");
    fireEvent.click(screen.getByRole("button", { name: `Load ${provider} player` }));
    expect(screen.getByTitle(`${provider} music player`)).toHaveAttribute("src", embed);
    expect(direct).toBeVisible();
    rerender(<DjMusicPlayer url="https://soundcloud.com/other/live" />);
    expect(container.querySelector("iframe")).toBeNull();
  });

  it.each([null, "<iframe>", "https://open.spotify.com@other.example/track/123", "https://soundcloud.com/user", "https://soundcloud.com/user/sets", "https://soundcloud.com.evil.example/user/song", "https://youtube.com/watch?v=wrong", "http://youtu.be/abcdefghijk", "https://music.apple.com/us/browse"])("omits invalid or missing music: %s", (url) => {
    const { container } = render(<DjMusicPlayer url={url} />);
    expect(container).toBeEmptyDOMElement();
  });
});
