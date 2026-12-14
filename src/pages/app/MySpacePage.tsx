
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ChevronRight,
  Copy,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  Grid3X3,
  List,
  Lock,
  Palette,
  Pin,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FileLockDialog } from '@/components/space/FileLockDialog';
import {
  createFile,
  createFolder,
  deleteFile,
  deleteFolder,
  duplicateFile,
  duplicateFolder,
  listFiles,
  listFolders,
  listJournalTemplates,
  updateFile,
  updateFolder,
} from '@/services/spaceService';
import {
  createCanvasPage,
  duplicateCanvasImageAsset,
  saveCanvasPageSnapshot,
} from '@/services/canvasService';
import { updatePreferences } from '@/services/profileService';
import {
  DEFAULT_FILE_TYPES,
  type BackgroundTexture,
  type CanvasObject,
  type Folder as FolderType,
  type JournalTemplate,
  type WellNestFile,
} from '@/types/wellnest';

const COVER_COLORS = ['#EFEAF8', '#FAF6EE', '#E5EDE6', '#FBEAEF', '#F3ECE0'];

const EMPTY_DOCUMENT = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

// Only use texture values supported by BackgroundTexture.
const VALID_TEXTURES: BackgroundTexture[] = [
  'none',
  'paper-grain',
  'dotted',
  'lined',
  'grid',
];

function getSafeBackgroundTexture(value: unknown): BackgroundTexture {
  if (
    typeof value === 'string' &&
    VALID_TEXTURES.includes(value as BackgroundTexture)
  ) {
    return value as BackgroundTexture;
  }

  return 'paper-grain';
}

function isValidJournalDocument(
  value: unknown
): value is Record<string, unknown> & {
  type: 'doc';
  content: unknown[];
} {
  if (!value || typeof value !== 'object') return false;

  const document = value as Record<string, unknown>;

  return document.type === 'doc' && Array.isArray(document.content);
}

