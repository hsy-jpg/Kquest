import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { REPORT_REASONS, reportContent, useBlockUser, type ReportReason, type ReportTargetType } from "@/features/moderation/moderation";

type Props = {
  targetType: ReportTargetType;
  targetId: string;
  /** Author of the content. Leave out for your own content to hide the menu. */
  targetUserId: string;
  /** Called after the author was blocked, e.g. to leave their profile. */
  onBlocked?: () => void;
  className?: string;
};

/** "⋯" menu on posts, comments, messages and profiles: Report and Block. */
const ContentActionsMenu = ({ targetType, targetId, targetUserId, onBlocked, className }: Props) => {
  const { user } = useAuth();
  const blockUser = useBlockUser();
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  if (user?.id === targetUserId) return null;

  const sendReport = async () => {
    setSending(true);
    try {
      await reportContent({ targetType, targetId, targetUserId, reason, details });
      setReportOpen(false);
      setDetails("");
      toast.success("Thanks for reporting. Our team reviews reports within 24 hours.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the report.");
    } finally {
      setSending(false);
    }
  };

  const confirmBlock = () => {
    blockUser.mutate(
      { userId: targetUserId, block: true },
      {
        onSuccess: () => {
          setBlockOpen(false);
          toast.success("Blocked. You won't see their posts, comments or messages.");
          onBlocked?.();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={`rounded-full p-1.5 text-muted-foreground hover:bg-muted ${className ?? ""}`}
          aria-label="More actions"
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal size={16} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
          <DropdownMenuItem onSelect={() => setReportOpen(true)}>Report</DropdownMenuItem>
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setBlockOpen(true)}>
            Block this traveler
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-w-sm rounded-2xl" onClick={(event) => event.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Report</DialogTitle>
            <DialogDescription>Tell us what's wrong. Reports are anonymous to the author.</DialogDescription>
          </DialogHeader>
          <RadioGroup value={reason} onValueChange={(value) => setReason(value as ReportReason)} className="gap-2">
            {REPORT_REASONS.map((option) => (
              <div key={option.value} className="flex items-center gap-2">
                <RadioGroupItem value={option.value} id={`reason-${option.value}`} />
                <Label htmlFor={`reason-${option.value}`} className="text-sm font-normal">{option.label}</Label>
              </div>
            ))}
          </RadioGroup>
          <Textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={500}
            placeholder="Anything else we should know? (optional)"
            className="min-h-20"
          />
          <DialogFooter>
            <Button className="w-full rounded-xl font-bold" onClick={sendReport} disabled={sending}>
              {sending ? "Sending..." : "Send report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
        <DialogContent className="max-w-sm rounded-2xl" onClick={(event) => event.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Block this traveler?</DialogTitle>
            <DialogDescription>
              You won't see their journal posts, comments, reviews or group messages. You can unblock them from their profile.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setBlockOpen(false)}>Cancel</Button>
            <Button variant="destructive" className="rounded-xl font-bold" onClick={confirmBlock} disabled={blockUser.isPending}>
              Block
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ContentActionsMenu;
