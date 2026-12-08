import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

export type QrCameraStatus = 'loading' | 'ready' | 'unavailable' | 'denied'

// Antrekan akses kamera agar tidak bertabrakan saat komponen mount/unmount cepat
let scannerQueue: Promise<void> = Promise.resolve()

interface UseQrCameraScannerOptions {
  enabled: boolean
  onDecode: (text: string) => void | boolean | Promise<boolean | void>
}

export function useQrCameraScanner({ enabled, onDecode }: UseQrCameraScannerOptions) {
  const scannerId = useId().replace(/:/g, '')
  const [cameraStatus, setCameraStatus] = useState<QrCameraStatus>('loading')
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const onDecodeRef = useRef(onDecode)

  useEffect(() => {
    onDecodeRef.current = onDecode
  }, [onDecode])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let handled = false
    let scanner: Html5Qrcode | null = null

    const start = async () => {
      if (cancelled) return
      setCameraStatus('loading')
      scanner = new Html5Qrcode(scannerId)
      scannerRef.current = scanner

      try {
        const cameras = await Html5Qrcode.getCameras().catch(() => [])
        if (cancelled) return
        if (cameras.length === 0) {
          setCameraStatus('unavailable')
          return
        }
        const preferred =
          cameras.find((cam) => /back|rear|environment/i.test(cam.label)) ?? cameras[0]

        await scanner.start(
          preferred.id,
          { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1 },
          (decodedText) => {
            if (cancelled || handled) return
            handled = true
            void Promise.resolve(onDecodeRef.current(decodedText)).then((accepted) => {
              if (accepted === false) handled = false
            })
          },
          () => undefined
        )

        if (cancelled && scanner.isScanning) {
          await scanner.stop()
          scanner.clear()
        } else if (!cancelled) {
          setCameraStatus('ready')
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err)
          setCameraStatus(/NotAllowedError|Permission|denied/i.test(msg) ? 'denied' : 'unavailable')
        }
      }
    }

    const startTask = scannerQueue.then(start)
    scannerQueue = startTask.catch(() => undefined)

    return () => {
      cancelled = true
      const cleanup = scannerQueue.then(async () => {
        if (!scanner) return
        try {
          if (scanner.isScanning) await scanner.stop()
          scanner.clear()
        } catch {
          // Abaikan error pembersihan kamera saat unmount
        } finally {
          if (scannerRef.current === scanner) scannerRef.current = null
        }
      })
      scannerQueue = cleanup.catch(() => undefined)
    }
  }, [enabled, scannerId])

  const scanFile = async (file: File): Promise<string> => {
    const tempId = `${scannerId}-file-${Date.now()}`
    const tempEl = document.createElement('div')
    tempEl.id = tempId
    tempEl.style.display = 'none'
    document.body.appendChild(tempEl)
    try {
      const fileScanner = new Html5Qrcode(tempId)
      const result = await fileScanner.scanFile(file, false)
      try {
        fileScanner.clear()
      } catch {
        // Ignore cleanup failure on detached file scanner
      }
      return result
    } finally {
      tempEl.remove()
    }
  }

  return { scannerId, cameraStatus, scanFile }
}
