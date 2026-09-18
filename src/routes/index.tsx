import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/study/AppHeader";
import { SourcePanel } from "@/components/study/SourcePanel";
import { VideoPanel } from "@/components/study/VideoPanel";
import { StudyPlanPanel } from "@/components/study/StudyPlanPanel";
import { TranscriptPanel } from "@/components/study/TranscriptPanel";
import { NotesStudio } from "@/components/study/NotesStudio";
import { BackupPanel } from "@/components/study/BackupPanel";
import { GeminiKeyDialog } from "@/components/study/GeminiKeyDialog";
import { AuthDialog } from "@/components/study/AuthDialog";
import { StorageDialog } from "@/components/study/StorageDialog";
import { StepCard } from "@/components/study/StepCard";
import { WorkspaceRail } from "@/components/study/WorkspaceRail";
import { useStudyBuddy } from "@/hooks/use-study-buddy";
import { useTheme } from "@/hooks/use-theme";

const title = "YT Study-Buddy — Turn YouTube lectures into study notes";
const description =
  "Plan a YouTube course, track watch time at any playback speed, pull lecture transcripts, and generate AI study notes — synced to your account.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const store = useStudyBuddy();
  const { theme, toggleTheme } = useTheme();
  const [keyDialogOpen, setKeyDialogOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [storageDialogOpen, setStorageDialogOpen] = useState(false);

  const {
    data,
    setData,
    hydrated,
    signedIn,
    email,
    remote,
    setRemote,
    target,
    online,
    syncState,
    syncError,
    lastSyncedAt,
    syncNow,
    signOut,
    videos,
    activeVideo,
    stats,
    workspace,
    preferences,
    patchWorkspace,
    patchPreferences,
    setActiveVideo,
    replaceVideos,
    updateVideo,
    setAllCompleted,
    saveTranscript,
    saveNote,
    deleteNote,
    loadDemo,
    resetWorkspace,
    transcriptFor,
    notesFor,
  } = store;

  const transcript = transcriptFor(activeVideo?.id ?? null);
  const notes = notesFor(activeVideo?.id ?? null);

  const cloudLoading = signedIn && syncState === "loading";
  const migrationCounts = {
    videoCount: videos.length,
    transcriptCount: data.transcripts.length,
    noteCount: data.notes.length,
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <WorkspaceRail />
      <div className="lg:pl-20">
        <AppHeader
          onLoadDemo={loadDemo}
          onOpenKey={() => setKeyDialogOpen(true)}
          hasKey={Boolean(preferences.geminiKey)}
          theme={theme}
          onToggleTheme={toggleTheme}
          mode={mode}
          syncState={syncState}
          signedIn={signedIn}
          email={email}
          onOpenAuth={() => setAuthDialogOpen(true)}
          onSignOut={() => void signOut()}
        />

        <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 md:px-6 lg:px-8">
          <div id="source" className="scroll-mt-24">
            <SourcePanel
              step={1}
              onPatchWorkspace={patchWorkspace}
              onReplaceVideos={replaceVideos}
              onReset={resetWorkspace}
            />
          </div>

        {!authReady || cloudLoading ? (
          <div className="rounded-lg border border-border/80 bg-card/70 p-10 text-center text-sm text-muted-foreground backdrop-blur-md">
            Loading your workspace…
          </div>
        ) : activeVideo ? (
          <VideoPanel
            workspace={workspace}
            videos={videos}
            activeVideo={activeVideo}
            onSelect={setActiveVideo}
            onToggleComplete={(id, completed) => updateVideo(id, { completed })}
          />
        ) : (
          <div className="rounded-lg border border-dashed border-border bg-card/40 p-10 text-center backdrop-blur-md">
            <p className="text-sm text-muted-foreground">
              Nothing here yet — paste a YouTube link above or load the demo course to explore.
            </p>
          </div>
        )}

          <div id="study-plan" className="scroll-mt-24">
            <StepCard
              step={2}
              title="Study Plan & Time Estimates"
              description="See how long the course takes at each playback speed and when you'll finish."
            >
              <StudyPlanPanel
                workspace={workspace}
                stats={stats}
                onPatch={patchWorkspace}
                onMarkAll={setAllCompleted}
              />
            </StepCard>
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-2">
            <div id="transcript" className="scroll-mt-24">
              <TranscriptPanel
                step={3}
                video={activeVideo}
                transcript={transcript}
                onSave={saveTranscript}
              />
            </div>

            <div id="notes" className="scroll-mt-24">
              <NotesStudio
                step={4}
                video={activeVideo}
                transcript={transcript?.content ?? ""}
                notes={notes}
                geminiKey={preferences.geminiKey}
                useJobs={signedIn}
                cloudMode={mode === "cloud"}
                onOpenKey={() => setKeyDialogOpen(true)}
                onSave={saveNote}
                onDelete={deleteNote}
              />
            </div>
          </div>

        <BackupPanel data={data} onImport={setData} />

          <p className="pb-6 text-center text-xs text-muted-foreground">
          {signedIn
            ? "Your workspace syncs to your account automatically. Export a backup any time."
            : "Demo mode: all data lives in this browser's local storage. Sign in to sync it to your account."}
        </p>
        </main>
      </div>

      <GeminiKeyDialog
        open={keyDialogOpen}
        onOpenChange={setKeyDialogOpen}
        geminiKey={preferences.geminiKey}
        onSave={(geminiKey) => patchPreferences({ geminiKey })}
      />
      <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} />
      <MigrateDialog
        open={migrationOffer}
        busy={syncState === "saving"}
        {...migrationCounts}
        onMigrate={() => void migrateLocalToCloud()}
        onDiscard={discardLocalMigration}
      />
    </div>
  );
}
