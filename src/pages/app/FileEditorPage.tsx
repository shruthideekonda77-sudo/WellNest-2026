
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import {
  ArrowLeft,
  Bell,
  BookmarkPlus,
  Download,
  LayoutTemplate,
  Lock,
  MapPin,
  Palette,
  Plus,
  Save,
  Unlock,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { RichTextEditor } from '@/components/journal/RichTextEditor';
import { MultimediaPanel } from '@/components/journal/MultimediaPanel';
import { FileLockDialog } from '@/components/space/FileLockDialog';
import { unlockedKeyStore } from '@/lib/unlockedKeys';
import {
  attachUnassignedMediaToEntry,
  decryptEntryIfNeeded,
  getFileById,
  listJournalEntries,
  listJournalTemplates,
  listMediaAttachments,
  saveCustomTemplate,
  updateFile,
  upsertJournalEntry,
} from '@/services/spaceService';
import { createReminder } from '@/services/calendarService';
import type {
  JournalEntry,
  JournalTemplate,
  MediaAttachment,
  WellNestFile,
} from '@/types/wellnest';

const EMPTY_DOCUMENT: Record<string, unknown> = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

function isValidDocument(
  value: Record<string, unknown> | null | undefined
): boolean {
  return (
    !!value &&
    value.type === 'doc' &&
    Array.isArray(value.content)
  );
}

function extractDocumentText(
  node: Record<string, unknown>
): string {
  if (node.type === 'text') {
    return typeof node.text === 'string' ? node.text : '';
  }

  const children = Array.isArray(node.content)
    ? node.content
    : [];

  return children
    .map((child) =>
      child && typeof child === 'object'
        ? extractDocumentText(child as Record<string, unknown>)
        : ''
    )
    .join('');
}

export function FileEditorPage() {
  const { fileId } = useParams<{ fileId: string }>();
  const { user, preferences } = useAuth();
  const { toast } = useToast();

  const [file, setFile] = useState<WellNestFile | null>(null);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [activeEntry, setActiveEntry] = useState<JournalEntry | null>(null);
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);
  const [templates, setTemplates] = useState<JournalTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [lockDialogMode, setLockDialogMode] = useState<
    'lock' | 'unlock' | 'manage' | null
  >(null);

  const [templateGalleryOpen, setTemplateGalleryOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');

  const [reminderOpen, setReminderOpen] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [remTime, setRemTime] = useState('09:00');

  const [entryTitle, setEntryTitle] = useState('');
  const [entryDate, setEntryDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [entryLocation, setEntryLocation] = useState('');
  const [entryTemplateId, setEntryTemplateId] = useState<string | null>(null);
  const [richContent, setRichContent] =
    useState<Record<string, unknown>>(EMPTY_DOCUMENT);
  const [plainText, setPlainText] = useState('');

  const autoLockMinutes = preferences?.auto_lock_minutes ?? 5;

  const hydrateData = useCallback(async () => {
    if (!fileId || !user) return;

    setLoading(true);

    try {
      const [loadedFile, rawEntries, tmpls] = await Promise.all([
        getFileById(fileId),
        listJournalEntries(fileId),
        listJournalTemplates(user.id),
      ]);

      setFile(loadedFile);
      setAttachments([]);
      setTemplates(tmpls);

      const memKey = loadedFile.is_locked
        ? unlockedKeyStore.getKey(loadedFile.id, autoLockMinutes)
        : null;

      setEncryptionKey(memKey);

      if (loadedFile.is_locked && !memKey) {
        setLockDialogMode('unlock');
        setEntries([]);
        setActiveEntry(null);
      } else {
        await updateFile(loadedFile.id, {
          last_opened_at: new Date().toISOString(),
        });

        const decryptedEntries = await Promise.all(
          rawEntries.map((e) => decryptEntryIfNeeded(e, memKey))
        );

        setEntries(decryptedEntries);

        if (decryptedEntries.length > 0) {
          const first = decryptedEntries[0];

          setActiveEntry(first);
          setEntryTitle(first.title);
          setEntryDate(first.entry_date);
          setEntryLocation(first.location);
          setEntryTemplateId(first.template_id);

          setRichContent(
            isValidDocument(first.rich_content)
              ? first.rich_content
              : EMPTY_DOCUMENT
          );

          setPlainText(first.plain_text || '');
        } else {
          setActiveEntry(null);
          setEntryTitle(loadedFile.title);
          setEntryTemplateId(null);

          setRichContent(
            isValidDocument(loadedFile.content)
              ? loadedFile.content
              : EMPTY_DOCUMENT
          );

          setPlainText(loadedFile.plain_preview || '');
        }
      }
    } catch (err) {
      toast({
        title: 'Could not open file',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [fileId, user, autoLockMinutes, toast]);

  useEffect(() => {
    hydrateData();
  }, [hydrateData]);

  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    listMediaAttachments(fileId, { entryId: activeEntry?.id ?? null, pageId: null })
      .then((items) => { if (!cancelled) setAttachments(items); })
      .catch((err) => {
        if (!cancelled) toast({ title: 'Could not load diary attachments', description: err instanceof Error ? err.message : '', variant: 'error' });
      });
    return () => { cancelled = true; };
  }, [fileId, activeEntry?.id, toast]);

  useEffect(() => {
    if (!file?.is_locked) return;

    return unlockedKeyStore.subscribe(() => {
      const active = unlockedKeyStore.getKey(
        file.id,
        autoLockMinutes
      );

      if (!active) {
        setEncryptionKey(null);
        setEntries([]);
        setActiveEntry(null);
        setRichContent(EMPTY_DOCUMENT);
        setPlainText('');
        setLockDialogMode('unlock');
      }
    });
  }, [file?.id, file?.is_locked, autoLockMinutes]);

  const handleSave = async () => {
    if (!user || !file) return;

    setSaving(true);

    try {
      const contentToSave = isValidDocument(richContent)
        ? richContent
        : EMPTY_DOCUMENT;

      const savedEntry = await upsertJournalEntry(
        user.id,
        {
          id: activeEntry?.id,
          file_id: file.id,
          title: entryTitle || file.title,
          entry_date: entryDate,
          location: entryLocation,
          rich_content: contentToSave,
          plain_text: plainText,
          template_id: entryTemplateId,
        },
        encryptionKey
      );

      if (!activeEntry) {
        await attachUnassignedMediaToEntry(file.id, savedEntry.id);
      }

      const updatedFile = await updateFile(file.id, {
        content: contentToSave,
        plain_preview: file.is_locked
          ? ''
          : plainText.slice(0, 180),
      });

      setFile(updatedFile);

      const plainVersion = await decryptEntryIfNeeded(
        savedEntry,
        encryptionKey
      );

      setActiveEntry(plainVersion);

      setEntries((prev) => {
        const exists = prev.some(
          (e) => e.id === plainVersion.id
        );

        return exists
          ? prev.map((e) =>
              e.id === plainVersion.id ? plainVersion : e
            )
          : [plainVersion, ...prev];
      });

      toast({
        title: 'Saved to database',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewEntry = async () => {
    if (!user || !file) return;

    try {
      const created = await upsertJournalEntry(
        user.id,
        {
          file_id: file.id,
          title: `Entry — ${new Date().toLocaleDateString()}`,
          entry_date: new Date().toISOString().slice(0, 10),
          rich_content: EMPTY_DOCUMENT,
          plain_text: '',
        },
        encryptionKey
      );

      const dec = await decryptEntryIfNeeded(
        created,
        encryptionKey
      );

      setEntries((prev) => [dec, ...prev]);
      setActiveEntry(dec);
      setEntryTitle(dec.title);
      setEntryDate(dec.entry_date);
      setEntryLocation('');
      setEntryTemplateId(null);
      setRichContent(EMPTY_DOCUMENT);
      setPlainText('');
    } catch (err) {
      toast({
        title: 'Could not create entry',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    }
  };

  const handleExportPdf = () => {
    if (!file) return;

    const doc = new jsPDF({
      unit: 'pt',
      format: 'a4',
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(entryTitle || file.title, 48, 60);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    doc.text(
      `${file.file_type} · ${entryDate}${
        entryLocation ? ` · ${entryLocation}` : ''
      }`,
      48,
      80
    );

    doc.setFontSize(12);

    const lines = doc.splitTextToSize(
      plainText || '(Empty document)',
      500
    );

    doc.text(lines, 48, 115);

    doc.save(
      `${(entryTitle || file.title).replace(/[^a-z0-9]/gi, '_')}.pdf`
    );

    toast({
      title: 'Exported PDF',
      variant: 'success',
    });
  };

  const handleSaveTemplate = async () => {
    if (!user || !file || !newTemplateName.trim()) return;

    if (!isValidDocument(richContent)) {
      toast({
        title: 'Nothing to save',
        description: 'The editor has no valid content yet. Add some content and try again.',
        variant: 'error',
      });
      return;
    }

    try {
      const saved = await saveCustomTemplate(user.id, {
        name: newTemplateName.trim(),
        category: 'Custom',
        description: `Saved from ${file.title}`,
        preview_color: file.cover_color,
        content_template: richContent,
      });

      setTemplates((prev) => [...prev, saved]);
      setSaveTemplateOpen(false);
      setNewTemplateName('');

      toast({
        title: 'Template saved to gallery',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not save template',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    }
  };

  const handleApplyTemplate = (template: JournalTemplate) => {
    const templateContent = template.content_template;

    if (!isValidDocument(templateContent)) {
      toast({
        title: 'Invalid template',
        description: 'This template has no valid journal content.',
        variant: 'error',
      });
      return;
    }

    setRichContent(templateContent);
    setPlainText(extractDocumentText(templateContent));
    setEntryTemplateId(template.id);
    setTemplateGalleryOpen(false);

    toast({
      title: `Applied "${template.name}" template`,
      variant: 'success',
    });
  };

  if (loading) {
    return (
      <div className="h-64 rounded-2xl bg-muted/40 animate-pulse" />
    );
  }

  if (!file) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            File not found or inaccessible.
          </p>
          <Button asChild>
            <Link to="/app/space">Back to My Space</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isLockedGateActive = file.is_locked && !encryptionKey;

  // Only show templates that contain valid journal editor content.
  const journalTemplates = templates.filter((template) =>
    isValidDocument(template.content_template)
  );

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/app/space" aria-label="Back to My Space">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-2xl font-semibold truncate">
                {file.title}
              </h1>

              <Badge variant="cream">{file.file_type}</Badge>

              {file.is_locked && (
                <Badge variant="lavender">
                  AES-GCM Protected
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLockedGateActive && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTemplateGalleryOpen(true)}
              >
                <LayoutTemplate className="h-4 w-4" />
                Templates
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => setSaveTemplateOpen(true)}
              >
                <BookmarkPlus className="h-4 w-4" />
                Save Template
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => setReminderOpen(true)}
              >
                <Bell className="h-4 w-4" />
                Reminder
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={handleExportPdf}
              >
                <Download className="h-4 w-4" />
                PDF
              </Button>

              <Button size="sm" variant="soft" asChild>
                <Link to={`/app/space/studio/${file.id}`}>
                  <Palette className="h-4 w-4" />
                  Visual Studio
                </Link>
              </Button>

              {file.is_locked ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLockDialogMode('manage')}
                  >
                    <Lock className="h-4 w-4" />
                    Manage Diary Password
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      unlockedKeyStore.clearKey(file.id);
                      toast({
                        title: 'Diary locked now',
                        variant: 'info',
                      });
                    }}
                  >
                    <Lock className="h-4 w-4" />
                    Lock Now
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setLockDialogMode('lock')}
                >
                  <Lock className="h-4 w-4" />
                  Enable Lock
                </Button>
              )}

              <Button
                size="sm"
                onClick={handleSave}
                disabled={saving}
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </>
          )}
        </div>
      </div>

      {isLockedGateActive ? (
        <Card className="max-w-lg mx-auto my-12">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lavender-100 text-primary">
              <Lock className="h-7 w-7" />
            </div>

            <h2 className="font-serif text-2xl font-semibold">
              This file is encrypted & locked
            </h2>

            <p className="text-sm text-muted-foreground">
              Unlock with your file password or recovery key to decrypt
              entries and attachments in memory.
            </p>

            <Button onClick={() => setLockDialogMode('unlock')}>
              <Unlock className="h-4 w-4" />
              Unlock File
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Entries Sidebar */}
          <div className="lg:col-span-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Entries ({entries.length})
              </span>

              <Button
                size="sm"
                variant="soft"
                onClick={handleCreateNewEntry}
              >
                <Plus className="h-3.5 w-3.5" />
                New Entry
              </Button>
            </div>

            <div className="space-y-2">
              {entries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setActiveEntry(entry);
                    setEntryTitle(entry.title);
                    setEntryDate(entry.entry_date);
                    setEntryLocation(entry.location);
                    setEntryTemplateId(entry.template_id);

                    setRichContent(
                      isValidDocument(entry.rich_content)
                        ? entry.rich_content
                        : EMPTY_DOCUMENT
                    );

                    setPlainText(entry.plain_text || '');
                  }}
                  className={`w-full text-left rounded-xl border p-3 text-xs transition-colors ${
                    activeEntry?.id === entry.id
                      ? 'border-primary bg-lavender-50 dark:bg-lavender-700/20'
                      : 'border-border bg-card hover:bg-muted/50'
                  }`}
                >
                  <p className="font-semibold truncate">
                    {entry.title}
                  </p>

                  <p className="text-muted-foreground mt-0.5">
                    {entry.entry_date}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Main Editor */}
          <div className="lg:col-span-9 space-y-5">
            <div className="grid sm:grid-cols-12 gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="sm:col-span-6">
                <label className="text-xs font-medium text-muted-foreground">
                  Entry Title
                </label>

                <Input
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-xs font-medium text-muted-foreground">
                  Date
                </label>

                <Input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  Location
                </label>

                <Input
                  value={entryLocation}
                  onChange={(e) => setEntryLocation(e.target.value)}
                  placeholder="Optional place"
                />
              </div>
            </div>

            <RichTextEditor
              content={richContent}
              onChange={(json, txt) => {
                setRichContent(json);
                setPlainText(txt);
              }}
            />

            {user && (
              <MultimediaPanel
                userId={user.id}
                fileId={file.id}
                entryId={activeEntry?.id ?? null}
                attachments={attachments}
                encryptionKey={encryptionKey}
                onAttachmentsChange={setAttachments}
              />
            )}
          </div>
        </div>
      )}

      {/* Template Gallery Dialog */}
      <Dialog
        open={templateGalleryOpen}
        onOpenChange={setTemplateGalleryOpen}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choose a Journal Page Template</DialogTitle>
            <DialogDescription>
              Apply a structured layout or custom saved template to this entry.
            </DialogDescription>
          </DialogHeader>

          <div className="grid sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
            {journalTemplates.length > 0 ? (
              journalTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleApplyTemplate(t)}
                  className="text-left rounded-2xl border border-border p-4 hover:border-primary transition-colors"
                  style={{
                    backgroundColor: `${t.preview_color}45`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-serif font-semibold">{t.name}</p>
                    <Badge variant="outline">{t.category}</Badge>
                  </div>

                  <p className="text-xs text-muted-foreground mt-1">
                    {t.description}
                  </p>
                </button>
              ))
            ) : (
              <p className="col-span-2 text-sm text-muted-foreground text-center py-8">
                No journal templates available yet. Save a valid journal page as a template to see it here.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Save Custom Template Dialog */}
      <Dialog
        open={saveTemplateOpen}
        onOpenChange={setSaveTemplateOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Current Page as Template</DialogTitle>
            <DialogDescription>
              Reuse this structure across future journals and entries.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Input
              value={newTemplateName}
              onChange={(e) => setNewTemplateName(e.target.value)}
              placeholder="e.g., Weekly Lab Log"
            />

            <Button
              className="w-full"
              onClick={handleSaveTemplate}
              disabled={!newTemplateName.trim()}
            >
              Save Template
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Link Reminder Dialog */}
      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Set Reminder for "{file.title}"
            </DialogTitle>

            <DialogDescription>
              The reminder will link directly back to this file.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <Input
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder={`Review ${file.title}`}
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                type="date"
                value={remDate}
                onChange={(e) => setRemDate(e.target.value)}
              />

              <Input
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
              />
            </div>

            <Button
              className="w-full"
              onClick={async () => {
                if (!user) return;

                try {
                  await createReminder(user.id, {
                    title: remTitle.trim() || `Review ${file.title}`,
                    remind_at: new Date(
                      `${remDate}T${remTime}:00`
                    ).toISOString(),
                    related_file_id: file.id,
                  });

                  setReminderOpen(false);
                  setRemTitle('');

                  toast({
                    title: 'Reminder scheduled & linked',
                    variant: 'success',
                  });
                } catch (err) {
                  toast({
                    title: 'Could not create reminder',
                    description:
                      err instanceof Error ? err.message : '',
                    variant: 'error',
                  });
                }
              }}
            >
              Create Linked Reminder
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Lock / Unlock Dialog */}
      {lockDialogMode && (
        <FileLockDialog
          file={file}
          mode={lockDialogMode}
          open={true}
          onOpenChange={(o) => !o && setLockDialogMode(null)}
          onUpdated={(updated) => {
            setFile(updated);
            hydrateData();
          }}
        />
      )}
    </div>
  );
}
