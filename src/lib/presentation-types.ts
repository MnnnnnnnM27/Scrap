export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;

export type SlideText = {
  id: string;
  type: "text";
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: "left" | "center" | "right";
};

export type SlideShape = {
  id: string;
  type: "shape";
  shape: "rectangle" | "ellipse" | "line";
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
};

export type SlideImage = {
  id: string;
  type: "image";
  x: number;
  y: number;
  w: number;
  h: number;
  src: string;
  alt: string;
};

export type SlideElement = SlideText | SlideShape | SlideImage;
export type Slide = { id: string; background: string; duration: number; elements: SlideElement[] };
export type CustomFont = { name: string; dataUrl: string };
export type PresentationContent = { slides: Slide[]; customFonts: CustomFont[] };
export type Presentation = {
  id: string;
  user_id: string;
  title: string;
  content: PresentationContent;
  created_at: string;
  updated_at: string;
};

export const PRESENTATION_FONTS = [
  "Arial", "Inter", "Impact", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins",
  "Source Sans 3", "Nunito", "Raleway", "Merriweather", "Playfair Display", "Oswald",
  "Bebas Neue", "DM Sans", "Work Sans", "Rubik", "Manrope", "Space Grotesk",
  "Libre Baskerville", "Lora", "PT Serif", "Crimson Text", "Caveat", "Pacifico",
  "Dancing Script", "Abril Fatface", "Comfortaa", "Courier New", "Georgia", "Times New Roman",
];

export function makeText(text = "Add text", overrides: Partial<SlideText> = {}): SlideText {
  return {
    id: crypto.randomUUID(), type: "text", x: 110, y: 110, w: 1060, h: 120,
    text, fontSize: 56, fontFamily: "Inter", color: "#17171a", bold: false,
    italic: false, underline: false, align: "left", ...overrides,
  };
}

export function makeSlide(title = "Untitled slide"): Slide {
  return {
    id: crypto.randomUUID(), background: "#ffffff", duration: 5,
    elements: [
      makeText(title, { y: 250, h: 130, fontSize: 76, bold: true, align: "center" }),
      makeText("Add a subtitle", { y: 400, h: 70, fontSize: 30, color: "#66666c", align: "center" }),
    ],
  };
}

export function emptyPresentationContent(): PresentationContent {
  return { slides: [makeSlide("A new idea")], customFonts: [] };
}

export function normalizePresentationContent(value: unknown): PresentationContent {
  if (!value || typeof value !== "object") return emptyPresentationContent();
  const candidate = value as Partial<PresentationContent>;
  return {
    slides: Array.isArray(candidate.slides) && candidate.slides.length ? candidate.slides : emptyPresentationContent().slides,
    customFonts: Array.isArray(candidate.customFonts) ? candidate.customFonts : [],
  };
}

export function loadPresentationFont(family: string) {
  if (typeof document === "undefined" || ["Arial", "Impact", "Courier New", "Georgia", "Times New Roman"].includes(family)) return;
  const id = `presentation-font-${family.replace(/\s+/g, "-")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;
  document.head.appendChild(link);
}

export function installCustomFont(font: CustomFont) {
  if (typeof document === "undefined") return;
  if (!font.dataUrl) { loadPresentationFont(font.name); return; }
  const id = `custom-font-${font.name.replace(/[^a-z0-9]/gi, "-")}`;
  document.getElementById(id)?.remove();
  const style = document.createElement("style");
  style.id = id;
  style.textContent = `@font-face{font-family:${JSON.stringify(font.name)};src:url(${JSON.stringify(font.dataUrl)});font-display:swap;}`;
  document.head.appendChild(style);
}
