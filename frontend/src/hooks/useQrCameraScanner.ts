import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

export type QrCameraStatus = 'loading' | 'ready' | 'unavailable' | 'denied' | 'policy-blocked'

type DocumentWithPolicy = Document & {
  permissionsPolicy?: { allowsFeature?: (feature: string) => boolean }
  featurePolicy?: { allowsFeature?: (feature: string) => boolean }
}

function isCameraBlockedByPolicy(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as DocumentWithPolicy
  const checker = doc.permissionsPolicy ?? doc.featurePolicy
  if (typeof checker?.allowsFeature === 'function') {
    try {
      return checker.allowsFeature('camera') === false
    } catch {
      return false
    }
  }
  return false
}

// Antrekan akses kamera agar tidak bertabrakan saat komponen mount/unmount cepat
let scannerQueue: Promise<void> = Promise.resolve()

interface UseQrCameraScannerOptions {
  enabled: boolean
  onDecode: (text: string) => void | boolean | Promise<boolean | void>
}

function isCameraPermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err)
  return /NotAllowedError|PermissionDeniedError|Permission|denied|dismissed|SecurityError/i.test(msg)
}

export function useQrCameraScanner({ enabled, onDecode }: UseQrCameraScannerOptions) {
  const scannerId = useId().replace(/:/g, '')
  const [cameraStatus, setCameraStatus] = useState<QrCameraStatus>('loading')
  const [retryToken, setRetryToken] = useState(0)
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const onDecodeRef = useRef(onDecode)

  useEffect(() => {
    onDecodeRef.current = onDecode
  }, [onDecode])

  const requestCamera = useCallback(async () => {
    if (isCameraBlockedByPolicy()) {
      setCameraStatus('policy-blocked')
      return
    }
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        // Panggil getUserMedia langsung dalam handler klik agar browser selalu memicu popup izin kamera
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'environment' },
        })
        stream.getTracks().forEach((track) => track.stop())
      } catch (err) {
        if (isCameraPermissionError(err)) {
          setCameraStatus('denied')
          return
        }
      }
    }
    setRetryToken((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let handled = false
    let scanner: Html5Qrcode | null = null

    const start = async () => {
      if (cancelled) return
      if (isCameraBlockedByPolicy()) {
        setCameraStatus('policy-blocked')
        return
      }
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('unavailable')
        return
      }

      setCameraStatus('loading')
      scanner = new Html5Qrcode(scannerId)
      scannerRef.current = scanner

      const scanConfig = { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1 }
      const onSuccess = (decodedText: string) => {
        if (cancelled || handled) return
        handled = true
        void Promise.resolve(onDecodeRef.current(decodedText)).then((accepted) => {
          if (accepted === false) handled = false
        })
      }

      try {
        try {
          // Langsung start dengan facingMode environment agar memicu prompt izin kamera sekali jalan
          await scanner.start({ facingMode: 'environment' }, scanConfig, onSuccess, () => undefined)
        } catch (primaryErr) {
          if (cancelled || isCameraPermissionError(primaryErr)) {
            throw primaryErr
          }
          const cameras = await Html5Qrcode.getCameras()
          if (cancelled) return
          if (cameras.length === 0) {
            setCameraStatus('unavailable')
            return
          }
          const preferred =
            cameras.find((cam) => /back|rear|environment/i.test(cam.label)) ?? cameras[0]
          await scanner.start(preferred.id, scanConfig, onSuccess, () => undefined)
        }

        if (cancelled && scanner.isScanning) {
          await scanner.stop()
          scanner.clear()
        } else if (!cancelled) {
          setCameraStatus('ready')
        }
      } catch (err) {
        if (!cancelled) {
          if (isCameraBlockedByPolicy()) {
            setCameraStatus('policy-blocked')
          } else {
            setCameraStatus(isCameraPermissionError(err) ? 'denied' : 'unavailable')
          }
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
  }, [enabled, scannerId, retryToken])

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

  return { scannerId, cameraStatus, requestCamera, scanFile }
}
