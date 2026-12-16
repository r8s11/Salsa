import { Fragment, type CSSProperties } from "react";

export interface HeroTitleProps {
  cityLabel: string | null;
  isMetroLanding: boolean;
}

export function HeroTitle({ cityLabel, isMetroLanding }: HeroTitleProps) {
  return (
    <span>
      {cityLabel && isMetroLanding ? (
        <>
          <span className="hero-heading-line" data-line="1">
            {["Salsa", "&", "Bachata"].map((word, index) => (
              <Fragment key={word}>
                {index > 0 && " "}
                <span className="hero-split-word">{word}</span>
              </Fragment>
            ))}
          </span>{" "}
          <span className="hero-heading-line" data-line="2">
            {["in", ...cityLabel.split(/\s+/).filter(Boolean)].map((word, index) => (
              <Fragment key={`${word}-${index}`}>
                {index > 0 && " "}
                <span className="hero-split-word hero-heading-accent">{word}</span>
              </Fragment>
            ))}
          </span>
        </>
      ) : (
        <>
          <span className="hero-heading-line" data-line="1">
            <span className="hero-split-word">Find</span>{" "}
            <span className="hero-split-word">Your</span>
          </span>{" "}
          <span className="hero-heading-line" data-line="2">
            <span className="hero-split-word hero-heading-accent hero-rhythm-bars">
              {"Rhythm".split("").map((letter, i) => (
                <span className="hero-rhythm-char" style={{ "--i": i } as CSSProperties} key={i}>
                  {letter}
                </span>
              ))}
            </span>
            <span className="hero-split-word hero-heading-dot">.</span>
          </span>
        </>
      )}
    </span>
  );
}
