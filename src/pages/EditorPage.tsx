import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EditorAdjustments,
  EditorTransform,
  FaceDetectionResult,
  PhotoProfile,
  ProfileId,
  RetouchBrushMode,
  SegmentationResult,
  SourceImageData,
  ValidationSummary,
} from '../types/photo';
import { loadHtmlImage } from '../utils/imageUtils';
import {
  createFallbackFaceDetection,
  detectFaceInImage,
  refineFaceWithSegmentation,
} from '../features/face-detection/faceDetectionService';
import {
  computeAutoFrameTransform,
  outputPointToSource,
} from '../features/face-detection/autoFraming';
import {
  buildWhiteBackgroundSourceCanvas,
  createRetouchOverlay,
  paintRetouchOverlay,
  RetouchMaskOverlay,
  segmentPersonFromImage,
} from '../features/background-removal/backgroundRemovalService';
import {
  applyAutoEnhanceToAdjustments,
  computeBiometricAutoEnhance,
} from '../features/editor/autoEnhanceService';
import { renderEditedPhotoToCanvas } from '../features/editor/editorRenderer';
import { evaluatePhotoCompliance } from '../features/validation/validationService';
import {
  exportBiometricPhoto,
  ExportOptions,
  ExportResult,
  triggerBlobDownload,
} from '../features/export/exportService';
import { ProfileEditorPanel } from '../features/editor/ProfileEditorPanel';
import {
  ApprovalStatus,
  EditorCanvasPreview,
} from '../features/editor/EditorCanvasPreview';
import { EditorControls } from '../features/editor/EditorControls';
import { ValidationPanel } from '../features/validation/ValidationPanel';
import { ExportPanel } from '../features/export/ExportPanel';

interface EditorPageProps {
  sourceImage: SourceImageData;
  profiles: PhotoProfile[];
  activeProfile: PhotoProfile;
  onSelectProfile: (id: ProfileId) => void;
  onUpdateProfile: (updated: PhotoProfile) => void;
}

const DEFAULT_ADJUSTMENTS: EditorAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  wbRed: 1,
  wbGreen: 1,
  wbBlue: 1,
  whiteBackground: true,
  edgeRefinement: true,
  edgeFeather: 45,
  maskThreshold: 50,
};

