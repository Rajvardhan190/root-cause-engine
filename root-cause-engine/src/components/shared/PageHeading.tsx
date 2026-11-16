import { ScreenHeader } from "../../app-shell/screen";

interface PageHeadingProps {
  /** The question this page answers, shown at the start of the line under
   *  the title, per the app's "design around questions" navigation model
   *  (Overview: "Is everything okay?", Services: "Which component is
   *  affected?", etc.). */
  question: string;
  /** Plain-language name, shown first and larger. */
  simple: string;
  /** The real technical term, shown second and smaller (never removed),
   *  just introduced after the plain-language name so a first-time user
   *  learns the vocabulary naturally instead of hitting it cold. */
  technical: string;
  /** One line explaining what the technical term actually means. */
  description: string;
}

/**
 * Shared page header for the technical sections: the new screen header,
 * with the plain name as the title, the technical term beside it, and the
 * question and its explanation as the line beneath.
 */
export function PageHeading({ question, simple, technical, description }: PageHeadingProps) {
  return <ScreenHeader title={simple} technical={technical} line={`${question} ${description}`} />;
}