export function MySpacePage() {
  const { user, preferences, refreshProfile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [folders, setFolders] = useState<FolderType[]>([]);
  const [files, setFiles] = useState<WellNestFile[]>([]);
  const [templates, setTemplates] = useState<JournalTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'updated' | 'title'>('updated');

  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null);
  const [folderName, setFolderName] = useState('');
  const [folderDesc, setFolderDesc] = useState('');
  const [folderColor, setFolderColor] = useState('#EFEAF8');

  const [fileDialogOpen, setFileDialogOpen] = useState(false);
  const [fileTitle, setFileTitle] = useState('');
  const [fileType, setFileType] = useState('Personal Diary');
  const [customTypeInput, setCustomTypeInput] = useState('');
  const [fileDesc, setFileDesc] = useState('');
  const [fileTags, setFileTags] = useState('');
  const [fileCoverColor, setFileCoverColor] = useState('#FAF6EE');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const [moveFileTarget, setMoveFileTarget] = useState<WellNestFile | null>(null);
  const [lockTarget, setLockTarget] = useState<{
    file: WellNestFile;
    mode: 'lock' | 'manage';
  } | null>(null);

  const allFileTypes = useMemo(() => {
    const custom = preferences?.custom_file_types ?? [];
    return Array.from(new Set([...DEFAULT_FILE_TYPES, ...custom]));
  }, [preferences?.custom_file_types]);

  const effectiveFileType = customTypeInput.trim() || fileType;

  const availableTemplates = useMemo(() => {
    if (effectiveFileType === 'Visual Diary') {
      return templates.filter((template) => Boolean(template.canvas_template));
    }

    return templates.filter((template) =>
      isValidJournalDocument(template.content_template)
    );
  }, [templates, effectiveFileType]);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;

    setLoading(true);

    try {
      const [fld, fls, tmpls] = await Promise.all([
        listFolders(user.id),
        listFiles(user.id),
        listJournalTemplates(user.id),
      ]);

      setFolders(fld);
      setFiles(fls);
      setTemplates(tmpls);
    } catch (err) {
      toast({
        title: 'Could not load My Space',
        description:
          err instanceof Error ? err.message : 'Check Supabase connection.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    const createParam = searchParams.get('create');

    if (createParam === 'file') {
      setFileType('Personal Diary');
      setCustomTypeInput('');
      setSelectedTemplateId('');
      setFileDialogOpen(true);
      setSearchParams({}, { replace: true });
    } else if (createParam === 'visual') {
      setFileType('Visual Diary');
      setCustomTypeInput('');
      setSelectedTemplateId('');
      setFileDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const breadcrumbs = useMemo(() => {
    const chain: FolderType[] = [];
    let cursor = currentFolderId;

    while (cursor) {
      const found = folders.find((folder) => folder.id === cursor);
      if (!found) break;

      chain.unshift(found);
      cursor = found.parent_id;
    }

    return chain;
  }, [currentFolderId, folders]);

  const visibleFolders = useMemo(() => {
    return folders.filter((folder) => {
      if (folder.is_archived !== showArchived) return false;
      if (!search && folder.parent_id !== currentFolderId) return false;

      if (
        search &&
        !folder.name.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [folders, showArchived, currentFolderId, search]);

  const visibleFiles = useMemo(() => {
    const filtered = files.filter((file) => {
      if (file.is_archived !== showArchived) return false;
      if (!search && file.folder_id !== currentFolderId) return false;
      if (typeFilter !== 'all' && file.file_type !== typeFilter) return false;

      if (search) {
        const query = search.toLowerCase();
        const matchTitle = file.title.toLowerCase().includes(query);
        const matchTags = file.tags.some((tag) =>
          tag.toLowerCase().includes(query)
        );
        const matchDesc = file.description.toLowerCase().includes(query);

        if (!matchTitle && !matchTags && !matchDesc) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;

      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }

      return (
        new Date(b.updated_at).getTime() -
        new Date(a.updated_at).getTime()
      );
    });
  }, [files, showArchived, currentFolderId, typeFilter, search, sortBy]);

  const resetFileDialog = () => {
    setFileTitle('');
    setFileDesc('');
    setFileTags('');
    setCustomTypeInput('');
    setSelectedTemplateId('');
    setFileCoverColor('#FAF6EE');
  };

  const handleSaveFolder = async () => {
    if (!user || !folderName.trim()) {
      toast({ title: 'Folder name is required', variant: 'error' });
      return;
    }

    try {
      if (editingFolder) {
        const updated = await updateFolder(editingFolder.id, {
          name: folderName.trim(),
          description: folderDesc.trim(),
          cover_color: folderColor,
        });

        setFolders((prev) =>
          prev.map((folder) =>
            folder.id === updated.id ? updated : folder
          )
        );

        toast({ title: 'Folder updated', variant: 'success' });
      } else {
        const created = await createFolder(user.id, {
          name: folderName.trim(),
          description: folderDesc.trim(),
          icon: 'Folder',
          cover_color: folderColor,
          parent_id: currentFolderId,
        });

        setFolders((prev) => [...prev, created]);
        toast({ title: 'Folder created', variant: 'success' });
      }

      setFolderDialogOpen(false);
      setEditingFolder(null);
      setFolderName('');
      setFolderDesc('');
    } catch (err) {
      toast({
        title: 'Folder action failed',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    }
  };

  const handleCreateFile = async () => {
    if (!user || !fileTitle.trim()) {
      toast({ title: 'File title is required', variant: 'error' });
      return;
    }

    const chosenType = customTypeInput.trim() || fileType;

    const chosenTemplate = availableTemplates.find(
      (template) => template.id === selectedTemplateId
    );

    try {
      if (
        customTypeInput.trim() &&
        !allFileTypes.includes(customTypeInput.trim())
      ) {
        const nextCustom = [
          ...(preferences?.custom_file_types ?? []),
          customTypeInput.trim(),
        ];

        await updatePreferences(user.id, {
          custom_file_types: nextCustom,
        });

        await refreshProfile();
      }

      const created = await createFile(user.id, {
        title: fileTitle.trim(),
        file_type: chosenType,
        folder_id: currentFolderId,
        template_id: chosenTemplate?.id ?? null,
        description: fileDesc.trim(),
        cover_color: chosenTemplate?.preview_color || fileCoverColor,
        tags: fileTags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        content: isValidJournalDocument(chosenTemplate?.content_template)
          ? chosenTemplate.content_template
          : EMPTY_DOCUMENT,
      });

      let canvasTemplateApplied = false;

      if (chosenType === 'Visual Diary' && chosenTemplate?.canvas_template) {
        try {
          const canvasTemplate = chosenTemplate.canvas_template;

          const page = await createCanvasPage(
            user.id,
            created.id,
            1,
            {
              title: 'Page 1',
              background_color:
                canvasTemplate.background_color || '#FDFBF7',
              background_texture: getSafeBackgroundTexture(
                canvasTemplate.background_texture
              ),
            }
          );

          const now = new Date().toISOString();

          const objects: CanvasObject[] = await Promise.all(
            (canvasTemplate.objects ?? []).map(async (object) => {
              let props = { ...(object.props ?? {}) };
              if (object.object_type === 'photo' && typeof props.storagePath === 'string' && props.storagePath) {
                const copied = await duplicateCanvasImageAsset(user.id, created.id, props.storagePath, object.name);
                props = { ...props, storagePath: copied.storagePath, imageUrl: copied.signedUrl };
              }
              return {
                ...object,
                props,
                id: crypto.randomUUID(),
                user_id: user.id,
                page_id: page.id,
                created_at: now,
                updated_at: now,
              };
            })
          );

          await saveCanvasPageSnapshot(user.id, page, objects);
          canvasTemplateApplied = true;
        } catch (canvasError) {
          console.error('Visual template initialization failed:', canvasError);

          toast({
            title: 'File created, but template could not be applied',
            description:
              canvasError instanceof Error
                ? canvasError.message
                : 'The Visual Diary will open with a blank canvas.',
            variant: 'error',
          });
        }
      }

      setFiles((prev) => [created, ...prev]);
      setFileDialogOpen(false);
      resetFileDialog();

      if (canvasTemplateApplied) {
        toast({ title: 'File created with template', variant: 'success' });
      } else if (chosenType !== 'Visual Diary' || !chosenTemplate?.canvas_template) {
        toast({ title: 'File created', variant: 'success' });
      }

      navigate(
        chosenType === 'Visual Diary'
          ? `/app/space/studio/${created.id}`
          : `/app/space/file/${created.id}`
      );
    } catch (err) {
      toast({
        title: 'Failed to create file',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-semibold">My Space</h1>
          <p className="text-sm text-muted-foreground">
            Organize folders, diaries, study notes, meeting checklists, and
            visual spreads your way.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEditingFolder(null);
              setFolderName('');
              setFolderDesc('');
              setFolderDialogOpen(true);
            }}
          >
            <FolderPlus className="h-4 w-4" /> New Folder
          </Button>

          <Button
            onClick={() => {
              resetFileDialog();
              setFileDialogOpen(true);
            }}
          >
            <FilePlus2 className="h-4 w-4" /> New File
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <button
              type="button"
              onClick={() => setCurrentFolderId(null)}
              className={`rounded-lg px-2 py-1 font-medium hover:bg-muted ${
                currentFolderId === null
                  ? 'text-primary'
                  : 'text-muted-foreground'
              }`}
            >
              Root Space
            </button>

            {breadcrumbs.map((crumb) => (
              <span key={crumb.id} className="flex items-center gap-1">
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(crumb.id)}
                  className="rounded-lg px-2 py-1 font-medium hover:bg-muted text-foreground"
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={showArchived ? 'soft' : 'ghost'}
              onClick={() => setShowArchived((value) => !value)}
            >
              <Archive className="h-3.5 w-3.5" />
              {showArchived ? 'Viewing Archived' : 'Archive'}
            </Button>

            <div className="inline-flex rounded-xl border border-border p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={`rounded-lg p-1.5 ${
                  viewMode === 'grid'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode('list')}
                className={`rounded-lg p-1.5 ${
                  viewMode === 'list'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search files, folders, or tags..."
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by file type"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="sm:col-span-3 h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">All file types</option>
            {allFileTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort files"
            value={sortBy}
            onChange={(event) =>
              setSortBy(event.target.value as 'updated' | 'title')
            }
            className="sm:col-span-3 h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="updated">Sort: Recently updated</option>
            <option value="title">Sort: Alphabetical</option>
          </select>
        </div>
      </div>

      {visibleFolders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Folders
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleFolders.map((folder) => (
              <Card key={folder.id} className="group hover:shadow-soft">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(folder.id)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <div
                        className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border border-border/50"
                        style={{ backgroundColor: folder.cover_color }}
                      >
                        <Folder className="h-5 w-5 text-primary" />
                      </div>

                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          {folder.name}
                        </p>
                        {folder.description && (
                          <p className="text-xs text-muted-foreground truncate">
                            {folder.description}
                          </p>
                        )}
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-border/60">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingFolder(folder);
                        setFolderName(folder.name);
                        setFolderDesc(folder.description);
                        setFolderColor(folder.cover_color);
                        setFolderDialogOpen(true);
                      }}
                    >
                      Rename
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      title="Duplicate folder"
                      onClick={async () => {
                        if (!user) return;

                        const copy = await duplicateFolder(user.id, folder);
                        setFolders((prev) => [...prev, copy]);

                        toast({
                          title: 'Folder duplicated',
                          variant: 'success',
                        });
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      title={
                        folder.is_archived
                          ? 'Restore folder'
                          : 'Archive folder'
                      }
                      onClick={async () => {
                        const updated = await updateFolder(folder.id, {
                          is_archived: !folder.is_archived,
                        });

                        setFolders((prev) =>
                          prev.map((item) =>
                            item.id === updated.id ? updated : item
                          )
                        );
                      }}
                    >
                      {folder.is_archived ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      title="Delete folder"
                      onClick={async () => {
                        await deleteFolder(folder.id);

                        setFolders((prev) =>
                          prev.filter((item) => item.id !== folder.id)
                        );

                        toast({
                          title: 'Folder deleted',
                          variant: 'info',
                        });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Files
        </h2>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((number) => (
              <div
                key={number}
                className="h-40 rounded-2xl border border-border bg-muted/40 animate-pulse"
              />
            ))}
          </div>
        ) : visibleFiles.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <FileText className="mx-auto h-9 w-9 text-muted-foreground/70" />

              <h3 className="font-serif text-lg font-semibold">
                {showArchived
                  ? 'No archived files here'
                  : 'This folder is waiting for your first file'}
              </h3>

              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Create a personal diary, meeting checklist, study notebook,
                travel journal, or open a blank Visual Diary Studio canvas.
              </p>

              {!showArchived && (
                <Button
                  onClick={() => {
                    resetFileDialog();
                    setFileDialogOpen(true);
                  }}
                >
                  <FilePlus2 className="h-4 w-4" /> Create Your First File
                </Button>
              )}
            </CardContent>
          </Card>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleFiles.map((file) => {
              const targetRoute =
                file.file_type === 'Visual Diary'
                  ? `/app/space/studio/${file.id}`
                  : `/app/space/file/${file.id}`;

              return (
                <Card
                  key={file.id}
                  className="flex flex-col justify-between overflow-hidden hover:shadow-soft"
                >
                  <div>
                    <div
                      className="h-3 w-full"
                      style={{
                        backgroundColor: file.cover_color || '#FAF6EE',
                      }}
                    />

                    <CardContent className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={targetRoute}
                          className="min-w-0 flex-1 group"
                        >
                          <h3 className="font-serif text-lg font-semibold truncate group-hover:text-primary transition-colors">
                            {file.title}
                          </h3>
                        </Link>

                        {file.is_locked && (
                          <Badge variant="lavender" className="shrink-0">
                            <Lock className="h-3 w-3" /> Locked
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="cream">{file.file_type}</Badge>

                        {file.tags.slice(0, 3).map((tag) => (
                          <Badge key={tag} variant="outline">
                            #{tag}
                          </Badge>
                        ))}
                      </div>

                      <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                        {file.is_locked
                          ? 'Content preview hidden while file protection is active.'
                          : file.description ||
                            file.plain_preview ||
                            'Open to write, attach media, or design.'}
                      </p>
                    </CardContent>
                  </div>

                  <div className="flex items-center justify-between border-t border-border/70 px-4 py-2.5 bg-muted/20">
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" asChild>
                        <Link to={targetRoute}>Open</Link>
                      </Button>

                      {file.file_type !== 'Visual Diary' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          asChild
                          title="Open in Visual Diary Studio"
                        >
                          <Link to={`/app/space/studio/${file.id}`}>
                            <Palette className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5">
                      <Button
                        size="icon"
                        variant="ghost"
                        title={file.is_pinned ? 'Unpin' : 'Pin'}
                        onClick={async () => {
                          const updated = await updateFile(file.id, {
                            is_pinned: !file.is_pinned,
                          });

                          setFiles((prev) =>
                            prev.map((item) =>
                              item.id === updated.id ? updated : item
                            )
                          );
                        }}
                      >
                        <Pin
                          className={`h-3.5 w-3.5 ${
                            file.is_pinned
                              ? 'text-primary fill-primary'
                              : ''
                          }`}
                        />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        title={
                          file.is_locked
                            ? 'Manage lock'
                            : 'Lock file with password'
                        }
                        onClick={() =>
                          setLockTarget({
                            file,
                            mode: file.is_locked ? 'manage' : 'lock',
                          })
                        }
                      >
                        <Lock
                          className={`h-3.5 w-3.5 ${
                            file.is_locked ? 'text-primary' : ''
                          }`}
                        />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        title="Move to folder"
                        onClick={() => setMoveFileTarget(file)}
                      >
                        <Folder className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        title="Duplicate file"
                        onClick={async () => {
                          if (!user) return;

                          const copy = await duplicateFile(user.id, file);
                          setFiles((prev) => [copy, ...prev]);

                          toast({
                            title: 'File duplicated',
                            variant: 'success',
                          });
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        title={file.is_archived ? 'Restore' : 'Archive'}
                        onClick={async () => {
                          const updated = await updateFile(file.id, {
                            is_archived: !file.is_archived,
                          });

                          setFiles((prev) =>
                            prev.map((item) =>
                              item.id === updated.id ? updated : item
                            )
                          );
                        }}
                      >
                        {file.is_archived ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        title="Delete file"
                        onClick={async () => {
                          await deleteFile(file.id);

                          setFiles((prev) =>
                            prev.filter((item) => item.id !== file.id)
                          );

                          toast({
                            title: 'File deleted',
                            variant: 'info',
                          });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border">
            {visibleFiles.map((file) => {
              const targetRoute =
                file.file_type === 'Visual Diary'
                  ? `/app/space/studio/${file.id}`
                  : `/app/space/file/${file.id}`;

              return (
                <div
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <Link
                    to={targetRoute}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <div
                      className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: file.cover_color }}
                    >
                      {file.is_locked ? (
                        <Lock className="h-4 w-4 text-primary" />
                      ) : (
                        <FileText className="h-4 w-4 text-primary" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">
                        {file.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {file.file_type}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2">
                    {file.is_locked && (
                      <Badge variant="lavender">Locked</Badge>
                    )}

                    <Button size="sm" variant="outline" asChild>
                      <Link to={targetRoute}>Open</Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingFolder ? 'Edit Folder' : 'Create New Folder'}
            </DialogTitle>
            <DialogDescription>
              Organize files into folders and nested subfolders.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Folder Name</label>
              <Input
                value={folderName}
                onChange={(event) => setFolderName(event.target.value)}
                placeholder="e.g., Semester 4, Travel 2026, Client Projects"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={folderDesc}
                onChange={(event) => setFolderDesc(event.target.value)}
                placeholder="Optional short description"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Cover Color</label>
              <div className="flex gap-2">
                {COVER_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setFolderColor(color)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      folderColor === color
                        ? 'border-primary scale-110'
                        : 'border-border'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Select color ${color}`}
                  />
                ))}
              </div>
            </div>

            <Button className="w-full" onClick={handleSaveFolder}>
              {editingFolder ? 'Save Changes' : 'Create Folder'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={fileDialogOpen} onOpenChange={setFileDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create New Independent File</DialogTitle>
            <DialogDescription>
              Choose a file type and optionally start from a compatible
              template.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Title</label>
              <Input
                value={fileTitle}
                onChange={(event) => setFileTitle(event.target.value)}
                placeholder="e.g., Kyoto Autumn Journal or Sprint Planning Notes"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">File Type</label>
                <select
                  value={fileType}
                  onChange={(event) => {
                    setFileType(event.target.value);
                    setCustomTypeInput('');
                    setSelectedTemplateId('');
                  }}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  {allFileTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  Or Custom File Type
                </label>
                <Input
                  value={customTypeInput}
                  onChange={(event) => {
                    setCustomTypeInput(event.target.value);
                    setSelectedTemplateId('');
                  }}
                  placeholder="e.g., Recipe Book, Reading Log"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">
                Starter Template (Optional)
              </label>

              <select
                value={selectedTemplateId}
                onChange={(event) =>
                  setSelectedTemplateId(event.target.value)
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">Blank Page</option>

                {availableTemplates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name} ({template.category})
                  </option>
                ))}
              </select>

              <p className="text-xs text-muted-foreground">
                {effectiveFileType === 'Visual Diary'
                  ? 'Your saved visual templates appear here. They apply the background, texture, and editable layers to this diary.'
                  : 'Journal templates apply their saved writing structure to the diary entry.'}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  Tags (comma separated)
                </label>
                <Input
                  value={fileTags}
                  onChange={(event) => setFileTags(event.target.value)}
                  placeholder="travel, memories, 2026"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Cover Accent</label>
                <div className="flex gap-2 pt-1">
                  {COVER_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFileCoverColor(color)}
                      className={`h-8 w-8 rounded-full border-2 ${
                        fileCoverColor === color
                          ? 'border-primary scale-110'
                          : 'border-border'
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Select color ${color}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={fileDesc}
                onChange={(event) => setFileDesc(event.target.value)}
                placeholder="What will you keep in this file?"
              />
            </div>

            <Button className="w-full" onClick={handleCreateFile}>
              Create &amp; Open File
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={moveFileTarget !== null}
        onOpenChange={(open) => !open && setMoveFileTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Move "{moveFileTarget?.title}"
            </DialogTitle>
            <DialogDescription>
              Select the destination folder.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            <button
              type="button"
              onClick={async () => {
                if (!moveFileTarget) return;

                const updated = await updateFile(moveFileTarget.id, {
                  folder_id: null,
                });

                setFiles((prev) =>
                  prev.map((file) =>
                    file.id === updated.id ? updated : file
                  )
                );

                setMoveFileTarget(null);

                toast({
                  title: 'Moved to Root Space',
                  variant: 'success',
                });
              }}
              className="w-full text-left rounded-xl border border-border p-3 text-sm hover:bg-muted"
            >
              Root Space (No Folder)
            </button>

            {folders
              .filter((folder) => !folder.is_archived)
              .map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={async () => {
                    if (!moveFileTarget) return;

                    const updated = await updateFile(moveFileTarget.id, {
                      folder_id: folder.id,
                    });

                    setFiles((prev) =>
                      prev.map((file) =>
                        file.id === updated.id ? updated : file
                      )
                    );

                    setMoveFileTarget(null);

                    toast({
                      title: `Moved to ${folder.name}`,
                      variant: 'success',
                    });
                  }}
                  className="w-full text-left rounded-xl border border-border p-3 text-sm hover:bg-muted flex items-center gap-2"
                >
                  <Folder className="h-4 w-4 text-primary" />
                  {folder.name}
                </button>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      {lockTarget && (
        <FileLockDialog
          file={lockTarget.file}
          mode={lockTarget.mode}
          open={true}
          onOpenChange={(open) => !open && setLockTarget(null)}
          onUpdated={(updated) => {
            setFiles((prev) =>
              prev.map((file) =>
                file.id === updated.id ? updated : file
              )
            );
          }}
        />
      )}
    </div>
  );
}
