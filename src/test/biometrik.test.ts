import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILES, mmToPx, pxToMm } from '../data/profiles';
import {
  computeAutoFrameTransform,
  computeProjectedFaceMetrics,
  outputPointToSource,
  projectPointToOutput,
} from '../features/face-detection/autoFraming';
import { setJpegDpi, setPngDpi } from '../features/export/dpiMetadata';
import { fitWithinDimension } from '../utils/imageUtils';
import {
  createFallbackFaceDetection,
  refineFaceWithSegmentation,
} from '../features/face-detection/faceDetectionService';
import {
  createRetouchOverlay,
  paintRetouchOverlay,
} from '../features/background-removal/backgroundRemovalService';
import { FaceDetectionResult, SegmentationResult } from '../types/photo';

describe('Fotoğraf Profilleri ve Ölçü Hesapları', () => {
  it('Türkiye biyometrik profili 50x60 mm @ 300 DPI (591x709 px) olmalıdır', () => {
    const tr = DEFAULT_PROFILES.find((p) => p.id === 'tr-biometric');
    expect(tr).toBeDefined();
    expect(tr?.widthMm).toBe(50);
    expect(tr?.heightMm).toBe(60);
    expect(tr?.targetWidthPx).toBe(591);
    expect(tr?.targetHeightPx).toBe(709);
    expect(tr?.dpi).toBe(300);
  });

  it('ABD vize profili 600x600 px ve 240 KB altı sınırına sahip olmalıdır', () => {
    const us = DEFAULT_PROFILES.find((p) => p.id === 'us-visa');
    expect(us).toBeDefined();
    expect(us?.targetWidthPx).toBe(600);
    expect(us?.targetHeightPx).toBe(600);
    expect(us?.maxFileSizeKb).toBe(240);
    expect(us?.defaultFormat).toBe('image/jpeg');
  });

  it('MEBBİS profili 394x512 px olarak tanımlanmalıdır', () => {
    const mebbis = DEFAULT_PROFILES.find((p) => p.id === 'mebbis');
    expect(mebbis).toBeDefined();
    expect(mebbis?.targetWidthPx).toBe(394);
    expect(mebbis?.targetHeightPx).toBe(512);
  });

  it('mmToPx ve pxToMm dönüşümleri tutarlı olmalıdır', () => {
    expect(mmToPx(35, 300)).toBe(413);
    expect(mmToPx(45, 300)).toBe(531);
    expect(pxToMm(591, 300)).toBeCloseTo(50, 0);
  });
});

describe('Akıllı Kadrajlama, Hibrit Kafa Tepesi ve Yüz Projeksiyonu', () => {
  it('Algılanan yüzü seçili profilin ideal göz ve baş oranına hizalar', () => {
    const tr = DEFAULT_PROFILES.find((p) => p.id === 'tr-biometric')!;
    const mockFace: FaceDetectionResult = {
      detected: true,
      faceCount: 1,
      centerX: 0.44,
      centerY: 0.45,
      eyeLineY: 0.4,
      leftEye: { x: 0.39, y: 0.4 },
      rightEye: { x: 0.49, y: 0.4 },
      headTopY: 0.25,
      hairTopY: 0.25,
      chinY: 0.61,
      foreheadY: 0.32,
      headHeightRatio: 0.36,
      rollDegrees: 2.0,
      hasShoulderRoom: true,
      source: 'mediapipe',
    };

    const transform = computeAutoFrameTransform(mockFace, 1200, 1600, tr);
    const metrics = computeProjectedFaceMetrics(
      mockFace,
      1200,
      1600,
      tr.targetWidthPx,
      tr.targetHeightPx,
      transform,
    );

    expect(metrics.centerX).toBeCloseTo(0.5, 1);
    expect(metrics.eyeLineY).toBeCloseTo(tr.eyeTopRatioRange.ideal, 1);
    expect(metrics.headHeightRatio).toBeGreaterThanOrEqual(tr.headRatioRange.min);
    expect(metrics.headHeightRatio).toBeLessThanOrEqual(tr.headRatioRange.max);
    expect(Math.abs(metrics.effectiveRollDegrees)).toBeLessThan(0.5);
  });

  it('Kel ve kabarık saçlı kişilerde maske üst sınırıyla hibrit tepe ölçümü yapar', () => {
    const mw = 40;
    const mh = 50;
    const mask = new Float32Array(mw * mh);
    // Kişi kafası y=9..49 (0.18..1.0), merkez x=14..26
    for (let y = 9; y < mh; y += 1) {
      for (let x = 14; x <= 26; x += 1) {
        mask[y * mw + x] = 0.95;
      }
    }
    const seg: SegmentationResult = {
      width: mw,
      height: mh,
      mask,
      source: 'mediapipe',
    };

    const curlyFace: FaceDetectionResult = {
      detected: true,
      faceCount: 1,
      centerX: 0.5,
      centerY: 0.48,
      eyeLineY: 0.44,
      leftEye: { x: 0.42, y: 0.44 },
      rightEye: { x: 0.58, y: 0.44 },
      headTopY: 0.28,
      hairTopY: 0.28,
      chinY: 0.65,
      foreheadY: 0.35,
      headHeightRatio: 0.37,
      rollDegrees: 0,
      hasShoulderRoom: true,
      source: 'mediapipe',
    };

    const refined = refineFaceWithSegmentation(curlyFace, seg);
    expect(refined.topSource).toBe('mask-hybrid');
    expect(refined.hairTopY).toBeCloseTo(9 / mh, 2);

    const tr = DEFAULT_PROFILES[0];
    const transform = computeAutoFrameTransform(refined, 1000, 1250, tr);
    const metrics = computeProjectedFaceMetrics(
      refined,
      1000,
      1250,
      tr.targetWidthPx,
      tr.targetHeightPx,
      transform,
    );
    // Kıvırcık saç tepe noktası üst sınırdan kesilmemeli
    expect(metrics.hairTopY).toBeGreaterThanOrEqual(0.05);
  });

  it('Ters koordinat dönüşümü (outputPointToSource) zoom ve döndürme altında tutarlıdır', () => {
    const transform = { zoom: 1.45, offsetX: 0.08, offsetY: -0.05, rotation: 6 };
    const outPt = projectPointToOutput(0.37, 0.42, 1200, 1600, 591, 709, transform);
    const backPt = outputPointToSource(
      outPt.x,
      outPt.y,
      1200,
      1600,
      591,
      709,
      transform,
    );
    expect(backPt.x).toBeCloseTo(0.37, 4);
    expect(backPt.y).toBeCloseTo(0.42, 4);
  });

  it('Yüz algılanamadığında varsayılan güvenli dönüşüm döner', () => {
    const tr = DEFAULT_PROFILES[0];
    const fallback = createFallbackFaceDetection('Test');
    const transform = computeAutoFrameTransform(fallback, 1000, 1200, tr);
    expect(transform).toEqual({ zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 });
  });
});

