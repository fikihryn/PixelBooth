import React from 'react'
import { Sparkles } from 'lucide-react'
import { Spinner } from '@/components/ui/StatusBadge'

// ==========================================
// Noise Reduction Toggle — switch ON/OFF untuk tahap review foto
// variant "default": tema PixelBooth (pb-*)
// variant "dark"   : overlay gelap (Fullscreen session)
// ==========================================

interface NoiseReductionToggleProps {
  enabled: boolean
  onChange: (value: boolean) => void
  processing?: boolean
  disabled?: boolean
  variant?: 'default' | 'dark'
  className?: string
}

const styles = {
  default: {
    wrap: 'bg-pb-bg border-pb-border',
    icon: 'text-pb-text-secondary',
    title: 'text-pb-text',
    sub: 'text-pb-text-muted',
    trackOff: 'bg-pb-border-strong',
  },
  dark: {
    wrap: 'bg-white/5 border-white/10',
    icon: 'text-white/70',
    title: 'text-white',
    sub: 'text-white/60',
    trackOff: 'bg-white/20',
  },
} as const

export const NoiseReductionToggle: React.FC<NoiseReductionToggleProps> = ({
  enabled,
  onChange,
  processing = false,
  disabled = false,
  variant = 'default',
  className = '',
}) => {
  const s = styles[variant]

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 w-full ${s.wrap} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {processing ? (
          <Spinner size="sm" className={`shrink-0 ${s.icon}`} />
        ) : (
          <Sparkles size={18} className={`shrink-0 ${s.icon}`} />
        )}
        <div className="min-w-0 text-left">
          <p className={`text-sm font-semibold leading-tight ${s.title}`}>Noise Reduction</p>
          <p className={`text-xs mt-0.5 ${s.sub}`}>
            {processing ? 'Memproses foto...' : 'Kurangi bintik/grain pada foto'}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Noise Reduction"
        disabled={disabled}
        onClick={() => onChange(!enabled)}
        className={`relative shrink-0 w-12 h-7 rounded-full transition-colors disabled:opacity-50 ${
          enabled ? 'bg-[#FF7836]' : s.trackOff
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform ${
            enabled ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}
