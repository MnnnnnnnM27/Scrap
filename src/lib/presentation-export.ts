import { SLIDE_HEIGHT, SLIDE_WIDTH, type Presentation, type Slide, type SlideElement, type SlideText } from "./presentation-types";

const px = (value: number) => value / 96;
const color = (value: string) => value.replace(/^#/, "").toUpperCase();

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportPresentationPptx(presentation: Presentation) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Scrap";
  pptx.subject = presentation.title;
  pptx.title = presentation.title;
  for (const slideData of presentation.content.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: color(slideData.background) };
    for (const element of slideData.elements) {
      const box = { x: px(element.x), y: px(element.y), w: px(element.w), h: px(element.h) };
      if (element.type === "text") {
        slide.addText(element.text || " ", {
          ...box,
          margin: 0,
          fontFace: element.fontFamily,
          fontSize: Math.max(1, element.fontSize * 0.75),
          color: color(element.color),
          bold: element.bold,
          italic: element.italic,
          ...(element.underline ? { underline: { style: "sng" as const } } : {}),
          align: element.align,
          valign: "middle",
          breakLine: false,
          fit: "shrink",
        });
      } else if (element.type === "shape") {
        const shape = element.shape === "ellipse" ? pptx.ShapeType.ellipse : element.shape === "line" ? pptx.ShapeType.line : pptx.ShapeType.rect;
        slide.addShape(shape, {
          ...box,
          ...(element.shape === "line" ? {} : { fill: { color: color(element.fill) } }),
          line: { color: color(element.stroke), width: element.strokeWidth },
        });
      } else {
        slide.addImage({ data: element.src, ...box });
      }
    }
  }
  await pptx.writeFile({ fileName: `${presentation.title || "Scrap presentation"}.pptx` });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("An image could not be loaded for video export."));
    image.src = src;
  });
}

function textLines(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of (text || " ").split("\n")) {
    const words = paragraph.split(/\s+/);
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && context.measureText(next).width > width) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
  }
  return lines;
}

function drawText(context: CanvasRenderingContext2D, element: SlideText) {
  context.font = `${element.italic ? "italic " : ""}${element.bold ? "700 " : "400 "}${element.fontSize}px ${JSON.stringify(element.fontFamily)}`;
  context.fillStyle = element.color;
  context.textAlign = element.align;
  context.textBaseline = "middle";
  const lineHeight = element.fontSize * 1.2;
  const lines = textLines(context, element.text, element.w);
  const startY = element.y + element.h / 2 - ((lines.length - 1) * lineHeight) / 2;
  const x = element.align === "center" ? element.x + element.w / 2 : element.align === "right" ? element.x + element.w : element.x;
  lines.forEach((line, index) => {
    const y = startY + index * lineHeight;
    context.fillText(line, x, y, element.w);
    if (element.underline) {
      const width = Math.min(context.measureText(line).width, element.w);
      const left = element.align === "center" ? x - width / 2 : element.align === "right" ? x - width : x;
      context.fillRect(left, y + element.fontSize * 0.55, width, Math.max(1, element.fontSize / 24));
    }
  });
}

function drawElement(context: CanvasRenderingContext2D, element: SlideElement, images: Map<string, HTMLImageElement>) {
  if (element.type === "text") { drawText(context, element); return; }
  if (element.type === "image") {
    const image = images.get(element.src);
    if (image) context.drawImage(image, element.x, element.y, element.w, element.h);
    return;
  }
  context.beginPath();
  context.strokeStyle = element.stroke;
  context.fillStyle = element.fill;
  context.lineWidth = element.strokeWidth;
  if (element.shape === "line") {
    context.moveTo(element.x, element.y + element.h / 2);
    context.lineTo(element.x + element.w, element.y + element.h / 2);
    context.stroke();
  } else if (element.shape === "ellipse") {
    context.ellipse(element.x + element.w / 2, element.y + element.h / 2, element.w / 2, element.h / 2, 0, 0, Math.PI * 2);
    context.fill(); context.stroke();
  } else {
    context.fillRect(element.x, element.y, element.w, element.h);
    context.strokeRect(element.x, element.y, element.w, element.h);
  }
}

async function drawSlide(context: CanvasRenderingContext2D, slide: Slide) {
  context.fillStyle = slide.background;
  context.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(slide.elements.filter((element) => element.type === "image").map(async (element) => {
    if (element.type === "image") images.set(element.src, await loadImage(element.src));
  }));
  for (const element of slide.elements) drawElement(context, element, images);
}

export async function exportPresentationVideo(presentation: Presentation, onProgress?: (current: number, total: number) => void) {
  if (typeof MediaRecorder === "undefined") throw new Error("This browser cannot record video. Try Chrome, Edge, or Safari.");
  const canvas = document.createElement("canvas");
  canvas.width = SLIDE_WIDTH;
  canvas.height = SLIDE_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Video export is unavailable in this browser.");
  await document.fonts.ready;
  const stream = canvas.captureStream(30);
  const mimeType = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 5_000_000 } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
  recorder.start(250);
  for (let index = 0; index < presentation.content.slides.length; index++) {
    const slide = presentation.content.slides[index];
    if (!slide) continue;
    onProgress?.(index + 1, presentation.content.slides.length);
    await drawSlide(context, slide);
    await new Promise((resolve) => setTimeout(resolve, Math.max(1, slide.duration) * 1000));
  }
  recorder.stop();
  stream.getTracks().forEach((track) => track.stop());
  await stopped;
  const type = recorder.mimeType || mimeType || "video/webm";
  if (!chunks.length) throw new Error("No video was recorded. Please try again.");
  download(new Blob(chunks, { type }), `${presentation.title || "Scrap presentation"}.${type.includes("mp4") ? "mp4" : "webm"}`);
}
