import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Code2,
  Globe,
  Server,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { cn, getIconGradient } from '@/lib/utils';

export const APP_ICON_MAP: Record<string, LucideIcon> = {
  book: BookOpen,
  sparkles: Sparkles,
  chart: BarChart3,
  activity: Activity,
  checkCircle: CheckCircle2,
  bookmark: Bookmark,
  server: Server,
  code: Code2,
  globe: Globe,
};

export const APP_ICON_KEYS = Object.keys(APP_ICON_MAP);

export function AppGlyph({ name, className }: { name: string; className?: string }) {
  const Icon = APP_ICON_MAP[name] ?? Globe;
  return <Icon className={cn('h-5 w-5', className)} />;
}

export function SatinAppIcon({
  icon,
  color,
  size = 'md',
  className,
}: {
  icon: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 rounded-[10px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-[14px]'
        : 'h-11 w-11 rounded-[13px]';
  const glyphClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center text-white transition-transform duration-200',
        sizeClass,
        className
      )}
      style={{
        background: getIconGradient(color),
        boxShadow: `0 8px 18px -6px ${color}66, inset 0 1px 1px rgba(255,255,255,0.38)`,
      }}
    >
      <AppGlyph name={icon} className={glyphClass} />
    </div>
  );
}
