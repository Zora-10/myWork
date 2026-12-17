import {
  House,
  ListChecks,
  CalendarDays,
  Folders,
  LayoutGrid,
  MessagesSquare,
  Users,
  NotebookPen,
  BookOpen,
  FileChartColumn,
  ChartNoAxesCombined,
  Sparkles,
  Search,
  Bell,
  History,
  Archive,
  Trash2,
  Settings,
  Plus,
  Sun,
  CheckCheck,
  Clock3,
  Flag,
  Star,
  ChartColumn,
  PenLine,
  Cloud,
  Heart,
  Flower2,
  ArrowUpRight,
  Target,
  Inbox,
  Columns3,
  Bookmark,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  RefreshCw,
  LockKeyhole,
  RotateCcw,
  CalendarCheck,
  CalendarRange,
  UserRound,
  TriangleAlert,
  Layers,
  Milestone,
  ShieldCheck,
  StickyNote,
  FolderOpen,
  Check,
  CloudUpload,
  CloudDownload,
  ClipboardList,
  CalendarPlus,
  BookMarked,
  Smile,
  FileText,
  Hash,
  Timer,
} from "lucide";
const symbols: Record<string, typeof House> = {
  Home: House,
  Tasks: ListChecks,
  Calendar: CalendarDays,
  Projects: Folders,
  More: LayoutGrid,
  "Follow-ups": MessagesSquare,
  Meetings: Users,
  Notes: NotebookPen,
  Glossary: BookOpen,
  Reports: FileChartColumn,
  Analytics: ChartNoAxesCombined,
  "AI Assistant": Sparkles,
  Search,
  Notifications: Bell,
  Timeline: History,
  Archive,
  Trash: Trash2,
  Settings,
  Plus,
  Sun,
  CheckCheck,
  Clock3,
  Flag,
  Star,
  ChartColumn,
  PenLine,
  Cloud,
  Heart,
  Flower2,
  ArrowUpRight,
  Target,
  Inbox,
  Columns3,
  Bookmark,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  RefreshCw,
  LockKeyhole,
  RotateCcw,
  CalendarCheck,
  CalendarRange,
  UserRound,
  TriangleAlert,
  Layers,
  Milestone,
  ShieldCheck,
  StickyNote,
  FolderOpen,
  Check,
  CloudUpload,
  CloudDownload,
  ClipboardList,
  CalendarPlus,
  BookMarked,
  Smile,
  FileText,
  Hash,
  Timer,
};
export function icon(name: string, size = 20) {
  const shape = symbols[name] || Sparkles;
  return `<svg class="glyph" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${shape
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .map(([k, v]) => `${k}="${v}"`)
          .join(" ")}/>`,
    )
    .join("")}</svg>`;
}
export const bunny = `<svg class="bunny" viewBox="0 0 330 168" aria-hidden="true">
<g fill="#fff" opacity=".78"><path d="M12 66q-1-14 15-14c2-22 36-23 40 0q16-1 17 14Z"/><path d="M241 39q2-11 13-10c4-18 28-16 30 0q14 0 14 10Z"/></g>
<ellipse cx="174" cy="148" rx="132" ry="10" fill="#9f84cc" opacity=".22"/>
<g stroke="#654966" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
<path fill="#fffaf5" d="M119 134Q89 125 93 92Q95 70 116 60C86 4 124-9 142 53Q155 50 170 54C178-9 221 3 194 62Q220 74 218 104Q215 125 197 133Z"/>
<path stroke="#ffbfcc" stroke-width="8" d="M122 48l-8-20m69 20 6-21"/>
<g fill="#ffb6c1" stroke="none"><ellipse cx="119" cy="105" rx="11" ry="6"/><ellipse cx="192" cy="105" rx="11" ry="6"/></g>
<path stroke-width="7" d="M130 91v5m51-5v5"/><path fill="none" d="M148 101q4 7 8 0q4 7 8 0"/>
<path fill="#ffce71" d="M197 56q14-8 13 5q13 4 2 12q-1 13-13 5q-12 5-10-7q-11-8 2-11q0-7 6-4Z"/><circle fill="#fff" cx="200" cy="67" r="4"/>
<path fill="#b39be5" d="M81 125h146l13 22H73Z"/><path fill="#fffcf5" d="M84 143l9-23q39-6 62 5q23-10 63-5l9 23q-51-4-72 4q-32-9-71-4Z"/><path d="M155 125v20"/>
<path fill="#ffca75" d="M95 85l35 46 1 8-9-3-36-45Z"/><path fill="#ff97ac" d="M86 91q-10-11 0-14q4-2 9 8Z"/>
<g fill="#fffaf5"><ellipse cx="110" cy="120" rx="15" ry="11" transform="rotate(-23 110 120)"/><ellipse cx="199" cy="120" rx="15" ry="11" transform="rotate(19 199 120)"/></g>
<path fill="#9fdfc4" d="M251 112l3 29h29l4-29Z"/><path fill="#89d7ac" d="M269 111q-34-2-28-24 21-2 28 24-4-34 25-37 7 24-25 37Z"/>
<path fill="#ffb4c6" d="M52 101C21 83 49 70 54 85C66 71 82 92 52 101Z"/>
</g><path fill="#ffcd64" d="M75 15l4 12 11 4-11 4-4 12-4-12-11-4 11-4Zm155 33 3 8 8 3-8 3-3 9-3-9-8-3 8-3Z"/>
</svg>`;
