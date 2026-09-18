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
import { StepCard } from "@/components/study/StepCard";
import { useStudyBuddy } from "@/hooks/use-study-buddy";
import { useTheme } from "@/hooks/use-theme";

const title = "YT Study-Buddy — Turn YouTube lectures into study notes";
const description =
  "Plan a YouTube course, track watch time at any playback speed, pull lecture transcripts, and generate AI study notes — all stored in your browser.";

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

  const {
    data,
    setData,
    hydrated,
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
      <AppHeader
        onLoadDemo={loadDemo}
        onOpenKey={() => setKeyDialogOpen(true)}
        hasKey={Boolean(preferences.geminiKey)}
        mockMode={preferences.preferMock}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <SourcePanel
          step={1}
          onPatchWorkspace={patchWorkspace}
          onReplaceVideos={replaceVideos}
          onReset={resetWorkspace}
        />

        {!hydrated ? (
          <div className="rounded-xl border border-border bg-card/70 p-10 text-center text-sm text-muted-foreground">
            Loading your saved workspace…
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
          <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              Nothing here yet — paste a YouTube link above or load the demo course to explore.
            </p>
          </div>
        )}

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

        <TranscriptPanel
          step={3}
          video={activeVideo}
          transcript={transcript}
          onSave={saveTranscript}
        />

        <NotesStudio
          step={4}
          video={activeVideo}
          transcript={transcript?.content ?? ""}
          notes={notes}
          geminiKey={preferences.geminiKey}
          preferMock={preferences.preferMock}
          onOpenKey={() => setKeyDialogOpen(true)}
          onSave={saveNote}
          onDelete={deleteNote}
        />

        <BackupPanel data={data} onImport={setData} />

        <p className="pb-6 text-center text-xs text-muted-foreground">
          All data lives in this browser's local storage. Export a backup before clearing site data.
        </p>
      </main>

      <GeminiKeyDialog
        open={keyDialogOpen}
        onOpenChange={setKeyDialogOpen}
        geminiKey={preferences.geminiKey}
        preferMock={preferences.preferMock}
        onSave={(geminiKey, preferMock) => patchPreferences({ geminiKey, preferMock })}
      />
    </div>
  );
}
