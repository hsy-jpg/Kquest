import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Send, Users } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useGroupInfo, useGroupMessages, useMyGroups, useSendGroupMessage } from "@/features/social/useGroups";
import ContentActionsMenu from "@/components/ContentActionsMenu";
import { useBlockedUserIds, withoutBlocked } from "@/features/moderation/moderation";


const GroupChat = () => {
  const { groupId } = useParams();
  if (!groupId) return <MyGroupsList />;
  return <GroupChatRoom groupId={groupId} />;
};

const MyGroupsList = () => {
  const navigate = useNavigate();
  const { data: groups, isLoading } = useMyGroups();

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
        <button onClick={() => navigate("/community")} className="p-1">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-bold">Group Chat</h1>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
        {isLoading && <p className="text-center text-xs text-muted-foreground py-6">Loading your groups...</p>}
        {groups?.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3">
            <p className="text-4xl">💬</p>
            <p className="text-sm font-bold">Join a group to start chatting</p>
            <button className="text-sm font-bold text-primary" onClick={() => navigate("/community/groups")}>
              Browse Groups
            </button>
          </div>
        )}
        {(groups ?? []).map((g) => {
          const displayMembers = g.memberCount;
          return (
            <button
              key={g.id}
              onClick={() => navigate(`/community/chat/${g.id}`)}
              className="w-full flex items-center gap-3 rounded-2xl bg-card border border-border p-3 shadow-sm text-left"
            >
              <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center text-2xl shrink-0">
                {g.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{g.name}</p>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Users size={11} /> {displayMembers} member{displayMembers === 1 ? "" : "s"}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const GroupChatRoom = ({ groupId }: { groupId: string }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: group } = useGroupInfo(groupId);
  const { data: rawMessages } = useGroupMessages(groupId);
  const blocked = useBlockedUserIds();
  const messages = rawMessages ? withoutBlocked(rawMessages, blocked) : undefined;
  const sendMessage = useSendGroupMessage();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage.mutate({ groupId, content: input });
    setInput("");
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
        <button onClick={() => navigate("/community/chat")} className="p-1">
          <ArrowLeft size={20} />
        </button>
        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-lg">
          {group?.emoji ?? "💬"}
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold">{group?.name ?? "Group Chat"}</p>
          <p className="text-[11px] text-muted-foreground">
            {(group?.memberCount ?? 0)} members
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages && messages.length === 0 && (
          <p className="py-10 text-center text-xs text-muted-foreground">No messages yet. Say hi to the group! 👋</p>
        )}
        {(messages ?? []).map((m) => {
          const self = m.userId === user?.id;
          return (
            <div key={m.id} className={`flex gap-2 ${self ? "flex-row-reverse" : ""}`}>
              {!self && (
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-base shrink-0 mt-1">
                  {m.author.countryFlag}
                </div>
              )}
              <div className={`max-w-[75%] ${self ? "items-end" : ""}`}>
                {!self && <p className="text-[11px] font-semibold text-muted-foreground mb-0.5">{m.author.displayName}</p>}
                <div
                  className={`rounded-2xl px-3 py-2 text-sm ${
                    self ? "bg-primary text-primary-foreground rounded-br-md" : "bg-muted rounded-bl-md"
                  }`}
                >
                  {m.content}
                </div>
                <p className={`text-[10px] text-muted-foreground mt-0.5 ${self ? "text-right" : ""}`}>
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
              {!self && <ContentActionsMenu targetType="GROUP_MESSAGE" targetId={m.id} targetUserId={m.userId} className="self-center" />}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="px-4 py-3 border-t border-border bg-card flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Type a message..."
          className="flex-1 rounded-full bg-muted px-4 py-2 text-sm outline-none"
        />
        <button
          onClick={handleSend}
          disabled={sendMessage.isPending || !input.trim()}
          className="bg-primary text-primary-foreground rounded-full w-10 h-10 flex items-center justify-center shrink-0 disabled:opacity-50"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
};

export default GroupChat;
