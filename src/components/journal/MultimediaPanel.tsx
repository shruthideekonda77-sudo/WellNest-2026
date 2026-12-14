import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  ImagePlus,
  Mic,
  Paperclip,
  Square,
  Trash2,
  Video,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { formatBytes } from '@/lib/utils';
import {
  deleteMediaAttachment,
  getAttachmentObjectUrl,
  updateMediaAttachment,
  uploadMediaAttachment,
} from '@/services/spaceService';
import type { MediaAttachment } from '@/types/wellnest';

interface MultimediaPanelProps {
  userId: string;
  fileId: string;
  entryId?: string | null;
  pageId?: string | null;
  attachments: MediaAttachment[];
  encryptionKey: CryptoKey | null;
  onAttachmentsChange: (next: MediaAttachment[]) => void;
}

export function MultimediaPanel({
  userId,
  fileId,
  entryId,
  pageId,
  attachments,
  encryptionKey,
  onAttachmentsChange,
}: MultimediaPanelProps) {
  const { toast } = useToast();
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const createdObjectUrls: string[] = [];
    const loadUrls = async () => {
      const next: Record<string, string> = {};
      for (const att of attachments) {
        try {
          next[att.id] = await getAttachmentObjectUrl(att, encryptionKey);
          if (next[att.id].startsWith('blob:')) createdObjectUrls.push(next[att.id]);
        } catch {
          // Locked or inaccessible
        }
      }
      if (active) setSignedUrls(next);
    };
    loadUrls();
    return () => {
      active = false;
      createdObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [attachments, encryptionKey]);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    let nextAttachments = attachments;
    for (const file of Array.from(files)) {
      try {
        setUploadProgress(5);
        const uploaded = await uploadMediaAttachment({
          userId,
          fileId,
          entryId,
          pageId,
          file,
          encryptionKey,
          onProgress: (pct) => setUploadProgress(pct),
        });
        nextAttachments = [uploaded, ...nextAttachments];
        onAttachmentsChange(nextAttachments);
        toast({ title: `Uploaded ${file.name}`, variant: 'success' });
      } catch (err) {
        toast({
          title: 'Upload failed',
          description: err instanceof Error ? err.message : 'Unable to upload file.',
          variant: 'error',
        });
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const startVoiceRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast({
        title: 'Audio recording unavailable',
        description: 'Your browser does not support microphone recording.',
        variant: 'error',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRecordSeconds(0);

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const voiceFile = new File([blob], `voice-note-${Date.now()}.webm`, {
          type: blob.type || 'audio/webm',
        });
        setUploadProgress(15);
        try {
          const uploaded = await uploadMediaAttachment({
            userId,
            fileId,
            entryId,
            pageId,
            file: voiceFile,
            caption: 'Voice note',
            encryptionKey,
            onProgress: (pct) => setUploadProgress(pct),
          });
          onAttachmentsChange([uploaded, ...attachments]);
          toast({ title: 'Voice note saved', variant: 'success' });
        } catch (err) {
          toast({
            title: 'Could not save voice note',
            description: err instanceof Error ? err.message : '',
            variant: 'error',
          });
        } finally {
          setUploadProgress(null);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch (err) {
      toast({
        title: 'Microphone permission denied',
        description:
          err instanceof Error
            ? err.message
            : 'Please allow microphone access in browser settings to record audio.',
        variant: 'error',
      });
    }
  };

  const stopVoiceRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-semibold">Multimedia & Attachments</h3>
          <p className="text-xs text-muted-foreground">
            Photos, videos, voice recordings, and documents stored securely in private storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer">
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => { handleFileUpload(e.target.files); e.currentTarget.value = ''; }}
            />
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-muted">
              <ImagePlus className="h-3.5 w-3.5 text-blush-500" /> Photos
            </span>
          </label>

          <label className="cursor-pointer">
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => { handleFileUpload(e.target.files); e.currentTarget.value = ''; }}
            />
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-muted">
              <Video className="h-3.5 w-3.5 text-primary" /> Video
            </span>
          </label>

          <label className="cursor-pointer">
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => { handleFileUpload(e.target.files); e.currentTarget.value = ''; }}
            />
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-muted">
              <Mic className="h-3.5 w-3.5 text-sage-600" /> Upload Audio
            </span>
          </label>

          {recording ? (
            <Button size="sm" variant="destructive" onClick={stopVoiceRecording}>
              <Square className="h-3.5 w-3.5" /> Stop ({recordSeconds}s)
            </Button>
          ) : (
            <Button size="sm" variant="soft" onClick={startVoiceRecording}>
              <Mic className="h-3.5 w-3.5" /> Record Voice
            </Button>
          )}

          <label className="cursor-pointer">
            <input
              type="file"
              accept=".pdf,.txt,.doc,.docx"
              className="hidden"
              onChange={(e) => { handleFileUpload(e.target.files); e.currentTarget.value = ''; }}
            />
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-muted">
              <Paperclip className="h-3.5 w-3.5" /> Document
            </span>
          </label>
        </div>
      </div>

      {uploadProgress !== null && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Uploading securely...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          No photos, videos, audio clips, or documents attached yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {attachments.map((att) => {
            const url = signedUrls[att.id];
            const zoom = att.crop_data?.zoom ?? 1;

            return (
              <div key={att.id} className="rounded-2xl border border-border bg-muted/20 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant="outline" className="uppercase text-[10px]">
                      {att.media_type}
                    </Badge>
                    <span className="text-xs font-medium truncate">{att.file_name}</span>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      ({formatBytes(att.size_bytes)})
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={async () => {
                      await deleteMediaAttachment(att);
                      onAttachmentsChange(attachments.filter((x) => x.id !== att.id));
                      toast({ title: 'Attachment removed', variant: 'info' });
                    }}
                    aria-label="Delete attachment"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>

                {att.media_type === 'photo' && url && (
                  <div className="space-y-2">
                    <div className="overflow-hidden rounded-xl bg-muted max-h-56 flex items-center justify-center">
                      <img
                        src={url}
                        alt={att.caption || att.file_name}
                        className="w-full h-48 object-cover transition-transform"
                        style={{ transform: `scale(${zoom})` }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-muted-foreground">Crop zoom:</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          const nextZoom = Math.max(1, Number((zoom - 0.15).toFixed(2)));
                          const updated = await updateMediaAttachment(att.id, {
                            crop_data: { x: 0, y: 0, width: 100, height: 100, zoom: nextZoom },
                          });
                          onAttachmentsChange(attachments.map((x) => (x.id === att.id ? updated : x)));
                        }}
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </Button>
                      <span className="font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          const nextZoom = Math.min(2, Number((zoom + 0.15).toFixed(2)));
                          const updated = await updateMediaAttachment(att.id, {
                            crop_data: { x: 0, y: 0, width: 100, height: 100, zoom: nextZoom },
                          });
                          onAttachmentsChange(attachments.map((x) => (x.id === att.id ? updated : x)));
                        }}
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}

                {att.media_type === 'video' && url && (
                  <video src={url} controls className="w-full rounded-xl max-h-56 bg-black" />
                )}

                {att.media_type === 'audio' && url && (
                  <audio src={url} controls className="w-full" />
                )}

                {att.media_type === 'document' && url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-muted"
                  >
                    <FileText className="h-4 w-4 text-primary" /> Open / Download Document
                  </a>
                )}

                <Input
                  defaultValue={att.caption}
                  placeholder="Add caption or description..."
                  className="h-8 text-xs"
                  onBlur={async (e) => {
                    if (e.target.value !== att.caption) {
                      const updated = await updateMediaAttachment(att.id, { caption: e.target.value });
                      onAttachmentsChange(attachments.map((x) => (x.id === att.id ? updated : x)));
                    }
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
