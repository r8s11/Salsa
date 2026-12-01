import { describe, expect, it } from "vitest";
import { socialLink, socialLinkList } from "./socialLinks";

describe("social profile links", () => {
  it.each([
    ["facebook", "https://m.facebook.com/dj.luna.nyc/?ref=bookmarks", "https://www.facebook.com/dj.luna.nyc"],
    ["facebook", "https://facebook.com/profile.php?id=1000123&ref=x", "https://www.facebook.com/profile.php?id=1000123"],
    ["tiktok", "https://tiktok.com/@djluna?lang=en", "https://www.tiktok.com/@djluna"],
    ["youtube", "https://m.youtube.com/@DJLuna/videos", null],
    ["youtube", "https://youtube.com/@DJLuna", "https://www.youtube.com/@DJLuna"],
    ["soundcloud", "https://soundcloud.com/dj-luna/", "https://soundcloud.com/dj-luna"],
    ["mixcloud", "https://mixcloud.com/dj-luna", "https://www.mixcloud.com/dj-luna/"],
    ["spotify", "https://open.spotify.com/intl-es/artist/4Z8W4fKeB5YxbusRsdQVPb?si=x", "https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb"],
    ["apple_music", "https://music.apple.com/us/artist/dj-luna/123456", "https://music.apple.com/us/artist/dj-luna/123456"],
    ["bandcamp", "https://dj-luna.bandcamp.com/", "https://dj-luna.bandcamp.com"],
  ] as const)("canonicalizes %s %s", (network, value, expected) => {
    expect(socialLink(network, value)).toBe(expected);
  });

  it.each([
    ["facebook", "https://facebook.com.evil.example/dj"],
    ["facebook", "http://www.facebook.com/djluna"],
    ["facebook", "javascript:alert(1)"],
    ["tiktok", "https://www.tiktok.com/djluna"],
    ["soundcloud", "https://user@soundcloud.com/dj"],
    ["soundcloud", "https://soundcloud.com:8443/dj"],
    ["spotify", "https://open.spotify.com/track/4Z8W4fKeB5YxbusRsdQVPb"],
    ["bandcamp", "https://www.bandcamp.com"],
    ["bandcamp", "https://dj.bandcamp.com/album/x"],
    ["youtube", '<iframe src="https://www.youtube.com/@x"></iframe>'],
  ] as const)("refuses %s %s", (network, value) => {
    expect(socialLink(network, value)).toBeNull();
  });

  it("lists only stored links that are still canonical, in a fixed order", () => {
    expect(
      socialLinkList({ tiktok: "https://www.tiktok.com/@djluna", facebook: "https://www.facebook.com/djluna", youtube: "https://evil.example" }),
    ).toEqual([
      { key: "facebook", label: "Facebook", href: "https://www.facebook.com/djluna" },
      { key: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@djluna" },
    ]);
  });
});
