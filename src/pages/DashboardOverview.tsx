import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Notizen, NotizErstellen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { NotizenDialog } from '@/components/dialogs/NotizenDialog';
import { NotizErstellenDialog } from '@/components/dialogs/NotizErstellenDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Plus, Search, StickyNote, Pencil, Trash2, Clock, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

// Pastel note colors for visual variety
const NOTE_COLORS = [
  'bg-yellow-50 border-yellow-200',
  'bg-blue-50 border-blue-200',
  'bg-green-50 border-green-200',
  'bg-pink-50 border-pink-200',
  'bg-purple-50 border-purple-200',
  'bg-orange-50 border-orange-200',
];

function getNoteColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return NOTE_COLORS[Math.abs(hash) % NOTE_COLORS.length];
}

export default function DashboardOverview() {
  const { notizen, notizErstellen, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'notizen' | 'notiz_erstellen'>('notizen');

  // Notizen dialog state
  const [notizenDialogOpen, setNotizenDialogOpen] = useState(false);
  const [editNotiz, setEditNotiz] = useState<Notizen | null>(null);
  const [deleteNotiz, setDeleteNotiz] = useState<Notizen | null>(null);

  // NotizErstellen dialog state
  const [neueNotizDialogOpen, setNeueNotizDialogOpen] = useState(false);
  const [editNeueNotiz, setEditNeueNotiz] = useState<NotizErstellen | null>(null);
  const [deleteNeueNotiz, setDeleteNeueNotiz] = useState<NotizErstellen | null>(null);

  // Expanded note state
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredNotizen = useMemo(() => {
    if (!search.trim()) return notizen;
    const q = search.toLowerCase();
    return notizen.filter(n =>
      (n.fields.titel ?? '').toLowerCase().includes(q) ||
      (n.fields.inhalt ?? '').toLowerCase().includes(q)
    );
  }, [notizen, search]);

  const filteredNeueNotizen = useMemo(() => {
    if (!search.trim()) return notizErstellen;
    const q = search.toLowerCase();
    return notizErstellen.filter(n =>
      (n.fields.notiz_titel ?? '').toLowerCase().includes(q) ||
      (n.fields.notiz_text ?? '').toLowerCase().includes(q)
    );
  }, [notizErstellen, search]);

  const handleDeleteNotiz = useCallback(async () => {
    if (!deleteNotiz) return;
    await LivingAppsService.deleteNotizenEntry(deleteNotiz.record_id);
    fetchAll();
    setDeleteNotiz(null);
  }, [deleteNotiz, fetchAll]);

  const handleDeleteNeueNotiz = useCallback(async () => {
    if (!deleteNeueNotiz) return;
    await LivingAppsService.deleteNotizErstellenEntry(deleteNeueNotiz.record_id);
    fetchAll();
    setDeleteNeueNotiz(null);
  }, [deleteNeueNotiz, fetchAll]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const totalNotes = notizen.length + notizErstellen.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Meine Notizen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalNotes === 0 ? 'Noch keine Notizen' : `${totalNotes} ${totalNotes === 1 ? 'Notiz' : 'Notizen'} gesamt`}
          </p>
        </div>
        <Button
          onClick={() => activeTab === 'notizen' ? setNotizenDialogOpen(true) : setNeueNotizDialogOpen(true)}
          className="shrink-0 gap-2"
        >
          <Plus size={16} />
          Neue Notiz
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Notizen durchsuchen..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab('notizen')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'notizen'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-muted text-muted-foreground hover:bg-muted/70'
          }`}
        >
          <StickyNote size={15} />
          Notizen
          <Badge variant={activeTab === 'notizen' ? 'secondary' : 'outline'} className="text-xs ml-0.5">
            {notizen.length}
          </Badge>
        </button>
        <button
          onClick={() => setActiveTab('notiz_erstellen')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'notiz_erstellen'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-muted text-muted-foreground hover:bg-muted/70'
          }`}
        >
          <FileText size={15} />
          Notiz erstellen
          <Badge variant={activeTab === 'notiz_erstellen' ? 'secondary' : 'outline'} className="text-xs ml-0.5">
            {notizErstellen.length}
          </Badge>
        </button>
      </div>

      {/* Notes Board */}
      {activeTab === 'notizen' ? (
        filteredNotizen.length === 0 ? (
          <EmptyState
            onAdd={() => setNotizenDialogOpen(true)}
            text={search ? 'Keine Notizen gefunden' : 'Noch keine Notizen'}
            subtext={search ? 'Versuche einen anderen Suchbegriff' : 'Erstelle deine erste Notiz'}
          />
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-0">
            {filteredNotizen.map(note => {
              const isExpanded = expandedId === note.record_id;
              const color = getNoteColor(note.record_id);
              const content = note.fields.inhalt ?? '';
              const isLong = content.length > 180;
              return (
                <div
                  key={note.record_id}
                  className={`break-inside-avoid mb-4 rounded-2xl border p-4 shadow-sm cursor-pointer group transition-all hover:shadow-md ${color}`}
                  onClick={() => isLong && setExpandedId(isExpanded ? null : note.record_id)}
                >
                  {note.fields.titel && (
                    <h3 className="font-semibold text-sm text-foreground mb-2 leading-snug">
                      {note.fields.titel}
                    </h3>
                  )}
                  {content && (
                    <p className={`text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap ${
                      isLong && !isExpanded ? 'line-clamp-6' : ''
                    }`}>
                      {content}
                    </p>
                  )}
                  {isLong && !isExpanded && (
                    <span className="text-xs text-primary font-medium mt-1 block">Mehr anzeigen</span>
                  )}
                  {isLong && isExpanded && (
                    <span className="text-xs text-primary font-medium mt-1 block">Weniger anzeigen</span>
                  )}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-black/5">
                    {note.fields.erstellt_am ? (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock size={11} />
                        {formatDate(note.fields.erstellt_am)}
                      </span>
                    ) : (
                      <span />
                    )}
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                      <button
                        className="p-1.5 rounded-lg hover:bg-black/10 text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => { setEditNotiz(note); setNotizenDialogOpen(true); }}
                        title="Bearbeiten"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        onClick={() => setDeleteNotiz(note)}
                        title="Löschen"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        filteredNeueNotizen.length === 0 ? (
          <EmptyState
            onAdd={() => setNeueNotizDialogOpen(true)}
            text={search ? 'Keine Einträge gefunden' : 'Noch keine Einträge'}
            subtext={search ? 'Versuche einen anderen Suchbegriff' : 'Erstelle deinen ersten Eintrag'}
          />
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-0">
            {filteredNeueNotizen.map(note => {
              const isExpanded = expandedId === note.record_id;
              const color = getNoteColor(note.record_id);
              const content = note.fields.notiz_text ?? '';
              const isLong = content.length > 180;
              return (
                <div
                  key={note.record_id}
                  className={`break-inside-avoid mb-4 rounded-2xl border p-4 shadow-sm cursor-pointer group transition-all hover:shadow-md ${color}`}
                  onClick={() => isLong && setExpandedId(isExpanded ? null : note.record_id)}
                >
                  {note.fields.notiz_titel && (
                    <h3 className="font-semibold text-sm text-foreground mb-2 leading-snug">
                      {note.fields.notiz_titel}
                    </h3>
                  )}
                  {content && (
                    <p className={`text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap ${
                      isLong && !isExpanded ? 'line-clamp-6' : ''
                    }`}>
                      {content}
                    </p>
                  )}
                  {isLong && !isExpanded && (
                    <span className="text-xs text-primary font-medium mt-1 block">Mehr anzeigen</span>
                  )}
                  {isLong && isExpanded && (
                    <span className="text-xs text-primary font-medium mt-1 block">Weniger anzeigen</span>
                  )}
                  <div className="flex items-center justify-end mt-3 pt-3 border-t border-black/5">
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                      <button
                        className="p-1.5 rounded-lg hover:bg-black/10 text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => { setEditNeueNotiz(note); setNeueNotizDialogOpen(true); }}
                        title="Bearbeiten"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        onClick={() => setDeleteNeueNotiz(note)}
                        title="Löschen"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Floating Add Button for mobile */}
      <button
        onClick={() => activeTab === 'notizen' ? setNotizenDialogOpen(true) : setNeueNotizDialogOpen(true)}
        className="fixed bottom-6 right-6 sm:hidden w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform z-20"
      >
        <Plus size={24} />
      </button>

      {/* Notizen Dialog */}
      <NotizenDialog
        open={notizenDialogOpen}
        onClose={() => { setNotizenDialogOpen(false); setEditNotiz(null); }}
        onSubmit={async (fields) => {
          if (editNotiz) {
            await LivingAppsService.updateNotizenEntry(editNotiz.record_id, fields);
          } else {
            await LivingAppsService.createNotizenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editNotiz?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Notizen']}
      />

      {/* Notiz Erstellen Dialog */}
      <NotizErstellenDialog
        open={neueNotizDialogOpen}
        onClose={() => { setNeueNotizDialogOpen(false); setEditNeueNotiz(null); }}
        onSubmit={async (fields) => {
          if (editNeueNotiz) {
            await LivingAppsService.updateNotizErstellenEntry(editNeueNotiz.record_id, fields);
          } else {
            await LivingAppsService.createNotizErstellenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editNeueNotiz?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['NotizErstellen']}
      />

      {/* Delete Confirmations */}
      <ConfirmDialog
        open={!!deleteNotiz}
        title="Notiz löschen"
        description="Möchtest du diese Notiz wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDeleteNotiz}
        onClose={() => setDeleteNotiz(null)}
      />
      <ConfirmDialog
        open={!!deleteNeueNotiz}
        title="Eintrag löschen"
        description="Möchtest du diesen Eintrag wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDeleteNeueNotiz}
        onClose={() => setDeleteNeueNotiz(null)}
      />
    </div>
  );
}

function EmptyState({ onAdd, text, subtext }: { onAdd: () => void; text: string; subtext: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
        <StickyNote size={28} className="text-muted-foreground" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">{text}</h3>
        <p className="text-sm text-muted-foreground">{subtext}</p>
      </div>
      <Button onClick={onAdd} variant="outline" className="gap-2">
        <Plus size={15} />
        Notiz erstellen
      </Button>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <Skeleton className="h-10 w-64" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="break-inside-avoid mb-4">
            <Skeleton className={`rounded-2xl ${i % 3 === 0 ? 'h-40' : i % 3 === 1 ? 'h-28' : 'h-52'}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <AlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
