import { DatabaseBackup } from "lucide-react";

import { useRunJob } from "@/features/admin-jobs/data/use-run-job";
import { isRunning } from "@/features/admin-jobs/lib/outcomes";
import type { Job } from "@/gen/nama/v1/job_pb";
import { IconAction } from "@/shared/components/icon-action";

/**
 * Runs the Back up Job now, off while it's writing one. Why the Server wouldn't start it is said
 * on the Backups' status card (`RunRefusal`).
 */
export function BackUpNow({ job }: { job: Job }) {
  const run = useRunJob(job);
  const running = isRunning(job.lastRun);
  const label = running ? "Backing up…" : "Back up now";
  return (
    <IconAction
      label={label}
      Icon={DatabaseBackup}
      aria-label={label}
      disabled={run.isPending || running}
      onClick={() => {
        run.mutate({ pluginId: job.pluginId, jobId: job.id });
      }}
    />
  );
}
