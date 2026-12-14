import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Stage, Layer, Rect, Circle, Text, Line, Image as KonvaImage, Group, Transformer } from 'react-konva';
import type Konva from 'konva';
import useImage from 'use-image';
import { jsPDF } from 'jspdf';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Download,
  Eye,
  Grid,
  ImagePlus,
  Lock,
  PenTool,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FileLockDialog } from '@/components/space/FileLockDialog';
import { MultimediaPanel } from '@/components/journal/MultimediaPanel';
import { unlockedKeyStore } from '@/lib/unlockedKeys';
import { canvasHistoryReducer } from '@/lib/canvasReducer';
import {
  CHARACTER_ASSETS,
  findAssetUri,
  STARTER_SPREAD_PRESETS,
  STICKER_ASSETS,
  STUDIO_BACKGROUNDS,
  STUDIO_TEXTURES,
} from '@/lib/studioAssets';
import {
  getFileById,
  listJournalTemplates,
  listMediaAttachments,
  saveCustomTemplate,
  updateFile,
} from '@/services/spaceService';
import {
  analyzePinterestReference,
  createCanvasPage,
  decryptCanvasPageIfNeeded,
  duplicateCanvasImageAsset,
  getCanvasImageSignedUrl,
  listCanvasObjects,
  listCanvasPages,
  saveCanvasPageSnapshot,
  uploadCanvasImageAsset,
  type GeneratedLayoutResult,
} from '@/services/canvasService';
import type {
  BackgroundTexture,
  CanvasObject,
  CanvasPage,
  JournalTemplate,
  MediaAttachment,
  WellNestFile,
} from '@/types/wellnest';

function KonvaAssetImage({
  url,
  width,
  height,
}: {
  url: string;
  width: number;
  height: number;
}) {
  const [img] = useImage(url, 'anonymous');
  return <KonvaImage image={img} width={width} height={height} />;
}

