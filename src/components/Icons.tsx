import {
  CalendarDays,
  Check,
  Clock,
  FileText,
  Fuel,
  HardHat,
  Home,
  Megaphone,
  PaintBucket,
  PaintRoller,
  ShieldCheck,
  Smartphone,
  Sofa,
  Sparkles,
  Tag,
  Users,
  Warehouse,
  Wrench,
} from "lucide-react";
import type { ExpenseCategory, JobStatus, JobType } from "../types";
import { getCategoryMeta } from "../lib/fiken";
import { getStatusStyle } from "../lib/jobs";

export function JobTypeBadge({ jobType, size = 36 }: { jobType: JobType; size?: number }) {
  const radius = size >= 36 ? 11 : 10;
  const iconSize = size >= 36 ? 18 : 16;

  if (jobType === "workshop") {
    return (
      <div
        className="shrink-0 flex items-center justify-center"
        style={{ width: size, height: size, borderRadius: radius, background: "#EBF2FF", color: "#1554D6" }}
        aria-hidden="true"
      >
        <Warehouse size={iconSize} strokeWidth={1.85} />
      </div>
    );
  }
  if (jobType === "interior") {
    return (
      <div
        className="shrink-0 flex items-center justify-center"
        style={{ width: size, height: size, borderRadius: radius, background: "#FEF7E0", color: "#8A6200" }}
        aria-hidden="true"
      >
        <Sofa size={iconSize} strokeWidth={1.85} />
      </div>
    );
  }
  return (
    <div
      className="shrink-0 flex items-center justify-center"
      style={{ width: size, height: size, borderRadius: radius, background: "#FFF0E9", color: "#C2410C" }}
      aria-hidden="true"
    >
      <Home size={iconSize} strokeWidth={1.85} />
    </div>
  );
}

export function StatusPill({ status }: { status: JobStatus }) {
  const st = getStatusStyle(status);
  const renderIcon = () => {
    switch (st.iconKey) {
      case "booked":
        return <CalendarDays size={11} strokeWidth={2.2} />;
      case "progress":
        return <PaintRoller size={11} strokeWidth={2.2} />;
      case "invoiced":
        return <Clock size={11} strokeWidth={2.2} />;
      case "paid":
        return <Check size={11} strokeWidth={2.4} />;
      case "quoted":
        return <FileText size={11} strokeWidth={2.2} />;
      default:
        return <Sparkles size={11} strokeWidth={2.2} />;
    }
  };

  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0"
      style={{
        height: 20,
        padding: "0 7px 0 5px",
        borderRadius: 10,
        background: st.bg,
        color: st.text,
        fontSize: 11,
        fontWeight: 700,
        lineHeight: 1,
      }}
    >
      {renderIcon()}
      <span>{st.shortLabel}</span>
    </span>
  );
}

export function ExpenseCategoryBadge({ category, size = 32 }: { category: ExpenseCategory; size?: number }) {
  const meta = getCategoryMeta(category);
  const iconSize = size >= 36 ? 18 : 16;

  const renderIcon = () => {
    switch (category) {
      case "paint_materials":
        return <PaintBucket size={iconSize} strokeWidth={1.85} />;
      case "subcontractor":
        return <Users size={iconSize} strokeWidth={1.85} />;
      case "workshop":
        return <Warehouse size={iconSize} strokeWidth={1.85} />;
      case "tools_equipment":
        return <Wrench size={iconSize} strokeWidth={1.85} />;
      case "workwear_gear":
        return <HardHat size={iconSize} strokeWidth={1.85} />;
      case "phone_software":
        return <Smartphone size={iconSize} strokeWidth={1.85} />;
      case "van_fuel":
        return <Fuel size={iconSize} strokeWidth={1.85} />;
      case "ads":
        return <Megaphone size={iconSize} strokeWidth={1.85} />;
      case "insurance_fees":
        return <ShieldCheck size={iconSize} strokeWidth={1.85} />;
      default:
        return <Tag size={iconSize} strokeWidth={1.85} />;
    }
  };

  return (
    <div
      className="shrink-0 flex items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        background: meta.tintBg,
        color: meta.tintText,
      }}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}
