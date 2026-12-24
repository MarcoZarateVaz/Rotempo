// One icon set for the whole app (lucide, bundled locally: no icon font or CDN).
// All decorative: pair them with text or an aria-label on the control.
import type { ComponentType, SVGProps } from 'react'
import {
  CalendarDays,
  AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, BarChart3, Camera, Check, CheckCircle2,
  ChevronLeft, ChevronRight, Circle, ClipboardCheck, ClipboardList, Clock, Copy, Delete, Download, Eye,
  FileText, FolderOpen, Gauge, Hourglass, Image, Inbox, LayoutDashboard, ListChecks, Loader, Mic, Moon,
  Package, PackageCheck, Pause, PenLine, Pencil, Play, Plus, Printer, RefreshCw, Settings, Shield,
  SkipForward, Square, Star, Sun, Type, Undo2, Wrench, X, AlarmClock, Microscope, Cog, Bolt, Timer, BookOpen, File,
  Users, UserRound, LogIn, LogOut, ArrowRightLeft, Trash2, Minus, Activity, Table2, Share2, Ellipsis, RotateCcw, FlaskConical,
  Droplet, ChevronDown, ChevronUp, ScanQrCode, MessageSquareText, Brush, Redo2, Eraser, RectangleHorizontal, RulerDimensionLine, Move, FileSpreadsheet, Upload, House, Split,
  Crop, ZoomIn, ZoomOut, Search, SlidersHorizontal, Send, Smartphone, Shapes, HardDriveDownload, Ruler, Utensils,
} from 'lucide-react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string }
type Lucide = ComponentType<IconProps>

const make = (C: Lucide, defaults: IconProps = {}) => {
  const Icon = (p: IconProps) => <C size={20} strokeWidth={2} aria-hidden {...defaults} {...p} />
  return Icon
}

export const SunIcon = make(Sun)
export const MoonIcon = make(Moon)
export const WrenchIcon = make(Wrench)
export const GaugeIcon = make(Gauge)
export const RulerIcon = make(Ruler)
export const SettingsIcon = make(Settings)
export const ShieldIcon = make(Shield)
export const AlertIcon = make(AlertTriangle)
export const CheckIcon = make(Check)
export const CheckCircleIcon = make(CheckCircle2)
export const DashboardIcon = make(LayoutDashboard)
export const JobsIcon = make(ClipboardList)
export const ClockIcon = make(Clock)
export const TimerIcon = make(Timer)
export const ChartIcon = make(BarChart3)
export const FolderIcon = make(FolderOpen)
export const FileIcon = make(FileText)
export const FilePlainIcon = make(File)
export const BookIcon = make(BookOpen)
export const PlayIcon = make(Play)
export const PauseIcon = make(Pause)
export const StopIcon = make(Square)
export const NextIcon = make(SkipForward)
export const PlusIcon = make(Plus)
export const UndoIcon = make(Undo2)
export const NoteIcon = make(PenLine)
export const CameraIcon = make(Camera)
export const ImageIcon = make(Image)
export const PencilIcon = make(Pencil)
export const PrinterIcon = make(Printer)
export const ShareIcon = make(Share2)
export const DownloadIcon = make(Download)
export const MicIcon = make(Mic)
export const EyeIcon = make(Eye)
export const InboxIcon = make(Inbox)
export const PackageIcon = make(Package)
export const PackageCheckIcon = make(PackageCheck)
export const HourglassIcon = make(Hourglass)
export const MicroscopeIcon = make(Microscope)
export const CogIcon = make(Cog)
export const AlarmIcon = make(AlarmClock)
export const ChecklistIcon = make(ListChecks)
export const ClipboardCheckIcon = make(ClipboardCheck)
export const BoltIcon = make(Bolt)
export const StarIcon = make(Star)
export const XIcon = make(X)
export const DropletIcon = make(Droplet)
export const UpIcon = make(ArrowUp)
export const DownIcon = make(ArrowDown)
export const BackIcon = make(ArrowLeft)
export const ArrowIcon = make(ArrowUpRight)
export const CircleIcon = make(Circle)
export const TextIcon = make(Type)
export const CopyIcon = make(Copy)
export const RefreshIcon = make(RefreshCw)
export const SpinnerIcon = make(Loader)
export const DeleteKeyIcon = make(Delete)
export const PrevIcon = make(ChevronLeft)
export const NextChevronIcon = make(ChevronRight)
export const UsersIcon = make(Users)
export const UserIcon = make(UserRound)
export const PunchInIcon = make(LogIn)
export const PunchOutIcon = make(LogOut)
export const SwitchIcon = make(ArrowRightLeft)
export const TrashIcon = make(Trash2)
export const MinusIcon = make(Minus)
export const HealthIcon = make(Activity)
export const TableIcon = make(Table2)
export const MoreIcon = make(Ellipsis)
export const ReopenIcon = make(RotateCcw)
export const ExpandIcon = make(ChevronDown)
export const QrIcon = make(ScanQrCode)
export const CollapseIcon = make(ChevronUp)
export const SampleIcon = make(FlaskConical)
export const CommentIcon = make(MessageSquareText)
export const BrushIcon = make(Brush)
export const RedoIcon = make(Redo2)
export const EraserIcon = make(Eraser)
export const RectIcon = make(RectangleHorizontal)
export const DimensionIcon = make(RulerDimensionLine)
export const ShapesIcon = make(Shapes)
export const MoveIcon = make(Move)
export const CropIcon = make(Crop)
export const ZoomInIcon = make(ZoomIn)
export const ZoomOutIcon = make(ZoomOut)
export const CalendarIcon = make(CalendarDays)
export const SpreadsheetIcon = make(FileSpreadsheet)
export const UploadIcon = make(Upload)
export const HomeIcon = make(House)
export const SplitIcon = make(Split)
export const SearchIcon = make(Search)
export const UtensilsIcon = make(Utensils)
export const FilterIcon = make(SlidersHorizontal)
export const PhoneIcon = make(Smartphone)
export const SaveIcon = make(HardDriveDownload)
export const SendIcon = make(Send)
