import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { log } from './log'

/**
 * `window.GHHostelsCamera` (the name the web app feature-detects in
 * apps/web/lib/native/use-camera.ts). Installed on every page: each page
 * load gets a fresh `window`.
 */
export function setupCameraBridge(): void {
  ;(window as any).GHHostelsCamera = {
    isAvailable: true,
    async takePhoto(): Promise<{ dataUrl: string; format: string } | null> {
      try {
        const photo = await Camera.getPhoto({
          quality:      80,
          width:        2000, // keeps uploads small on mobile data
          allowEditing: false,
          correctOrientation: true,
          resultType:   CameraResultType.DataUrl,
          source:       CameraSource.Prompt, // camera or library
          promptLabelHeader: 'Add a photo',
          promptLabelPhoto:  'Choose from library',
          promptLabelPicture: 'Take a photo',
        })
        return { dataUrl: photo.dataUrl ?? '', format: photo.format }
      } catch (err) {
        log.info('camera: cancelled or failed', { err: String(err) })
        return null
      }
    },
  }
}
