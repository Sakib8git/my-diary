import type { ReactNode, SVGProps } from "react";

const make = (body: ReactNode, name: string) => {
  const Icon = (props: SVGProps<SVGSVGElement>) => (
    <svg
      viewBox="0 0 24 24"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {body}
    </svg>
  );
  Icon.displayName = name;
  return Icon;
};
const p = (d: string) => <path d={d} />;

export const GripIcon = make(p("M12 4v16M4 12h16M9.5 6.500L12 4l2.5 2.500M9.5 17.500L12 20l2.5-2.500M6.5 9.500L4 12l2.5 2.500M17.5 9.500L20 12l-2.5 2.5"), "Grip");
export const TrashIcon = make(p("M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"), "Trash");
export const LeftIcon = make(p("M15 5l-7 7 7 7"), "Left");
export const RightIcon = make(p("M9 5l7 7-7 7"), "Right");
export const DownIcon = make(p("M7 10l5 5 5-5"), "Down");
export const WriteIcon = make(p("M6 6V4.500h12V6M12 4.500v15M9.5 19.500h5"), "Write");
export const DrawIcon = make(p("M3.5 17.500c2.5-6 5-9.5 7-8.500s-2.5 6.5-.5 7.5 4-5 6-4.5-.5 4 1.5 4.5 2.5-1 3-2"), "Draw");
export const PenIcon = make(p("M4 20l3-10 6-4 5 5-4 6-10 3zM4 20l6-6M13 6l2-2 5 5-2 2M11.5 12.500h.01"), "Pen");
export const PencilIcon = make(p("M4 20l1.2-5L16 4.200a1.5 1.5 0 0 1 2.1 0l1.7 1.700a1.5 1.5 0 0 1 0 2.100L9 18.8 4 20zM5.2 15L9 18.800M14 6.200L17.8 10"), "Pencil");
export const MarkerIcon = make(p("M14.5 4l5.5 5.5-7.5 7.500H8.500L7 15.500v-4L14.5 4zM10 8.500l5.5 5.500M7 15.500L4.5 19h5l1-2"), "Marker");
export const EraserIcon = make(p("M8.5 19.500L4 15a1.5 1.5 0 0 1 0-2.100L12.9 4a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.100l-8.5 8.400h-3zM9 8l7 7M7 20h13"), "Eraser");
export const UndoIcon = make(p("M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3"), "Undo");
export const RedoIcon = make(p("M16 5l4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h3"), "Redo");
export const PhotoIcon = make(p("M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.500h.01"), "Photo");
export const ListIcon = make(p("M5 4.500h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3v-12zM5 16.500a3 3 0 0 1 3-3h11M9 8.500h6"), "List");
export const CoverIcon = make(p("M12 15.200a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.400zM19 12l2-1.2-1.7-3.4-2.2.7-1.5-1.2-.3-2.400h-3.900l-.5 2.3-1.7 1-2.2-.8L5 10.3 6.8 12 5 13.700l2 3.3 2.2-.8 1.7 1 .5 2.300h3.900l.3-2.4 1.5-1.2 2.2.7L21 13.2 19 12z"), "Settings");
export const PlusIcon = make(p("M12 5v14M5 12h14"), "Plus");
export const CloseIcon = make(p("M6 6l12 12M18 6L6 18"), "Close");
export const SearchIcon = make(p("M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.500L20 20"), "Search");
export const AlignLeftIcon = make(p("M4 6h16M4 10h10M4 14h16M4 18h10"), "AlignLeft");
export const AlignCenterIcon = make(p("M4 6h16M7 10h10M4 14h16M7 18h10"), "AlignCenter");
export const AlignRightIcon = make(p("M4 6h16M10 10h10M4 14h16M10 18h10"), "AlignRight");
export const AlignJustifyIcon = make(p("M4 6h16M4 10h16M4 14h16M4 18h16"), "Justify");
export const SpacingIcon = make(p("M11 6h9M11 12h9M11 18h9M5.5 5v14M3 7.500L5.5 5 8 7.500M3 16.500L5.5 19 8 16.5"), "Spacing");
export const BookmarkIcon = make(p("M7 4h10v16l-5-4-5 4V4z"), "Bookmark");
export const MicIcon = make(p("M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"), "Mic");
export const SparkIcon = make(p("M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.800zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.800z"), "Spark");
