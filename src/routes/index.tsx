import { lazy, Suspense, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/study/AppHeader";
import { SourcePanel } from "@/components/study/SourcePanel";
import { VideoPanel } from "@/components/study/VideoPanel";
import { StudyPlanPanel } from "@/components/study/StudyPlanPanel";
import { TranscriptPanel } from "@/components/study/TranscriptPanel";
import { NotesStudio } from "@/components/study/NotesStudio";
import { BackupPanel } from "@/components/study/BackupPanel";
import { WorkspaceSkeleton } from "@/components/study/WorkspaceSkeleton";
import { StepCard } from "@/components/study/StepCard";
import { WorkspaceRail } from "@/components/study/WorkspaceRail";
import { useStudyBuddy } from "@/hooks/use-study-buddy";
import { useTheme } from "@/hooks/use-theme";

const GeminiKeyDialog = lazy(() =>
  import("@/components/study/GeminiKeyDialog").then((m) => ({ default: m.GeminiKeyDialog })),
);
const AuthDialog = lazy(() =>
  import("@/components/study/AuthDialog").then((m) => ({ default: m.AuthDialog })),
);
const StorageDialog = lazy(() =>
  import("@/components/study/StorageDialog").then((m) => ({ default: m.StorageDialog })),
);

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

  // Always start at the top: a "#section" left in the URL from a previous
  // session makes the browser jump straight to that section on load.
  useEffect(() => {
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
  }, []);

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
          target={target}
          syncState={syncState}
          onOpenStorage={() => setStorageDialogOpen(true)}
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

        {!hydrated ? (
          <WorkspaceSkeleton />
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
                cloudMode={target === "builtin"}
                onOpenKey={() => setKeyDialogOpen(true)}
                onSave={saveNote}
                onDelete={deleteNote}
              />
            </div>
          </div>

        <BackupPanel data={data} onImport={setData} />

          <p className="pb-6 text-center text-xs text-muted-foreground">
          {target === "none"
            ? "Everything is saved in this browser and works offline. Open the storage button to add a backup."
            : "Saved in this browser and backed up in the background. Open the storage button to sync or change destination."}
        </p>
        </main>
      </div>

      <Suspense fallback={null}>
        {keyDialogOpen && (
          <GeminiKeyDialog
            open={keyDialogOpen}
            onOpenChange={setKeyDialogOpen}
            geminiKey={preferences.geminiKey}
            onSave={(geminiKey) => patchPreferences({ geminiKey })}
          />
        )}
        {authDialogOpen && <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} />}
        {storageDialogOpen && (
          <StorageDialog
            open={storageDialogOpen}
            onOpenChange={setStorageDialogOpen}
            remote={remote}
            onChangeRemote={setRemote}
            target={target}
            syncState={syncState}
            syncError={syncError}
            lastSyncedAt={lastSyncedAt}
            online={online}
            signedIn={signedIn}
            email={email}
            onOpenAuth={() => setAuthDialogOpen(true)}
            onSignOut={() => void signOut()}
            onSyncNow={() => void syncNow()}
            data={data}
            onImport={setData}
          />
        )}
      </Suspense>
    </div>
  );
}