export function VisualDiaryStudioPage() {
  const { fileId } = useParams<{ fileId: string }>();
  const { user, preferences } = useAuth();
  const { toast } = useToast();

  const [file, setFile] = useState<WellNestFile | null>(null);
  const [pages, setPages] = useState<CanvasPage[]>([]);
  const [activePage, setActivePage] = useState<CanvasPage | null>(null);
  const [templates, setTemplates] = useState<JournalTemplate[]>([]);
  const [pageAttachments, setPageAttachments] = useState<MediaAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [lockGateOpen, setLockGateOpen] = useState(false);

  const [history, dispatch] = useReducer(canvasHistoryReducer, {
    past: [],
    present: [],
    future: [],
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.75);
  const [showGuides, setShowGuides] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

  // Freehand drawing tool
  const [drawMode, setDrawMode] = useState(false);
  const [drawColor, setDrawColor] = useState('#5D4191');
  const [isDrawing, setIsDrawing] = useState(false);
  const [draftLine, setDraftLine] = useState<number[]>([]);

  // Pinterest-inspired AI modal
  const [pinterestOpen, setPinterestOpen] = useState(false);
  const [pinUrl, setPinUrl] = useState('');
  const [pinNote, setPinNote] = useState('');
  const [refPreview, setRefPreview] = useState<string | null>(null);
  const [refBase64, setRefBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Save as reusable template modal
  const [saveTmplOpen, setSaveTmplOpen] = useState(false);
  const [tmplName, setTmplName] = useState('');

  const stageRef = useRef<Konva.Stage | null>(null);
  const trRef = useRef<Konva.Transformer | null>(null);
  const shapeRefs = useRef<Record<string, Konva.Node | null>>({});

  const autoLockMinutes = preferences?.auto_lock_minutes ?? 5;

  const loadPageObjects = useCallback(
    async (page: CanvasPage, key: CryptoKey | null) => {
      const loaded = page.is_encrypted
        ? await decryptCanvasPageIfNeeded(page, key)
        : { page, objects: await listCanvasObjects(page.id) };
      const refreshedObjects = await Promise.all((loaded.objects ?? []).map(async (object) => {
        const storagePath = object.props?.storagePath;
        if (object.object_type !== 'photo' || typeof storagePath !== 'string' || !storagePath) return object;
        try {
          const imageUrl = await getCanvasImageSignedUrl(storagePath);
          return { ...object, props: { ...object.props, imageUrl } };
        } catch {
          return object;
        }
      }));
      setActivePage(loaded.page);
      dispatch({ type: 'RESET', objects: refreshedObjects });
      setSelectedId(null);
    },
    []
  );

  const loadStudio = useCallback(async () => {
    if (!fileId || !user) return;
    setLoading(true);
    try {
      const [loadedFile, loadedPages, loadedTmpls] = await Promise.all([
        getFileById(fileId),
        listCanvasPages(fileId),
        listJournalTemplates(user.id),
      ]);
      setFile(loadedFile);
      setTemplates(loadedTmpls);

      const memKey = loadedFile.is_locked ? unlockedKeyStore.getKey(loadedFile.id, autoLockMinutes) : null;
      setEncryptionKey(memKey);

      if (loadedFile.is_locked && !memKey) {
        setLockGateOpen(true);
        setLoading(false);
        return;
      }

      let pageList = loadedPages;
      if (pageList.length === 0) {
        const first = await createCanvasPage(user.id, fileId, 1, { title: 'Page 1' });
        pageList = [first];
      }
      setPages(pageList);
      await loadPageObjects(pageList[0], memKey);
    } catch (err) {
      toast({
        title: 'Could not open Visual Diary Studio',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [fileId, user, autoLockMinutes, loadPageObjects, toast]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const activePageId = activePage?.id;

  useEffect(() => {
    if (!fileId || !activePageId) {
      setPageAttachments([]);
      return;
    }

    let cancelled = false;
    setPageAttachments([]);
    listMediaAttachments(fileId, { pageId: activePageId })
      .then((items) => {
        if (!cancelled) setPageAttachments(items);
      })
      .catch((err) => {
        if (!cancelled) {
          toast({
            title: 'Could not load this page media',
            description: err instanceof Error ? err.message : '',
            variant: 'error',
          });
        }
      });

    return () => { cancelled = true; };
  }, [fileId, activePageId, toast]);

  // Attach Konva Transformer to selected node
  useEffect(() => {
    if (!trRef.current) return;
    const node = selectedId && !previewMode ? shapeRefs.current[selectedId] : null;
    if (node) {
      trRef.current.nodes([node]);
    } else {
      trRef.current.nodes([]);
    }
    trRef.current.getLayer()?.batchDraw();
  }, [selectedId, history.present, previewMode]);

  // Autosave debounced when objects or activePage change
  const saveCurrentPage = useCallback(
    async (silent = false) => {
      if (!user || !activePage) return;
      setSaving(true);
      try {
        await saveCanvasPageSnapshot(user.id, activePage, history.present, encryptionKey);
        if (!silent) {
          toast({ title: 'Canvas saved', variant: 'success' });
        }
      } catch (err) {
        if (!silent) {
          toast({
            title: 'Save failed',
            description: err instanceof Error ? err.message : '',
            variant: 'error',
          });
        }
      } finally {
        setSaving(false);
      }
    },
    [user, activePage, history.present, encryptionKey, toast]
  );

  useEffect(() => {
    if (loading || !user || !activePage) return;
    const timeout = window.setTimeout(() => {
      saveCanvasPageSnapshot(user.id, activePage, history.present, encryptionKey).catch((err) => {
        toast({
          title: 'Automatic save failed',
          description: err instanceof Error ? err.message : 'Please use Save to retry.',
          variant: 'error',
        });
      });
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [loading, user, activePage, history.present, encryptionKey, toast]);

  const selectedObject = history.present.find((o) => o.id === selectedId) ?? null;

  const makeObject = (
    partial: Partial<CanvasObject> & { object_type: CanvasObject['object_type']; name: string }
  ): CanvasObject => ({
    id: crypto.randomUUID(),
    user_id: user?.id ?? '',
    page_id: activePage?.id ?? '',
    x: 160,
    y: 160,
    width: 220,
    height: 140,
    rotation: 0,
    opacity: 1,
    z_index: history.present.length,
    locked: false,
    visible: true,
    props: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...partial,
  });

  const applyGeneratedLayout = async (
    layout: GeneratedLayoutResult,
    sourceType: 'url' | 'upload' | 'preset',
    templateId?: string
  ) => {
    if (!activePage || !user || !fileId) return false;
    const updatedPage: CanvasPage = {
      ...activePage,
      background_color: layout.background_color || '#FDFBF7',
      background_texture: layout.background_texture || 'paper-grain',
      ai_inspired_meta: {
        styleName: layout.styleName,
        palette: layout.palette,
        sourceType,
      },
    };
    setSaving(true);
    try {
      const nextObjects: CanvasObject[] = await Promise.all(layout.objects.map(async (object, index) => {
        let props = { ...(object.props ?? {}) };
        if (object.object_type === 'photo' && typeof props.storagePath === 'string' && props.storagePath) {
          const copied = await duplicateCanvasImageAsset(user.id, fileId, props.storagePath, object.name);
          props = { ...props, storagePath: copied.storagePath, imageUrl: copied.signedUrl };
        }
        return makeObject({
          object_type: object.object_type,
          name: object.name,
          x: object.x,
          y: object.y,
          width: object.width,
          height: object.height,
          rotation: object.rotation ?? 0,
          opacity: object.opacity ?? 1,
          z_index: index,
          props,
        });
      }));

      await saveCanvasPageSnapshot(user.id, updatedPage, nextObjects, encryptionKey);
      if (templateId) {
        const updatedFile = await updateFile(fileId, { template_id: templateId });
        setFile(updatedFile);
      }
      setActivePage(updatedPage);
      dispatch({ type: 'COMMIT', objects: nextObjects });
      setSelectedId(null);
      toast({
        title: templateId ? 'Template applied and saved to this diary' : 'Layout applied and saved to this page',
        variant: 'success',
      });
      return true;
    } catch (err) {
      toast({
        title: 'Could not apply layout',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCanvasPhoto = async (files: FileList | null) => {
    if (!files || !files[0] || !user || !fileId) return;
    try {
      const { storagePath, signedUrl } = await uploadCanvasImageAsset(user.id, fileId, files[0]);
      const obj = makeObject({
        object_type: 'photo',
        name: files[0].name,
        width: 260,
        height: 220,
        props: { imageUrl: signedUrl, storagePath },
      });
      dispatch({ type: 'ADD', object: obj });
      setSelectedId(obj.id);
      toast({ title: 'Photo added to canvas', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Photo upload failed',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    }
  };

  const handleExportPng = () => {
    if (!stageRef.current) return;
    setSelectedId(null);
    window.setTimeout(() => {
      const uri = stageRef.current?.toDataURL({ pixelRatio: 2 });
      if (!uri) return;
      const link = document.createElement('a');
      link.download = `${(file?.title || 'wellnest-page').replace(/[^a-z0-9]/gi, '_')}.png`;
      link.href = uri;
      link.click();
      toast({ title: 'Exported high-res PNG', variant: 'success' });
    }, 60);
  };

  const handleExportPdf = () => {
    if (!stageRef.current || !activePage) return;
    setSelectedId(null);
    window.setTimeout(() => {
      const uri = stageRef.current?.toDataURL({ pixelRatio: 2 });
      if (!uri) return;
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [activePage.width, activePage.height],
      });
      pdf.addImage(uri, 'PNG', 0, 0, activePage.width, activePage.height);
      pdf.save(`${(file?.title || 'wellnest-diary').replace(/[^a-z0-9]/gi, '_')}.pdf`);
      toast({ title: 'Exported PDF spread', variant: 'success' });
    }, 60);
  };

  const handleReferenceUpload = (files: FileList | null) => {
    if (!files || !files[0]) return;
    const f = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setRefPreview(dataUrl);
      const base64 = dataUrl.split(',')[1] || '';
      setRefBase64({ base64, mimeType: f.type || 'image/jpeg' });
    };
    reader.readAsDataURL(f);
  };

  const handleRunPinterestAI = async () => {
    setAiNotice(null);
    if (!pinUrl.trim() && !refBase64) {
      setAiNotice('Please enter a Pinterest URL or upload a reference screenshot.');
      return;
    }

    setAiLoading(true);
    try {
      const result = await analyzePinterestReference({
        pinterestUrl: pinUrl.trim() || undefined,
        imageBase64: refBase64?.base64,
        mimeType: refBase64?.mimeType,
        promptNote: pinNote.trim() || undefined,
      });

      if ('error' in result) {
        setAiNotice(result.error);
        return;
      }

      const applied = await applyGeneratedLayout(result.layout, refBase64 ? 'upload' : 'url');
      if (applied) setPinterestOpen(false);
    } catch (err) {
      setAiNotice(err instanceof Error ? err.message : 'Pinterest AI could not complete the request.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return <div className="h-96 rounded-2xl bg-muted/40 animate-pulse" />;
  }

  if (file?.is_locked && !encryptionKey) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="mx-auto h-10 w-10 text-primary" />
        <h2 className="font-serif text-2xl font-semibold">Visual Diary Locked</h2>
        <p className="text-sm text-muted-foreground">Unlock this file to edit or view its encrypted canvas spreads.</p>
        <Button onClick={() => setLockGateOpen(true)}>Unlock Visual Diary</Button>
        {file && (
          <FileLockDialog
            file={file}
            mode="unlock"
            open={lockGateOpen}
            onOpenChange={setLockGateOpen}
            onUpdated={() => loadStudio()}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <Button size="icon" variant="ghost" asChild>
            <Link to="/app/space" aria-label="Back to My Space">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="font-serif text-lg font-semibold truncate">{file?.title || 'Visual Diary Studio'}</h1>
          </div>
          <Badge variant="lavender">Studio</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => dispatch({ type: 'UNDO' })}
            disabled={history.past.length === 0}
            title="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => dispatch({ type: 'REDO' })}
            disabled={history.future.length === 0}
            title="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </Button>

          <span className="h-4 w-px bg-border mx-1" />

          <Button
            size="icon"
            variant="ghost"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
            title="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-xs font-mono w-10 text-center">{Math.round(zoom * 100)}%</span>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
            title="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </Button>

          <Button
            size="sm"
            variant={showGuides ? 'soft' : 'ghost'}
            onClick={() => setShowGuides((v) => !v)}
          >
            <Grid className="h-3.5 w-3.5" /> Guides
          </Button>

          <Button
            size="sm"
            variant={previewMode ? 'soft' : 'ghost'}
            onClick={() => {
              setPreviewMode((v) => !v);
              setSelectedId(null);
            }}
          >
            <Eye className="h-3.5 w-3.5" /> Preview
          </Button>

          <Button size="sm" variant="soft" onClick={() => setPinterestOpen(true)}>
            <Sparkles className="h-3.5 w-3.5" /> Pinterest AI
          </Button>

          <Button size="sm" variant="outline" onClick={() => setSaveTmplOpen(true)}>
            <BookmarkPlus className="h-3.5 w-3.5" /> Save Template
          </Button>

          <Button size="sm" variant="outline" onClick={handleExportPng}>
            <Download className="h-3.5 w-3.5" /> PNG
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPdf}>
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>

          <Button size="sm" onClick={() => saveCurrentPage(false)} disabled={saving}>
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Main 3-Pane Studio Workspace */}
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* LEFT PANEL: Elements & Assets */}
        <div className="lg:col-span-3 rounded-2xl border border-border bg-card p-3 space-y-3 max-h-[78vh] overflow-y-auto">
          <Tabs defaultValue="elements">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="elements" className="text-xs">Elements</TabsTrigger>
              <TabsTrigger value="stickers" className="text-xs">Stickers</TabsTrigger>
              <TabsTrigger value="bg" className="text-xs">Themes</TabsTrigger>
            </TabsList>

            <TabsContent value="elements" className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const obj = makeObject({
                      object_type: 'heading',
                      name: 'Heading',
                      width: 360,
                      height: 54,
                      props: { text: 'New Heading', fontSize: 32, fontFamily: 'Fraunces', fill: '#2D2A32' },
                    });
                    dispatch({ type: 'ADD', object: obj });
                    setSelectedId(obj.id);
                  }}
                >
                  <Type className="h-3.5 w-3.5" /> Heading
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const obj = makeObject({
                      object_type: 'text',
                      name: 'Text Box',
                      width: 280,
                      height: 110,
                      props: {
                        text: 'Write a caption or journal paragraph...',
                        fontSize: 18,
                        fontFamily: 'Plus Jakarta Sans',
                        fill: '#3F3A47',
                      },
                    });
                    dispatch({ type: 'ADD', object: obj });
                    setSelectedId(obj.id);
                  }}
                >
                  <Type className="h-3.5 w-3.5" /> Text Box
                </Button>
                <Button
                  size="sm"
                  variant={drawMode ? 'default' : 'outline'}
                  onClick={() => {
                    setDrawMode((v) => !v);
                    setSelectedId(null);
                  }}
                >
                  <PenTool className="h-3.5 w-3.5" /> {drawMode ? 'Drawing On' : 'Draw / Pen'}
                </Button>
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadCanvasPhoto(e.target.files)}
                  />
                  <span className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                    <ImagePlus className="h-3.5 w-3.5" /> Photo
                  </span>
                </label>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase text-muted-foreground">Frames & Washi</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['polaroid', 'arch', 'classic'] as const).map((frameStyle) => (
                    <Button
                      key={frameStyle}
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const obj = makeObject({
                          object_type: 'frame',
                          name: `${frameStyle} frame`,
                          width: 240,
                          height: 280,
                          props: { frameStyle, fill: '#FFFFFF', stroke: '#DED4F1', caption: 'Memory' },
                        });
                        dispatch({ type: 'ADD', object: obj });
                        setSelectedId(obj.id);
                      }}
                    >
                      {frameStyle}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const obj = makeObject({
                        object_type: 'washi',
                        name: 'Washi Tape',
                        width: 170,
                        height: 28,
                        rotation: -5,
                        opacity: 0.85,
                        props: { fill: '#F6D4DF', washiPattern: 'stripe' },
                      });
                      dispatch({ type: 'ADD', object: obj });
                      setSelectedId(obj.id);
                    }}
                  >
                    Washi Tape
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase text-muted-foreground">Shapes</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['rect', 'circle', 'pill'] as const).map((shapeKind) => (
                    <Button
                      key={shapeKind}
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const obj = makeObject({
                          object_type: 'shape',
                          name: shapeKind,
                          width: 160,
                          height: 160,
                          props: {
                            shapeKind,
                            fill: '#EFEAF8',
                            stroke: '#8C6EC7',
                            cornerRadius: shapeKind === 'pill' ? 80 : 18,
                          },
                        });
                        dispatch({ type: 'ADD', object: obj });
                        setSelectedId(obj.id);
                      }}
                    >
                      {shapeKind}
                    </Button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="stickers" className="space-y-3 pt-2">
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">Stickers</p>
              <div className="grid grid-cols-3 gap-2">
                {STICKER_ASSETS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      const obj = makeObject({
                        object_type: 'sticker',
                        name: s.label,
                        width: 100,
                        height: 100,
                        props: { stickerId: s.id },
                      });
                      dispatch({ type: 'ADD', object: obj });
                      setSelectedId(obj.id);
                    }}
                    className="flex flex-col items-center rounded-xl border border-border p-2 hover:bg-muted"
                    title={s.label}
                  >
                    <img src={s.svgDataUri} alt={s.label} className="h-10 w-10" />
                    <span className="mt-1 text-[10px] truncate w-full text-center">{s.label}</span>
                  </button>
                ))}
              </div>

              <p className="text-[11px] font-semibold uppercase text-muted-foreground pt-2">Characters</p>
              <div className="grid grid-cols-2 gap-2">
                {CHARACTER_ASSETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const obj = makeObject({
                        object_type: 'character',
                        name: c.label,
                        width: 120,
                        height: 120,
                        props: { characterId: c.id },
                      });
                      dispatch({ type: 'ADD', object: obj });
                      setSelectedId(obj.id);
                    }}
                    className="flex flex-col items-center rounded-xl border border-border p-2 hover:bg-muted"
                  >
                    <img src={c.svgDataUri} alt={c.label} className="h-12 w-12" />
                    <span className="mt-1 text-[11px]">{c.label}</span>
                  </button>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="bg" className="space-y-4 pt-2">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase text-muted-foreground">Background Color</p>
                <div className="flex flex-wrap gap-2">
                  {STUDIO_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.color}
                      type="button"
                      onClick={() =>
                        activePage && setActivePage({ ...activePage, background_color: bg.color })
                      }
                      className={`h-8 w-8 rounded-full border-2 ${
                        activePage?.background_color === bg.color ? 'border-primary scale-110' : 'border-border'
                      }`}
                      style={{ backgroundColor: bg.color }}
                      title={bg.name}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase text-muted-foreground">Paper Texture</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {STUDIO_TEXTURES.map((tex) => (
                    <Button
                      key={tex.id}
                      size="sm"
                      variant={activePage?.background_texture === tex.id ? 'soft' : 'outline'}
                      onClick={() =>
                        activePage &&
                        setActivePage({ ...activePage, background_texture: tex.id as BackgroundTexture })
                      }
                    >
                      {tex.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase text-muted-foreground">Starter Spreads</p>
                {STARTER_SPREAD_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      applyGeneratedLayout(
                        {
                          styleName: preset.name,
                          palette: [preset.background_color],
                          background_color: preset.background_color,
                          background_texture: preset.background_texture,
                          objects: preset.objects,
                        },
                        'preset'
                      )
                    }
                    className="w-full text-left rounded-xl border border-border p-2.5 text-xs hover:border-primary"
                  >
                    <p className="font-semibold">{preset.name}</p>
                    <p className="text-muted-foreground mt-0.5">{preset.description}</p>
                  </button>
                ))}
                {templates
                  .filter((t) => t.canvas_template && Array.isArray(t.canvas_template.objects))
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        applyGeneratedLayout(
                          {
                            styleName: t.name,
                            palette: [t.preview_color],
                            background_color: t.canvas_template?.background_color || '#FDFBF7',
                            background_texture:
                              (t.canvas_template?.background_texture as BackgroundTexture) || 'paper-grain',
                            objects: t.canvas_template?.objects ?? [],
                          },
                          'preset',
                          t.id
                        )
                      }
                      className="w-full text-left rounded-xl border border-lavender-200 bg-lavender-50/40 p-2.5 text-xs"
                    >
                      <p className="font-semibold">{t.name} (Saved)</p>
                    </button>
                  ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* CENTER PANEL: Interactive Konva Canvas + Page Navigation */}
        <div className="lg:col-span-6 flex flex-col items-center space-y-3">
          {/* Page Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {pages.map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant={activePage?.id === p.id ? 'default' : 'outline'}
                onClick={async () => {
                  await saveCurrentPage(true);
                  await loadPageObjects(p, encryptionKey);
                }}
              >
                {p.title}
              </Button>
            ))}
            <Button
              size="sm"
              variant="soft"
              onClick={async () => {
                if (!user || !fileId) return;
                await saveCurrentPage(true);
                const nextNum = pages.length + 1;
                const created = await createCanvasPage(user.id, fileId, nextNum, {
                  title: `Page ${nextNum}`,
                });
                setPages((prev) => [...prev, created]);
                await loadPageObjects(created, encryptionKey);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Page
            </Button>
          </div>

          {/* Canvas Viewport */}
          <div className="w-full overflow-auto rounded-2xl border border-border bg-muted/40 p-4 flex justify-center">
            {activePage && (
              <div
                className="shadow-elevated rounded-xl overflow-hidden bg-white"
                style={{
                  width: activePage.width * zoom,
                  height: activePage.height * zoom,
                }}
              >
                <Stage
                  ref={stageRef}
                  width={activePage.width * zoom}
                  height={activePage.height * zoom}
                  scaleX={zoom}
                  scaleY={zoom}
                  onMouseDown={(e) => {
                    if (drawMode) {
                      const pos = e.target.getStage()?.getPointerPosition();
                      if (!pos) return;
                      setIsDrawing(true);
                      setDraftLine([pos.x / zoom, pos.y / zoom]);
                      return;
                    }
                    if (e.target === e.target.getStage() || e.target.name() === 'canvas-bg') {
                      setSelectedId(null);
                    }
                  }}
                  onMouseMove={(e) => {
                    if (!drawMode || !isDrawing) return;
                    const pos = e.target.getStage()?.getPointerPosition();
                    if (!pos) return;
                    setDraftLine((prev) => [...prev, pos.x / zoom, pos.y / zoom]);
                  }}
                  onMouseUp={() => {
                    if (drawMode && isDrawing) {
                      setIsDrawing(false);
                      if (draftLine.length >= 4) {
                        const obj = makeObject({
                          object_type: 'drawing',
                          name: 'Handwriting / Sketch',
                          x: 0,
                          y: 0,
                          width: activePage.width,
                          height: activePage.height,
                          props: { points: draftLine, stroke: drawColor, strokeWidth: 3.5 },
                        });
                        dispatch({ type: 'ADD', object: obj });
                      }
                      setDraftLine([]);
                    }
                  }}
                >
                  <Layer>
                    {/* Background fill */}
                    <Rect
                      name="canvas-bg"
                      x={0}
                      y={0}
                      width={activePage.width}
                      height={activePage.height}
                      fill={activePage.background_color}
                    />

                    {/* Paper texture / guides */}
                    {activePage.background_texture === 'lined' &&
                      Array.from({ length: 24 }).map((_, i) => (
                        <Line
                          key={`line-${i}`}
                          points={[40, 80 + i * 38, activePage.width - 40, 80 + i * 38]}
                          stroke="rgba(140,110,199,0.16)"
                          strokeWidth={1}
                          listening={false}
                        />
                      ))}
                    {(activePage.background_texture === 'grid' ||
                      activePage.background_texture === 'dotted') &&
                      Array.from({ length: 18 }).map((_, i) => (
                        <Line
                          key={`grid-${i}`}
                          points={[0, i * 56, activePage.width, i * 56]}
                          stroke="rgba(140,110,199,0.12)"
                          strokeWidth={1}
                          dash={activePage.background_texture === 'dotted' ? [2, 18] : undefined}
                          listening={false}
                        />
                      ))}

                    {showGuides && !previewMode && (
                      <Rect
                        x={36}
                        y={36}
                        width={activePage.width - 72}
                        height={activePage.height - 72}
                        stroke="rgba(140,110,199,0.22)"
                        dash={[6, 6]}
                        strokeWidth={1}
                        listening={false}
                      />
                    )}

                    {/* Editable Canvas Objects */}
                    {history.present
                      .filter((o) => o.visible)
                      .map((obj) => {
                        const commonProps = {
                          id: obj.id,
                          x: obj.x,
                          y: obj.y,
                          rotation: obj.rotation,
                          opacity: obj.opacity,
                          draggable: !previewMode && !obj.locked && !drawMode,
                          ref: (node: Konva.Node | null) => {
                            shapeRefs.current[obj.id] = node;
                          },
                          onClick: () => {
                            if (!previewMode && !drawMode) setSelectedId(obj.id);
                          },
                          onTap: () => {
                            if (!previewMode && !drawMode) setSelectedId(obj.id);
                          },
                          onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
                            dispatch({
                              type: 'UPDATE',
                              id: obj.id,
                              patch: { x: Math.round(e.target.x()), y: Math.round(e.target.y()) },
                            });
                          },
                          onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
                            const node = e.target;
                            const scaleX = node.scaleX();
                            const scaleY = node.scaleY();
                            node.scaleX(1);
                            node.scaleY(1);
                            dispatch({
                              type: 'UPDATE',
                              id: obj.id,
                              patch: {
                                x: Math.round(node.x()),
                                y: Math.round(node.y()),
                                width: Math.max(24, Math.round(obj.width * scaleX)),
                                height: Math.max(24, Math.round(obj.height * scaleY)),
                                rotation: Math.round(node.rotation()),
                              },
                            });
                          },
                        };

                        if (obj.object_type === 'heading' || obj.object_type === 'text') {
                          return (
                            <Text
                              key={obj.id}
                              {...commonProps}
                              width={obj.width}
                              text={obj.props.text || 'Text'}
                              fontSize={obj.props.fontSize || 22}
                              fontFamily={obj.props.fontFamily || 'Plus Jakarta Sans'}
                              fill={obj.props.fill || '#2D2A32'}
                              align={obj.props.align || 'left'}
                            />
                          );
                        }

                        if (obj.object_type === 'shape') {
                          if (obj.props.shapeKind === 'circle') {
                            return (
                              <Circle
                                key={obj.id}
                                {...commonProps}
                                radius={Math.min(obj.width, obj.height) / 2}
                                offsetX={-obj.width / 2}
                                offsetY={-obj.height / 2}
                                fill={obj.props.fill || '#EFEAF8'}
                                stroke={obj.props.stroke || '#8C6EC7'}
                                strokeWidth={obj.props.strokeWidth ?? 2}
                              />
                            );
                          }
                          return (
                            <Rect
                              key={obj.id}
                              {...commonProps}
                              width={obj.width}
                              height={obj.height}
                              fill={obj.props.fill || '#EFEAF8'}
                              stroke={obj.props.stroke || '#8C6EC7'}
                              strokeWidth={obj.props.strokeWidth ?? 2}
                              cornerRadius={obj.props.cornerRadius ?? 18}
                            />
                          );
                        }

                        if (obj.object_type === 'washi') {
                          return (
                            <Rect
                              key={obj.id}
                              {...commonProps}
                              width={obj.width}
                              height={obj.height}
                              fill={obj.props.fill || '#F6D4DF'}
                              cornerRadius={3}
                            />
                          );
                        }

                        if (obj.object_type === 'frame') {
                          return (
                            <Group key={obj.id} {...commonProps}>
                              <Rect
                                width={obj.width}
                                height={obj.height}
                                fill={obj.props.fill || '#FFFFFF'}
                                stroke={obj.props.stroke || '#E8DDD0'}
                                strokeWidth={2}
                                cornerRadius={obj.props.frameStyle === 'arch' ? [120, 120, 12, 12] : 10}
                                shadowColor="rgba(0,0,0,0.08)"
                                shadowBlur={12}
                              />
                              <Rect
                                x={16}
                                y={16}
                                width={Math.max(20, obj.width - 32)}
                                height={Math.max(20, obj.height - 68)}
                                fill="#F3ECE0"
                                cornerRadius={obj.props.frameStyle === 'arch' ? [100, 100, 6, 6] : 6}
                              />
                              <Text
                                x={16}
                                y={obj.height - 40}
                                width={obj.width - 32}
                                text={obj.props.caption || 'Memory'}
                                fontSize={14}
                                fontFamily="Fraunces"
                                fill="#5D4191"
                                align="center"
                              />
                            </Group>
                          );
                        }

                        if (obj.object_type === 'photo' && obj.props.imageUrl) {
                          return (
                            <Group key={obj.id} {...commonProps}>
                              <KonvaAssetImage
                                url={obj.props.imageUrl}
                                width={obj.width}
                                height={obj.height}
                              />
                            </Group>
                          );
                        }

                        if (obj.object_type === 'sticker' || obj.object_type === 'character') {
                          const uri = findAssetUri(
                            obj.object_type,
                            obj.object_type === 'sticker' ? obj.props.stickerId : obj.props.characterId
                          );
                          if (!uri) return null;
                          return (
                            <Group key={obj.id} {...commonProps}>
                              <KonvaAssetImage url={uri} width={obj.width} height={obj.height} />
                            </Group>
                          );
                        }

                        if (obj.object_type === 'drawing' && obj.props.points) {
                          return (
                            <Line
                              key={obj.id}
                              {...commonProps}
                              points={obj.props.points}
                              stroke={obj.props.stroke || '#5D4191'}
                              strokeWidth={obj.props.strokeWidth || 3}
                              lineCap="round"
                              lineJoin="round"
                            />
                          );
                        }

                        return null;
                      })}

                    {draftLine.length >= 4 && (
                      <Line
                        points={draftLine}
                        stroke={drawColor}
                        strokeWidth={3.5}
                        lineCap="round"
                        lineJoin="round"
                      />
                    )}

                    {!previewMode && (
                      <Transformer
                        ref={trRef}
                        rotateEnabled={true}
                        borderStroke="#8C6EC7"
                        anchorStroke="#7454B0"
                        anchorFill="#FFFFFF"
                        anchorSize={8}
                      />
                    )}
                  </Layer>
                </Stage>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Selected Object Inspector */}
        <div className="lg:col-span-3 rounded-2xl border border-border bg-card p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="font-serif text-base font-semibold">Inspector</h2>
            <span className="text-xs text-muted-foreground">{history.present.length} layers</span>
          </div>

          {drawMode && (
            <div className="rounded-xl bg-lavender-50 dark:bg-lavender-700/20 p-3 space-y-2 text-xs">
              <p className="font-semibold">Pen / Handwriting Active</p>
              <label className="flex items-center justify-between">
                <span>Ink color</span>
                <input type="color" value={drawColor} onChange={(e) => setDrawColor(e.target.value)} />
              </label>
            </div>
          )}

          {!selectedObject ? (
            <div className="py-8 text-center text-xs text-muted-foreground space-y-2">
              <p>Select any element on the canvas to adjust text, colors, size, rotation, or layer order.</p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <Badge variant="lavender">{selectedObject.object_type}</Badge>
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Bring forward"
                    onClick={() => dispatch({ type: 'BRING_FORWARD', id: selectedObject.id })}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Send backward"
                    onClick={() => dispatch({ type: 'SEND_BACKWARD', id: selectedObject.id })}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Duplicate"
                    onClick={() =>
                      dispatch({
                        type: 'DUPLICATE',
                        id: selectedObject.id,
                        newId: crypto.randomUUID(),
                      })
                    }
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Delete"
                    onClick={() => {
                      dispatch({ type: 'DELETE', id: selectedObject.id });
                      setSelectedId(null);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>

              {(selectedObject.object_type === 'heading' ||
                selectedObject.object_type === 'text' ||
                selectedObject.object_type === 'frame') && (
                <div className="space-y-1.5">
                  <label className="font-medium">
                    {selectedObject.object_type === 'frame' ? 'Frame Caption' : 'Text Content'}
                  </label>
                  <Textarea
                    value={
                      selectedObject.object_type === 'frame'
                        ? selectedObject.props.caption || ''
                        : selectedObject.props.text || ''
                    }
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: {
                          props: {
                            ...selectedObject.props,
                            ...(selectedObject.object_type === 'frame'
                              ? { caption: e.target.value }
                              : { text: e.target.value }),
                          },
                        },
                      })
                    }
                  />
                </div>
              )}

              {(selectedObject.object_type === 'heading' || selectedObject.object_type === 'text') && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-medium">Font</label>
                    <select
                      value={selectedObject.props.fontFamily || 'Plus Jakarta Sans'}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE',
                          id: selectedObject.id,
                          patch: { props: { ...selectedObject.props, fontFamily: e.target.value } },
                        })
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="Plus Jakarta Sans">Sans</option>
                      <option value="Fraunces">Editorial Serif</option>
                      <option value="JetBrains Mono">Mono</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-medium">Font Size</label>
                    <Input
                      type="number"
                      className="mt-1 h-8 text-xs"
                      value={selectedObject.props.fontSize || 20}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE',
                          id: selectedObject.id,
                          patch: {
                            props: { ...selectedObject.props, fontSize: Number(e.target.value) || 16 },
                          },
                        })
                      }
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium">Fill Color</label>
                  <input
                    type="color"
                    className="mt-1 h-8 w-full rounded-lg border border-input cursor-pointer"
                    value={selectedObject.props.fill || '#8C6EC7'}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: { props: { ...selectedObject.props, fill: e.target.value } },
                      })
                    }
                  />
                </div>
                <div>
                  <label className="font-medium">Opacity ({Math.round(selectedObject.opacity * 100)}%)</label>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedObject.opacity}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: { opacity: Number(e.target.value) },
                      })
                    }
                    className="mt-2 w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium">X</label>
                  <Input
                    type="number"
                    className="mt-1 h-8 text-xs"
                    value={selectedObject.x}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: { x: Number(e.target.value) || 0 },
                      })
                    }
                  />
                </div>
                <div>
                  <label className="font-medium">Y</label>
                  <Input
                    type="number"
                    className="mt-1 h-8 text-xs"
                    value={selectedObject.y}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: { y: Number(e.target.value) || 0 },
                      })
                    }
                  />
                </div>
                <div>
                  <label className="font-medium">Width</label>
                  <Input
                    type="number"
                    className="mt-1 h-8 text-xs"
                    value={selectedObject.width}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: { width: Math.max(20, Number(e.target.value) || 20) },
                      })
                    }
                  />
                </div>
                <div>
                  <label className="font-medium">Rotation (°)</label>
                  <Input
                    type="number"
                    className="mt-1 h-8 text-xs"
                    value={selectedObject.rotation}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE',
                        id: selectedObject.id,
                        patch: { rotation: Number(e.target.value) || 0 },
                      })
                    }
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {user && file && activePage && (
        <MultimediaPanel
          userId={user.id}
          fileId={file.id}
          pageId={activePage.id}
          entryId={null}
          attachments={pageAttachments}
          encryptionKey={encryptionKey}
          onAttachmentsChange={setPageAttachments}
        />
      )}

      {/* Pinterest-Inspired Editable Design Generator Modal */}
      <Dialog open={pinterestOpen} onOpenChange={setPinterestOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> Pinterest-Inspired Layout Generator
            </DialogTitle>
            <DialogDescription>
              Enter a Pinterest Pin URL or upload a reference screenshot. WellNest analyzes its palette,
              typography, and balance via a secure server-side Gemini Edge Function to create an original,
              fully editable spread.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Pinterest Pin URL (Optional)</label>
              <Input
                value={pinUrl}
                onChange={(e) => setPinUrl(e.target.value)}
                placeholder="https://www.pinterest.com/pin/..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Or Upload Reference Screenshot / Image</label>
              <Input type="file" accept="image/*" onChange={(e) => handleReferenceUpload(e.target.files)} />
              {refPreview && (
                <img
                  src={refPreview}
                  alt="Uploaded reference"
                  className="mt-2 max-h-40 rounded-xl border border-border object-contain"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Style Note (Optional)</label>
              <Input
                value={pinNote}
                onChange={(e) => setPinNote(e.target.value)}
                placeholder="e.g., Warm autumn travel diary with two photo frames"
              />
            </div>

            {aiNotice && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                <p className="font-semibold">AI Generation Status</p>
                <p>{aiNotice}</p>
                <p className="text-muted-foreground">
                  If <code>GEMINI_API_KEY</code> is not configured in Supabase Edge Function secrets, you can
                  still apply our built-in editable aesthetic spreads below and customize every layer:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {STARTER_SPREAD_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        applyGeneratedLayout(
                          {
                            styleName: preset.name,
                            palette: [preset.background_color],
                            background_color: preset.background_color,
                            background_texture: preset.background_texture,
                            objects: preset.objects,
                          },
                          'preset'
                        );
                        setPinterestOpen(false);
                      }}
                    >
                      Apply {preset.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <Button className="w-full" onClick={handleRunPinterestAI} disabled={aiLoading}>
              {aiLoading ? 'Analyzing visual aesthetic...' : 'Generate Editable Diary Spread'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Save Canvas as Reusable Template */}
      <Dialog open={saveTmplOpen} onOpenChange={setSaveTmplOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Spread as Reusable Template</DialogTitle>
            <DialogDescription>Reuse this editable visual layout in any Visual Diary.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={tmplName}
              onChange={(e) => setTmplName(e.target.value)}
              placeholder="e.g., Cozy Sunday Spread"
            />
            <Button
              className="w-full"
              onClick={async () => {
                if (!user || !activePage || !tmplName.trim()) return;
                try {
                  const saved = await saveCustomTemplate(user.id, {
                    name: tmplName.trim(),
                    category: 'Visual Studio',
                    description: `Custom canvas template (${history.present.length} layers)`,
                    preview_color: activePage.background_color,
                    canvas_template: {
                      background_color: activePage.background_color,
                      background_texture: activePage.background_texture,
                      objects: history.present.map(
                        ({ id: _id, user_id: _u, page_id: _p, created_at: _c, updated_at: _up, ...rest }) => rest
                      ),
                    },
                  });
                  setTemplates((prev) => [...prev, saved]);
                  setSaveTmplOpen(false);
                  setTmplName('');
                  toast({ title: 'Visual template saved', variant: 'success' });
                } catch (err) {
                  toast({
                    title: 'Could not save visual template',
                    description: err instanceof Error ? err.message : 'Please try again.',
                    variant: 'error',
                  });
                }
              }}
            >
              Save Template
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
