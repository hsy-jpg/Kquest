import { useState } from "react";
import { ArrowLeft, Search, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useDiscoverableProfiles, useToggleFriend } from "@/features/social/useFriends";


const InviteFriends = () => {
  const navigate = useNavigate();
  const { data: profiles, isLoading } = useDiscoverableProfiles();
  const toggleFriend = useToggleFriend();
  const [query, setQuery] = useState("");
  const visibleProfiles = (profiles ?? []).filter((u) => u.displayName.toLowerCase().includes(query.trim().toLowerCase()));

  const shareInvite = async () => {
    const url = window.location.origin;
    const text = "Join me on K-Quest and explore Korea through real-world quests!";
    try {
      if (navigator.share) await navigator.share({ title: "K-Quest", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast.success("Invite link copied");
      }
    } catch {
      /* share sheet dismissed */
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
        <button onClick={() => navigate("/community")} className="p-1">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-bold">Invite Friends</h1>
      </div>

      <div className="px-4 pt-3">
        <Button className="w-full rounded-xl font-bold gap-2" onClick={shareInvite}>
          <Share2 size={16} /> Share invite link
        </Button>
      </div>

      {/* Search */}
      <div className="px-4 py-3">
        <div className="flex items-center gap-2 bg-muted rounded-full px-4 py-2">
          <Search size={16} className="text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name..."
            aria-label="Search travelers by name"
            className="bg-transparent text-sm outline-none flex-1"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 space-y-1">

        {isLoading && <p className="text-center text-xs text-muted-foreground py-6">Loading travelers...</p>}
        {!isLoading && visibleProfiles.length === 0 && (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {query ? "No travelers match that name." : "No other travelers yet. Share your invite link!"}
          </p>
        )}
        {visibleProfiles.map((u) => (
          <div key={u.userId} className="flex items-center gap-3 py-3 border-b border-border last:border-0">
            <button
              onClick={() => navigate(`/traveler/${u.userId}`)}
              className="flex items-center gap-3 flex-1 min-w-0 text-left"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-xl shrink-0">
                {u.countryFlag}
              </div>
              <p className="text-sm font-bold truncate">{u.displayName}</p>
            </button>
            <Button
              size="sm"
              variant={u.isFriend ? "secondary" : "default"}
              className="rounded-xl text-xs font-bold h-8 px-4 shrink-0"
              disabled={toggleFriend.isPending}
              onClick={() => toggleFriend.mutate(u.userId)}
            >
              {u.isFriend ? "Invited ✓" : "Invite"}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default InviteFriends;
