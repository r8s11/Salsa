export const DJ_APPEARANCE = {
  theme: { original: 'SalsaSegura Original', underground: 'Underground', 'classic-vinyl': 'Classic Vinyl', 'neon-nights': 'Neon Nights', 'golden-era': 'Golden Era' },
  accent: { preset: 'Use theme accent', berry: 'Berry', teal: 'Teal', gold: 'Gold' },
  pattern: { preset: 'Use theme pattern', plain: 'Plain', dots: 'Dots', grooves: 'Record grooves' },
  panel_header: { preset: 'Use theme header', solid: 'Solid', stripe: 'Striped' },
} as const;
export type DjFavoriteRecord = { title: string; artist: string; url?: string | null };

export type DjPresentation = {
  display_name?: string | null;
  personal_status?: string | null;
  booking_email?: string | null;
  currently_listening?: string | null;
  musical_mood?: string | null;
  favorite_records?: DjFavoriteRecord[];
  show_visit_counter?: boolean;
  /** CSS object-position for the portrait and the cover, "x% y%" in whole percents. */
  image_position?: string | null;
  cover_position?: string | null;
} & { [K in keyof typeof DJ_APPEARANCE]?: keyof (typeof DJ_APPEARANCE)[K] };
