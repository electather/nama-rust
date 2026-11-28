import { BackUpNow } from "@/features/admin-backups/components/back-up-now";
import { useBackUpJob } from "@/features/admin-backups/data/use-back-up-job";

/** Back up now, beside Settings' close on Backups, while Upkeep has its Back up Job. */
export function BackupsAction() {
  const job = useBackUpJob();
  return job ? <BackUpNow job={job} /> : null;
}