export const EditorPage: React.FC<EditorPageProps> = ({
  sourceImage,
  profiles,
  activeProfile,
  onSelectProfile,
  onUpdateProfile,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const retouchOverlayRef = useRef<RetouchMaskOverlay | null>(null);
  const preAutoSnapshotRef = useRef<{
    transform: EditorTransform;
    adjustments: EditorAdjustments;
  } | null>(null);

  const [imageReady, setImageReady] = useState(false);
  const [analyzingAi, setAnalyzingAi] = useState(true);
  const [faceDetection, setFaceDetection] = useState<FaceDetectionResult>(() =>
    createFallbackFaceDetection(),
  );
  const [segmentation, setSegmentation] = useState<SegmentationResult | null>(null);

  const [transform, setTransform] = useState<EditorTransform>({
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
  });
  const [adjustments, setAdjustments] = useState<EditorAdjustments>(DEFAULT_ADJUSTMENTS);

  const [brushMode, setBrushMode] = useState<RetouchBrushMode>('none');
  const [brushSizePx, setBrushSizePx] = useState<number>(22);
  const [retouchVersion, setRetouchVersion] = useState<number>(0);

  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('idle');
  const [autoEnhanceNotes, setAutoEnhanceNotes] = useState<string[]>([]);

  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: activeProfile.defaultFormat,
    jpegQuality: 0.9,
    targetMaxKb: activeProfile.maxFileSizeKb,
    layout: 'single',
  });

  const [validationSummary, setValidationSummary] =
    useState<ValidationSummary | null>(null);
  const [estimatedSizeKb, setEstimatedSizeKb] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<ExportResult | null>(null);

  // Profil değiştiğinde dışa aktarma formatını ve sınırını güncelle
  useEffect(() => {
    setExportOptions((prev) => ({
      ...prev,
      format: activeProfile.defaultFormat,
      targetMaxKb: activeProfile.maxFileSizeKb,
    }));
  }, [activeProfile.id, activeProfile.defaultFormat, activeProfile.maxFileSizeKb]);

  // Görsel yüklendiğinde yüz algılama ve arka plan segmentasyonunu çalıştır + hibrit tepe ölçümü
  useEffect(() => {
    let cancelled = false;
    setImageReady(false);
    setAnalyzingAi(true);
    setLastExport(null);
    setApprovalStatus('idle');
    setAutoEnhanceNotes([]);
    setBrushMode('none');
    setRetouchVersion(0);
    preAutoSnapshotRef.current = null;

    loadHtmlImage(sourceImage.dataUrl)
      .then(async (img) => {
        if (cancelled) return;
        loadedImageRef.current = img;
        retouchOverlayRef.current = createRetouchOverlay(
          sourceImage.workingWidth,
          sourceImage.workingHeight,
        );
        setImageReady(true);

        const [rawFaceRes, segRes] = await Promise.all([
          detectFaceInImage(img),
          segmentPersonFromImage(img),
        ]);

        if (cancelled) return;
        const refinedFace = refineFaceWithSegmentation(rawFaceRes, segRes);
        setFaceDetection(refinedFace);
        setSegmentation(segRes);

        if (refinedFace.detected) {
          const autoTransform = computeAutoFrameTransform(
            refinedFace,
            sourceImage.workingWidth,
            sourceImage.workingHeight,
            activeProfile,
          );
          setTransform(autoTransform);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFaceDetection(
            createFallbackFaceDetection('Görsel analizi sırasında hata oluştu.'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAnalyzingAi(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceImage.id]);

  // Beyaz arka plan kompozit kaynağını önbelleğe al (sürüklerken yüksek FPS)
  const cachedCompositedSource = useMemo(() => {
    const img = loadedImageRef.current;
    if (
      !imageReady ||
      !img ||
      !adjustments.whiteBackground ||
      !segmentation ||
      segmentation.source !== 'mediapipe'
    ) {
      return null;
    }

    return buildWhiteBackgroundSourceCanvas(
      img,
      segmentation,
      adjustments.maskThreshold,
      adjustments.edgeFeather,
      adjustments.edgeRefinement,
      retouchVersion > 0 ? retouchOverlayRef.current : null,
    );
  }, [
    imageReady,
    segmentation,
    adjustments.whiteBackground,
    adjustments.maskThreshold,
    adjustments.edgeFeather,
    adjustments.edgeRefinement,
    retouchVersion,
  ]);

  // Önizleme tuvalini çiz
  useEffect(() => {
    const img = loadedImageRef.current;
    const canvas = previewCanvasRef.current;
    if (!imageReady || !img || !canvas) return;

    renderEditedPhotoToCanvas(canvas, {
      sourceImage: img,
      segmentation,
      transform,
      adjustments,
      outputWidth: activeProfile.targetWidthPx,
      outputHeight: activeProfile.targetHeightPx,
      retouchOverlay: retouchVersion > 0 ? retouchOverlayRef.current : null,
      cachedCompositedSource,
    });
  }, [
    imageReady,
    segmentation,
    transform,
    adjustments,
    activeProfile.targetWidthPx,
    activeProfile.targetHeightPx,
    retouchVersion,
    cachedCompositedSource,
  ]);

  // Kontrol paneli ve tahmini dosya boyutu (debounce)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!imageReady || !canvas) return;

    const timer = window.setTimeout(() => {
      canvas.toBlob(
        (blob) => {
          const sizeKb = blob ? Math.max(1, Math.round(blob.size / 1024)) : null;
          setEstimatedSizeKb(sizeKb);

          const summary = evaluatePhotoCompliance({
            renderedCanvas: canvas,
            sourceImage,
            face: faceDetection,
            transform,
            profile: activeProfile,
            estimatedFileSizeKb: sizeKb,
          });
          setValidationSummary(summary);
        },
        exportOptions.format,
        exportOptions.format === 'image/jpeg' ? exportOptions.jpegQuality : undefined,
      );
    }, 180);

    return () => window.clearTimeout(timer);
  }, [
    imageReady,
    sourceImage,
    faceDetection,
    transform,
    adjustments,
    retouchVersion,
    activeProfile,
    exportOptions.format,
    exportOptions.jpegQuality,
  ]);

  const handleBrushPaintAt = useCallback(
    (normOutX: number, normOutY: number) => {
      if (brushMode === 'none' || !retouchOverlayRef.current) return;
      const srcPt = outputPointToSource(
        normOutX,
        normOutY,
        sourceImage.workingWidth,
        sourceImage.workingHeight,
        activeProfile.targetWidthPx,
        activeProfile.targetHeightPx,
        transform,
      );
      const radiusNorm = brushSizePx / 340 / Math.max(0.7, transform.zoom);
      const changed = paintRetouchOverlay(
        retouchOverlayRef.current,
        srcPt.x,
        srcPt.y,
        radiusNorm,
        brushMode,
      );
      if (changed) {
        setRetouchVersion((v) => v + 1);
      }
    },
    [
      brushMode,
      brushSizePx,
      sourceImage.workingWidth,
      sourceImage.workingHeight,
      activeProfile.targetWidthPx,
      activeProfile.targetHeightPx,
      transform,
    ],
  );

  const handleClearRetouch = useCallback(() => {
    retouchOverlayRef.current = createRetouchOverlay(
      sourceImage.workingWidth,
      sourceImage.workingHeight,
    );
    setRetouchVersion(0);
  }, [sourceImage.workingWidth, sourceImage.workingHeight]);

  const handleAutoFrame = useCallback(() => {
    if (!faceDetection.detected) return;
    setTransform(
      computeAutoFrameTransform(
        faceDetection,
        sourceImage.workingWidth,
        sourceImage.workingHeight,
        activeProfile,
      ),
    );
  }, [
    faceDetection,
    sourceImage.workingWidth,
    sourceImage.workingHeight,
    activeProfile,
  ]);

  const handleAutoEnhance = useCallback(() => {
    const img = loadedImageRef.current;
    if (!img) return;

    // Geri alabilmek için mevcut durumu sakla
    preAutoSnapshotRef.current = {
      transform: { ...transform },
      adjustments: { ...adjustments },
    };

    const enhance = computeBiometricAutoEnhance(img, faceDetection);
    const nextAdjustments = applyAutoEnhanceToAdjustments(adjustments, enhance);
    setAdjustments(nextAdjustments);

    const notes = [...enhance.summaryNotes];
    if (faceDetection.detected) {
      setTransform(
        computeAutoFrameTransform(
          faceDetection,
          sourceImage.workingWidth,
          sourceImage.workingHeight,
          activeProfile,
        ),
      );
      notes.push(
        faceDetection.topSource === 'mask-hybrid'
          ? 'Kafa tepesi ve saç sınırı kadrajlandı'
          : 'Kadraj hizalandı',
      );
    }

    if (segmentation?.source === 'mediapipe') {
      notes.push('Saç kenarı netleştirme ve beyaz fon uygulandı');
    }

    setAutoEnhanceNotes(notes);
    setApprovalStatus('pending');
  }, [
    transform,
    adjustments,
    faceDetection,
    sourceImage.workingWidth,
    sourceImage.workingHeight,
    activeProfile,
    segmentation,
  ]);

  const handleRevertAutoFix = useCallback(() => {
    if (preAutoSnapshotRef.current) {
      setTransform(preAutoSnapshotRef.current.transform);
      setAdjustments(preAutoSnapshotRef.current.adjustments);
    }
    setApprovalStatus('idle');
    setAutoEnhanceNotes([]);
  }, []);

  const handleSelectProfileInEditor = useCallback(
    (id: ProfileId) => {
      onSelectProfile(id);
      const nextProfile = profiles.find((p) => p.id === id);
      if (nextProfile && faceDetection.detected) {
        setTransform(
          computeAutoFrameTransform(
            faceDetection,
            sourceImage.workingWidth,
            sourceImage.workingHeight,
            nextProfile,
          ),
        );
      }
    },
    [
      onSelectProfile,
      profiles,
      faceDetection,
      sourceImage.workingWidth,
      sourceImage.workingHeight,
    ],
  );

  const handleResetAll = useCallback(() => {
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    handleClearRetouch();
    setApprovalStatus('idle');
    setAutoEnhanceNotes([]);
    preAutoSnapshotRef.current = null;
    if (faceDetection.detected) {
      setTransform(
        computeAutoFrameTransform(
          faceDetection,
          sourceImage.workingWidth,
          sourceImage.workingHeight,
          activeProfile,
        ),
      );
    } else {
      setTransform({ zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 });
    }
  }, [
    faceDetection,
    sourceImage.workingWidth,
    sourceImage.workingHeight,
    activeProfile,
    handleClearRetouch,
  ]);

  const handleExport = async () => {
    const img = loadedImageRef.current;
    if (!img) return;
    setExporting(true);
    try {
      if (approvalStatus === 'pending') {
        setApprovalStatus('approved');
      }
      const result = await exportBiometricPhoto({
        sourceImage: img,
        segmentation,
        transform,
        adjustments,
        profile: activeProfile,
        options: exportOptions,
        retouchOverlay: retouchVersion > 0 ? retouchOverlayRef.current : null,
        cachedCompositedSource,
      });
      setLastExport(result);

      const ext = exportOptions.format === 'image/jpeg' ? 'jpg' : 'png';
      const layoutTag =
        exportOptions.layout === 'single'
          ? 'tekli'
          : exportOptions.layout === 'sheet4'
            ? '4lu-baski'
            : '6li-baski';
      const fileName = `biometrikfoto-${activeProfile.id}-${layoutTag}.${ext}`;
      triggerBlobDownload(result.blob, fileName);
    } finally {
      setExporting(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7 safe-bottom">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Sol Sütun: Önizleme Tuvali */}
        <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-4">
          <EditorCanvasPreview
            canvasRef={previewCanvasRef}
            originalDataUrl={sourceImage.dataUrl}
            profile={activeProfile}
            transform={transform}
            onChangeTransform={setTransform}
            analyzingAi={analyzingAi}
            brushMode={brushMode}
            onExitBrushMode={() => setBrushMode('none')}
            onBrushPaintAt={handleBrushPaintAt}
            approvalStatus={approvalStatus}
            autoEnhanceNotes={autoEnhanceNotes}
            onApproveAutoFix={() => setApprovalStatus('approved')}
            onRevertAutoFix={handleRevertAutoFix}
          />
        </div>

        {/* Sağ Sütun: Profil, Araçlar, Kontrol Paneli ve İndirme */}
        <div className="lg:col-span-6 space-y-4">
          <ProfileEditorPanel
            profiles={profiles}
            activeProfile={activeProfile}
            onSelectProfile={handleSelectProfileInEditor}
            onUpdateProfile={onUpdateProfile}
          />

          <EditorControls
            transform={transform}
            adjustments={adjustments}
            faceDetection={faceDetection}
            segmentation={segmentation}
            onChangeTransform={setTransform}
            onChangeAdjustments={setAdjustments}
            onAutoFrame={handleAutoFrame}
            onAutoEnhance={handleAutoEnhance}
            onResetAll={handleResetAll}
            brushMode={brushMode}
            onChangeBrushMode={setBrushMode}
            brushSizePx={brushSizePx}
            onChangeBrushSizePx={setBrushSizePx}
            hasRetouchStrokes={retouchVersion > 0}
            onClearRetouch={handleClearRetouch}
          />

          <ValidationPanel summary={validationSummary} />

          <ExportPanel
            profile={activeProfile}
            options={exportOptions}
            onChangeOptions={setExportOptions}
            estimatedSizeKb={estimatedSizeKb}
            exporting={exporting}
            lastExport={lastExport}
            onExport={() => void handleExport()}
            approvalStatus={approvalStatus}
            onApproveAndExport={() => void handleExport()}
            onRevertAutoFix={handleRevertAutoFix}
          />
        </div>
      </div>
    </main>
  );
};
