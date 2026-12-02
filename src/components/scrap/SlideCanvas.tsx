import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/lib/utils";
import { SLIDE_HEIGHT, SLIDE_WIDTH, type Slide, type SlideElement } from "@/lib/presentation-types";

type DragState = {
  id: string;
  mode: "move" | "resize";
  startX: number;
  startY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  height: number;
};

export function SlideCanvas({
  slide,
  selectedId,
  onSelect,
  onElementChange,
  editing = false,
  className,
}: {
  slide: Slide;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onElementChange?: (id: string, patch: Partial<SlideElement>) => void;
  editing?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const beginDrag = (event: ReactPointerEvent<HTMLElement>, element: SlideElement, mode: "move" | "resize") => {
    if (!editing || !onElementChange || !canvasRef.current || (mode === "move" && (event.target as HTMLElement).isContentEditable)) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect?.(element.id);
    const bounds = canvasRef.current.getBoundingClientRect();
    dragRef.current = { id: element.id, mode, startX: event.clientX, startY: event.clientY, x: element.x, y: element.y, w: element.w, h: element.h, width: bounds.width, height: bounds.height };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || !onElementChange) return;
    const dx = (event.clientX - drag.startX) * SLIDE_WIDTH / drag.width;
    const dy = (event.clientY - drag.startY) * SLIDE_HEIGHT / drag.height;
    if (drag.mode === "move") {
      onElementChange(drag.id, {
        x: Math.max(0, Math.min(SLIDE_WIDTH - drag.w, drag.x + dx)),
        y: Math.max(0, Math.min(SLIDE_HEIGHT - drag.h, drag.y + dy)),
      });
    } else {
      onElementChange(drag.id, { w: Math.max(24, Math.min(SLIDE_WIDTH - drag.x, drag.w + dx)), h: Math.max(12, Math.min(SLIDE_HEIGHT - drag.y, drag.h + dy)) });
    }
  };

  const endDrag = () => { dragRef.current = null; };

  return (
    <div
      ref={canvasRef}
      aria-label="Slide canvas"
      onPointerDown={(event) => { if (event.target === event.currentTarget) onSelect?.(null); }}
      className={cn("relative aspect-video w-full shrink-0 overflow-hidden select-none", className)}
      style={{ background: slide.background, containerType: "inline-size" }}
    >
      {slide.elements.map((element) => {
        const selected = editing && selectedId === element.id;
        const style: CSSProperties = {
          position: "absolute",
          left: `${element.x / SLIDE_WIDTH * 100}%`,
          top: `${element.y / SLIDE_HEIGHT * 100}%`,
          width: `${element.w / SLIDE_WIDTH * 100}%`,
          height: `${element.h / SLIDE_HEIGHT * 100}%`,
        };
        return (
          <div
            key={element.id}
            role={editing ? "button" : undefined}
            tabIndex={editing ? 0 : undefined}
            aria-label={editing ? `Select ${element.type} element` : undefined}
            onFocus={() => onSelect?.(element.id)}
            onPointerDown={(event) => beginDrag(event, element, "move")}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={style}
            className={cn(editing && "cursor-move touch-none", selected && "z-10 outline-2 outline-brand outline-offset-2")}
          >
            {element.type === "text" ? (
              <div
                contentEditable={editing && selected}
                suppressContentEditableWarning
                onBlur={(event) => onElementChange?.(element.id, { text: event.currentTarget.textContent ?? "" })}
                onKeyDown={(event) => event.stopPropagation()}
                className={cn("flex h-full w-full items-center overflow-hidden whitespace-pre-wrap outline-none", selected && "cursor-text")}
                style={{
                  color: element.color,
                  fontFamily: element.fontFamily,
                  fontSize: `clamp(4px, ${element.fontSize / SLIDE_WIDTH * 100}cqw, ${element.fontSize}px)`,
                  fontWeight: element.bold ? 700 : 400,
                  fontStyle: element.italic ? "italic" : "normal",
                  textDecoration: element.underline ? "underline" : "none",
                  textAlign: element.align,
                  justifyContent: element.align === "center" ? "center" : element.align === "right" ? "flex-end" : "flex-start",
                  lineHeight: 1.2,
                }}
              >{element.text}</div>
            ) : element.type === "shape" ? (
              element.shape === "line" ? (
                <svg className="h-full w-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
                  <line x1="0" y1="50" x2="100" y2="50" stroke={element.stroke} strokeWidth={Math.max(1, element.strokeWidth / Math.max(1, element.h) * 100)} vectorEffect="non-scaling-stroke" />
                </svg>
              ) : (
                <div className={cn("h-full w-full", element.shape === "ellipse" && "rounded-[50%]")} style={{ background: element.fill, border: `${element.strokeWidth}px solid ${element.stroke}` }} />
              )
            ) : (
              <img src={element.src} alt={element.alt} draggable={false} className="pointer-events-none h-full w-full object-fill" />
            )}
            {selected && (
              <button
                type="button"
                aria-label="Resize element"
                onPointerDown={(event) => beginDrag(event, element, "resize")}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className="absolute -right-2 -bottom-2 h-4 w-4 cursor-nwse-resize rounded-full border-2 border-card bg-brand shadow-sm"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
