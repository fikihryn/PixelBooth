import { useCallback, useEffect, useState } from 'react'
import { denoiseFrames } from '@/utils/noiseReduction'
import { toast } from '@/components/ui/Toast'

// ==========================================
// PIXELBOOTH — useNoiseReduction
// Toggle noise reduction untuk tahap review (setelah semua frame diambil).
// - enabled        : pilihan toggle (diingat di perangkat ini)
// - processing     : true selama foto sedang diproses
// - displayFrames  : frame yang dipakai untuk preview & render final
//                    (versi denoise bila aktif, asli bila tidak)
// ==========================================

const STORAGE_KEY = 'pixelbooth.noiseReduction'

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function useNoiseReduction(frameImages: (string | null)[], active: boolean) {
  const [enabled, setEnabledState] = useState<boolean>(readPreference)
  const [denoised, setDenoised] = useState<(string | null)[] | null>(null)

  const setEnabled = useCallback((value: boolean) => {
    setEnabledState(value)
    try {
      localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
    } catch {
      // storage tidak tersedia — abaikan, toggle tetap jalan untuk sesi ini
    }
  }, [])

  useEffect(() => {
    if (!active || !enabled) {
      setDenoised(null)
      return
    }

    let cancelled = false
    setDenoised(null)

    denoiseFrames(frameImages)
      .then((result) => {
        if (!cancelled) setDenoised(result)
      })
      .catch((err) => {
        if (cancelled) return
        console.warn('Noise reduction gagal:', err)
        setEnabledState(false) // kembali ke foto asli (preferensi tersimpan tidak diubah)
        toast.error('Noise reduction gagal diterapkan. Memakai foto asli.')
      })

    return () => {
      cancelled = true
    }
  }, [active, enabled, frameImages])

  const processing = active && enabled && denoised === null
  const displayFrames = active && enabled && denoised ? denoised : frameImages

  return { enabled, setEnabled, processing, displayFrames }
}
