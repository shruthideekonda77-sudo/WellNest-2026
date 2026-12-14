import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, CheckCircle2, FileText, Image as ImageIcon, PauseCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toIsoDate } from '@/lib/utils';
import { listFiles, listRecentMediaAttachments } from '@/services/spaceService';
import { computeDailyStats, listTasksInRange } from '@/services/dailyService';
import type { DailyTask, MediaAttachment, WellNestFile } from '@/types/wellnest';

export function InsightsPage() {
  const { user } = useAuth();
  const [files, setFiles] = useState<WellNestFile[]>([]);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [memories, setMemories] = useState<MediaAttachment[]>([]);

  useEffect(() => {
    if (!user) return;
    const today = toIsoDate(new Date());
    const thirtyAgo = toIsoDate(subDays(new Date(), 29));
    Promise.all([
      listFiles(user.id),
      listTasksInRange(user.id, thirtyAgo, today),
      listRecentMediaAttachments(user.id, 12),
    ]).then(([fl, tk, mem]) => {
      setFiles(fl);
      setTasks(tk);
      setMemories(mem);
    });
  }, [user]);

  const overallStats = useMemo(() => computeDailyStats(tasks), [tasks]);

  const dailyChartData = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => toIsoDate(subDays(new Date(), 13 - i)));
    return days.map((date) => {
      const dayTasks = tasks.filter((t) => t.plan_date === date);
      const st = computeDailyStats(dayTasks);
      return {
        label: format(new Date(`${date}T00:00:00`), 'MMM d'),
        done: st.completed,
        postponed: st.postponed,
        skipped: st.skipped,
        todo: st.pending,
      };
    });
  }, [tasks]);

  const fileTypeCounts = useMemo(() => {
    const map = new Map<string, number>();
    files.forEach((f) => map.set(f.file_type, (map.get(f.file_type) ?? 0) + 1));
    return Array.from(map.entries()).map(([type, count]) => ({ type, count }));
  }, [files]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">Workspace Insights</h1>
        <p className="text-sm text-muted-foreground">
          A clear overview of your daily task progress, postponement patterns, journal activity, and saved memories.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center gap-3.5">
            <div className="rounded-2xl bg-sage-100 p-3 text-sage-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">30-Day Completion</p>
              <p className="font-serif text-2xl font-semibold">{overallStats.completionRate}%</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3.5">
            <div className="rounded-2xl bg-amber-100 p-3 text-amber-700">
              <PauseCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Postponed Tasks (30d)</p>
              <p className="font-serif text-2xl font-semibold">{overallStats.postponed}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3.5">
            <div className="rounded-2xl bg-lavender-100 p-3 text-lavender-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Created Files</p>
              <p className="font-serif text-2xl font-semibold">{files.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3.5">
            <div className="rounded-2xl bg-blush-100 p-3 text-blush-500">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Saved Memories</p>
              <p className="font-serif text-2xl font-semibold">{memories.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">14-Day Task Completion & Postponement Trend</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyChartData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="done" name="Completed" stroke="#5F886A" fill="#CBDCCF" />
                <Area type="monotone" dataKey="postponed" name="Postponed" stroke="#8C6EC7" fill="#DED4F1" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Workspace Composition by File Type</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {fileTypeCounts.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Create files in My Space to see your workspace breakdown.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fileTypeCounts}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Files" fill="#8C6EC7" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Memory Timeline & Recently Updated Items */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-blush-500" /> Memory Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {memories.length === 0 ? (
              <p className="text-xs text-muted-foreground">No media memories saved yet.</p>
            ) : (
              memories.map((m) => (
                <Link
                  key={m.id}
                  to={`/app/space/file/${m.file_id}`}
                  className="flex items-center justify-between rounded-xl border border-border p-3 text-xs hover:bg-muted/50"
                >
                  <div>
                    <p className="font-semibold">{m.caption || m.file_name}</p>
                    <p className="text-muted-foreground">{format(new Date(m.created_at), 'MMM d, yyyy')}</p>
                  </div>
                  <Badge variant="blush">{m.media_type}</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" /> Recently Updated Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {files.slice(0, 6).map((f) => (
              <Link
                key={f.id}
                to={`/app/space/file/${f.id}`}
                className="flex items-center justify-between rounded-xl border border-border p-3 text-xs hover:bg-muted/50"
              >
                <div>
                  <p className="font-semibold">{f.title}</p>
                  <p className="text-muted-foreground">
                    Updated {format(new Date(f.updated_at), 'MMM d, h:mm a')}
                  </p>
                </div>
                <Badge variant="cream">{f.file_type}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