describe('Saç/Kenar Rötüş Fırçası Katmanı', () => {
  it('Saçı koru (keep) ve fon temizle (erase) fırça darbelerini doğru işaretler', () => {
    const overlay = createRetouchOverlay(1200, 1600);
    const kept = paintRetouchOverlay(overlay, 0.5, 0.3, 0.08, 'keep');
    expect(kept).toBe(true);
    const cx = Math.floor(0.5 * overlay.width);
    const cy = Math.floor(0.3 * overlay.height);
    expect(overlay.data[cy * overlay.width + cx]).toBeGreaterThan(0.5);

    const erased = paintRetouchOverlay(overlay, 0.2, 0.2, 0.08, 'erase');
    expect(erased).toBe(true);
    const ex = Math.floor(0.2 * overlay.width);
    const ey = Math.floor(0.2 * overlay.height);
    expect(overlay.data[ey * overlay.width + ex]).toBeLessThan(-0.5);
  });
});

describe('DPI Metadata ve Görsel Ölçekleme', () => {
  it('JPEG JFIF başlığına 300 DPI yazar', () => {
    const sampleJpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x00, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
    ]);
    const out = setJpegDpi(sampleJpeg, 300);
    expect(out[13]).toBe(1);
    expect((out[14] << 8) | out[15]).toBe(300);
    expect((out[16] << 8) | out[17]).toBe(300);
  });

  it('JFIF APP0 olmayan JPEG verisine APP0 segmenti ekler', () => {
    const rawJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0xff, 0xd9]);
    const out = setJpegDpi(rawJpeg, 300);
    expect(out.length).toBe(rawJpeg.length + 18);
    expect(out[2]).toBe(0xff);
    expect(out[3]).toBe(0xe0);
    expect((out[14] << 8) | out[15]).toBe(300);
  });

  it('PNG dosyasına geçerli pHYs 300 DPI chunk ekler', () => {
    const png = new Uint8Array(8 + 25 + 12);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    png[11] = 13;
    png.set([0x49, 0x48, 0x44, 0x52], 12);
    png.set([0x49, 0x45, 0x4e, 0x44], 37);

    const out = setPngDpi(png, 300);
    expect(out.length).toBe(png.length + 21);
    const type = String.fromCharCode(out[37], out[38], out[39], out[40]);
    expect(type).toBe('pHYs');
    const ppm = ((out[41] << 24) | (out[42] << 16) | (out[43] << 8) | out[44]) >>> 0;
    expect(ppm).toBe(Math.round(300 / 0.0254));
    expect(out[49]).toBe(1);
  });

  it('Çok büyük görselleri en-boy oranını koruyarak sınırlar', () => {
    const scaled = fitWithinDimension(4000, 3000, 1800);
    expect(scaled).toEqual({ width: 1800, height: 1350 });
  });
});
