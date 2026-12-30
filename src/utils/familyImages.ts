import palaceHeroImg from '../assets/images/palace_hero_sanctuary_1795777705919.jpg';
import crestRoyalImg from '../assets/images/palace_crest_royal_1795777706363.jpg';
import crestFalconImg from '../assets/images/palace_crest_falcon_1795777704759.jpg';

export const PALACE_HERO_IMAGE = palaceHeroImg;

export const FAMILY_PRESET_CRESTS = [
  { id: 'preset:royal', label: 'شعار الأسد الملكي', src: crestRoyalImg },
  { id: 'preset:falcon', label: 'شعار الصقر الذهبي', src: crestFalconImg },
] as const;

export function resolveFamilyImageSrc(rawImage?: string | null): string {
  const clean = typeof rawImage === 'string' ? rawImage.trim() : '';
  if (!clean || clean === 'preset:royal') return crestRoyalImg;
  if (clean === 'preset:falcon') return crestFalconImg;
  return clean;
}

export async function compressFamilyImageFile(file: File, maxDim = 420): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl) throw new Error('تعذر قراءة الصورة');

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const targetW = Math.max(64, Math.round((img.width || maxDim) * scale));
        const targetH = Math.max(64, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', 0.84);
        resolve(compressed.startsWith('data:image/') ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
