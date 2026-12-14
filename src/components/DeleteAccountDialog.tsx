import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteMyAccount } from "@/features/profile/deleteAccount";

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

const DeleteAccountDialog = ({ open, onOpenChange }: Props) => {
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteMyAccount();
      // Full reload so every cached query and the onboarding state start fresh.
      window.location.replace("/?account-deleted=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!deleting) { onOpenChange(next); setTyped(""); setError(null); } }}>
      <AlertDialogContent className="max-w-sm rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-sm">
              <p>This permanently deletes your profile, XP and badges, completed quests, quest photos, journal posts, comments, friends and group messages.</p>
              <p className="font-bold text-destructive">This can't be undone.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <label htmlFor="delete-confirm" className="text-xs font-bold">Type DELETE to confirm</label>
          <Input
            id="delete-confirm"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            disabled={deleting}
          />
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        </div>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={deleting} className="rounded-xl">Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            className="rounded-xl font-bold"
            disabled={typed.trim().toUpperCase() !== "DELETE" || deleting}
            onClick={confirm}
          >
            {deleting ? <><Loader2 size={16} className="animate-spin" /> Deleting…</> : "Delete account"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default DeleteAccountDialog;
