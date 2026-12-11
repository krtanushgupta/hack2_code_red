import { Building2, HardHat, Sparkles, Users } from 'lucide-react';
import { useAgnesHoverContext } from './agnes/AgnesHoverContext';
import type { AccountRole } from '../types';

interface DemoPersonaSwitcherProps {
  activeRole: AccountRole;
  onSelectRole: (role: AccountRole) => void;
  theme?: 'dark' | 'light';
  compact?: boolean;
}

const ROLE_OPTIONS: {
  role: AccountRole;
  label: string;
  title: string;
  detail: string;
  icon: typeof Building2;
}[] = [
  {
    role: 'builder',
    label: 'Builder',
    title: 'Builder Command Dashboard',
    detail:
      'Switch immediately to Builder oversight: projects, assigned contractors, attendance locks, cash verification, and disputes.',
    icon: Building2,
  },
  {
    role: 'contractor',
    label: 'Contractor',
    title: 'Contractor Operations Dashboard',
    detail:
      'Switch immediately to Contractor view: crew roster, site assignments, shift marking, work OTPs, and simulated wage payouts.',
    icon: Users,
  },
  {
    role: 'worker',
    label: 'Worker',
    title: 'Worker Wage & Shift Dashboard',
    detail:
      'Switch immediately to Worker view: active assignment, today shift & OTP check-in, wage ledger, cash verification, and disputes.',
    icon: HardHat,
  },
];

export function DemoPersonaSwitcher({
  activeRole,
  onSelectRole,
  theme = 'dark',
  compact = false,
}: DemoPersonaSwitcherProps) {
  const hoverCtx = useAgnesHoverContext();
  const isLight = theme === 'light';

  return (
    <div
      role="group"
      aria-label="Account role dashboard switcher"
      data-testid="role-switcher"
      className={`inline-flex items-center gap-1 rounded-xl p-1 border ${
        isLight
          ? 'bg-white/95 border-zinc-900/12 shadow-xs'
          : 'bg-white/[0.06] backdrop-blur-md border-white/[0.14]'
      }`}
    >
      {!compact && (
        <span
          className={`hidden xl:inline-flex items-center gap-1 px-2 text-[10px] font-mono uppercase tracking-wider ${
            isLight ? 'text-zinc-500' : 'text-zinc-400'
          }`}
        >
          <Sparkles className="w-3 h-3 text-red-500" />
          Role
        </span>
      )}
      {ROLE_OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = activeRole === option.role;
        return (
          <button
            key={option.role}
            type="button"
            data-testid={`role-switch-${option.role}`}
            onClick={() => onSelectRole(option.role)}
            onMouseEnter={() =>
              hoverCtx?.scheduleHoverExplanation({
                id: `demo-role-${option.role}`,
                title: option.title,
                detail: option.detail,
                state: option.role === 'worker' ? 'greeting' : 'listening',
              })
            }
            onMouseLeave={() => hoverCtx?.clearHoverExplanation(`demo-role-${option.role}`)}
            onFocus={() =>
              hoverCtx?.scheduleHoverExplanation({
                id: `demo-role-${option.role}`,
                title: option.title,
                detail: option.detail,
                state: option.role === 'worker' ? 'greeting' : 'listening',
              })
            }
            onBlur={() => hoverCtx?.clearHoverExplanation(`demo-role-${option.role}`)}
            aria-pressed={active}
            title={option.title}
            className={`${compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 sm:px-3 py-1.5 text-xs'} font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              active
                ? isLight
                  ? 'bg-red-700 text-white shadow-xs ring-1 ring-red-700/30'
                  : 'bg-red-600 text-white shadow-xs ring-1 ring-red-400/50'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-900/5'
                  : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
