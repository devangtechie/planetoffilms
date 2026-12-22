import React, { useState } from "react";
import {
  Article,
  Author,
  Category,
  CmsUser,
  FestivalAwardEntry,
  HomepageSectionConfig,
  MenuItem,
  PostTemplate,
  PostType,
  SectionKey,
  UserRole,
} from "../../types";
import {
  CheckCircle2,
  Copy,
  Edit,
  FileText,
  Layers,
  Layout,
  Plus,
  Save,
  Trash,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";

/* ─── 1. WORDPRESS DASHBOARD OVERVIEW ────────────────── */
export function WpDashboardHome({
  counts,
  pendingPosts,
  calendarCount,
  pollsCount,
  userRole,
  isStudio,
  infraStatus,
  onNewPost,
  onEditPost,
  onApprovePost,
  onQuickDraft,
  onNavigateTab,
}: {
  counts: Record<string, number>;
  pendingPosts: Article[];
  calendarCount: number;
  pollsCount: number;
  userRole: string;
  isStudio?: boolean;
  infraStatus?: {
    postgres: { configured: boolean; connected: boolean; postCount?: number };
    elasticsearch: { configured: boolean; connected: boolean; index: string; docs?: number };
    mediaStorage: string;
  } | null;
  onNewPost: () => void;
  onEditPost: (art: Article) => void;
  onApprovePost?: (id: string) => Promise<void>;
  onQuickDraft: (title: string, body: string) => Promise<void>;
  onNavigateTab: (tab: string) => void;
}) {
  const [qdTitle, setQdTitle] = useState("");
  const [qdBody, setQdBody] = useState("");
  const [savingQd, setSavingQd] = useState(false);

  const isEditorOrAdmin = userRole === "admin" || userRole === "editor";
  const roleSummary: Record<string, { title: string; desc: string; badge: string }> = {
    admin: {
      title: "Admin Control Desk",
      desc: "Manage editorial team accounts, homepage layout & content, navigation menus, ad placements, analytics, and publishing.",
      badge: "bg-purple-100 text-purple-800 border-purple-300",
    },
    editor: {
      title: "Editorial Desk Workspace",
      desc: "Create, review, schedule & publish stories, moderate comments, and manage categories, calendar, festivals, web stories & polls.",
      badge: "bg-blue-100 text-blue-800 border-blue-300",
    },
    author: {
      title: "Author Workspace",
      desc: "Write, edit, preview, schedule, and publish your articles, web stories, and media.",
      badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
    },
    contributor: {
      title: "Contributor Draft Workspace",
      desc: "Write and edit your story drafts, then click Submit for Review for editorial approval.",
      badge: "bg-amber-100 text-amber-800 border-amber-300",
    },
  };
  const activeRoleCard = roleSummary[userRole] || roleSummary.contributor;

  const submitQuickDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qdTitle.trim()) return;
    setSavingQd(true);
    try {
      await onQuickDraft(qdTitle.trim(), qdBody.trim());
      setQdTitle("");
      setQdBody("");
    } finally {
      setSavingQd(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
            Dashboard
            {isStudio && (
              <span className="px-2 py-0.5 bg-purple-100 text-purple-800 border border-purple-300 text-[10px] font-bold uppercase rounded-sm">
                Studio Developer Console
              </span>
            )}
          </h2>
          <p className="text-xs text-[#646970]">
            Planet of Films Editorial Console · Signed in as <strong className="uppercase">{userRole}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onNewPost}
          className="px-4 py-2 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {userRole === "contributor" ? "Write New Draft" : "Write New Post"}
        </button>
      </div>

      {/* Role-Specific Responsibilities Banner */}
      <div className={`border p-3.5 rounded-sm text-xs ${activeRoleCard.badge}`}>
        <div className="font-bold mb-0.5">{activeRoleCard.title}</div>
        <div>{activeRoleCard.desc}</div>
      </div>

      {/* WordPress "At a Glance" Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Box 1: At a Glance */}
        <div className="bg-white border border-[#C3C4C7] rounded-sm">
          <div className="px-4 py-2.5 border-b border-[#DCDCDE] font-semibold text-sm text-[#1D2327]">
            At a Glance {isEditorOrAdmin ? "(Site-Wide)" : "(My Stories)"}
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <button onClick={() => onNavigateTab("posts")} className="p-3 bg-[#F6F7F7] border border-[#DCDCDE] text-left hover:border-[#2271B1] cursor-pointer">
              <div className="text-xl font-bold text-[#2271B1]">{counts.published ?? 0}</div>
              <div className="text-[#50575E]">{isEditorOrAdmin ? "Published Posts" : "My Published"}</div>
            </button>
            <button onClick={() => onNavigateTab("posts")} className="p-3 bg-[#F6F7F7] border border-[#DCDCDE] text-left hover:border-[#2271B1] cursor-pointer">
              <div className="text-xl font-bold text-amber-600">{counts.pending_review ?? 0}</div>
              <div className="text-[#50575E]">Pending Review</div>
            </button>
            <button onClick={() => onNavigateTab("posts")} className="p-3 bg-[#F6F7F7] border border-[#DCDCDE] text-left hover:border-[#2271B1] cursor-pointer">
              <div className="text-xl font-bold text-[#1D2327]">{counts.draft ?? 0}</div>
              <div className="text-[#50575E]">Drafts</div>
            </button>
            {isEditorOrAdmin && (
              <>
                <button onClick={() => onNavigateTab("calendar")} className="p-3 bg-[#F6F7F7] border border-[#DCDCDE] text-left hover:border-[#2271B1] cursor-pointer">
                  <div className="text-xl font-bold text-[#1D2327]">{calendarCount}</div>
                  <div className="text-[#50575E]">Movie Releases</div>
                </button>
                <button onClick={() => onNavigateTab("polls")} className="p-3 bg-[#F6F7F7] border border-[#DCDCDE] text-left hover:border-[#2271B1] cursor-pointer">
                  <div className="text-xl font-bold text-[#1D2327]">{pollsCount}</div>
                  <div className="text-[#50575E]">Audience Polls</div>
                </button>
              </>
            )}
            <div className="p-3 bg-[#F6F7F7] border border-[#DCDCDE]">
              <div className="text-xl font-bold text-emerald-700">{counts.scheduled ?? 0}</div>
              <div className="text-[#50575E]">Scheduled</div>
            </div>
          </div>
          {isStudio && infraStatus && (
            <div className="px-4 pb-3 pt-1">
              <div className="p-2.5 bg-[#F6F7F7] border border-[#DCDCDE] rounded-sm flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#50575E]">
                <div>
                  DB: <strong className={infraStatus.postgres.connected ? "text-emerald-700" : "text-amber-700"}>
                    {infraStatus.postgres.connected ? "PostgreSQL Connected" : "JSON Fallback"}
                  </strong>
                  {" · "}
                  Search: <strong className={infraStatus.elasticsearch.connected ? "text-emerald-700" : "text-amber-700"}>
                    {infraStatus.elasticsearch.connected ? `ES (${infraStatus.elasticsearch.docs ?? 0} docs)` : "ES Offline"}
                  </strong>
                  {" · "}
                  Media: <strong>{infraStatus.mediaStorage}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab("audit")}
                  className="text-[#2271B1] hover:underline font-medium cursor-pointer"
                >
                  Open System Console &rarr;
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Box 2: WordPress "Quick Draft" */}
        <div className="bg-white border border-[#C3C4C7] rounded-sm">
          <div className="px-4 py-2.5 border-b border-[#DCDCDE] font-semibold text-sm text-[#1D2327]">
            Quick Draft
          </div>
          <form onSubmit={submitQuickDraft} className="p-4 space-y-3">
            <div>
              <label className="block text-xs text-[#50575E] mb-1">Title</label>
              <input
                type="text"
                value={qdTitle}
                onChange={(e) => setQdTitle(e.target.value)}
                required
                placeholder="Enter story idea or headline..."
                className="w-full border border-[#8C8F94] px-2.5 py-1.5 text-sm text-[#1D2327] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#50575E] mb-1">What&apos;s on your mind?</label>
              <textarea
                rows={3}
                value={qdBody}
                onChange={(e) => setQdBody(e.target.value)}
                placeholder="Jot down quick notes for a News or Feature draft..."
                className="w-full border border-[#8C8F94] px-2.5 py-1.5 text-sm text-[#1D2327] rounded-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingQd}
              className="px-3.5 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
            >
              {savingQd ? "Saving..." : "Save Draft"}
            </button>
          </form>
        </div>
      </div>

      {/* Pending Review Queue */}
      {pendingPosts.length > 0 && (
        <div className="bg-white border border-[#C3C4C7] rounded-sm">
          <div className="px-4 py-2.5 border-b border-[#DCDCDE] font-semibold text-sm text-[#1D2327]">
            Pending Editorial Review ({pendingPosts.length})
          </div>
          <div className="divide-y divide-[#F0F0F1]">
            {pendingPosts.slice(0, 8).map((p) => (
              <div key={p.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-[#1D2327] text-sm">{p.title}</div>
                  <div className="text-[#646970]">
                    {p.category} · Submitted by {p.createdBy || "Contributor"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEditPost(p)}
                    className="px-3 py-1 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-[#1D2327] rounded-sm cursor-pointer"
                  >
                    Open in Editor
                  </button>
                  {isEditorOrAdmin && onApprovePost && (
                    <button
                      type="button"
                      onClick={() => onApprovePost(p.id)}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-sm cursor-pointer"
                    >
                      Approve &amp; Publish
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── 2. POST TEMPLATES MANAGER (Brief Section 4) ────── */
export function WpTemplatesManager({
  templates,
  onSave,
  onDelete,
}: {
  templates: PostTemplate[];
  onSave: (tpl: Partial<PostTemplate>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<Partial<PostTemplate> | null>(null);

  const handleClone = async (tpl: PostTemplate) => {
    await onSave({
      ...tpl,
      id: undefined,
      name: `${tpl.name} (Copy)`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1D2327]">Post Templates (News / Article / Blog)</h2>
          <p className="text-xs text-[#646970]">
            Manage pre-saved editorial layouts, default sections, and placeholder blocks loaded into the Add Post editor.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              name: "",
              postType: "news",
              description: "",
              defaultCategory: "news",
              defaultSubcategory: "Bollywood",
              defaultSections: ["home", "news-bollywood"],
              placeholderHtml: "<p>Lead paragraph...</p>",
              defaultTags: [],
            })
          }
          className="px-3.5 py-2 bg-[#2271B1] text-white text-xs font-semibold rounded-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Template
        </button>
      </div>

      {editing ? (
        <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 max-w-3xl">
          <h3 className="text-sm font-semibold text-[#1D2327] border-b border-[#DCDCDE] pb-2">
            {editing.id ? `Edit Template: ${editing.name}` : "Create Post Template"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-[#1D2327] mb-1">Template Name</label>
              <input
                type="text"
                value={editing.name || ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]"
                placeholder="e.g. Box Office Report"
              />
            </div>
            <div>
              <label className="block font-medium text-[#1D2327] mb-1">Post Type</label>
              <select
                value={editing.postType || "news"}
                onChange={(e) => setEditing({ ...editing, postType: e.target.value as PostType })}
                className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white text-[#1D2327]"
              >
                <option value="news">News</option>
                <option value="article">Article (Feature / In-Depth)</option>
                <option value="blog">Blog</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#1D2327] mb-1">Default Category</label>
              <select
                value={editing.defaultCategory || "news"}
                onChange={(e) => setEditing({ ...editing, defaultCategory: e.target.value as any })}
                className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white text-[#1D2327]"
              >
                <option value="news">News</option>
                <option value="features">Features</option>
                <option value="trade">Trade</option>
                <option value="movie-analysis">Movie Analysis</option>
                <option value="festivals-awards">Festivals &amp; Awards</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#1D2327] mb-1">Default Subcategory</label>
              <input
                type="text"
                value={editing.defaultSubcategory || ""}
                onChange={(e) => setEditing({ ...editing, defaultSubcategory: e.target.value })}
                className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]"
              />
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-medium text-[#1D2327] mb-1">Description</label>
            <input
              type="text"
              value={editing.description || ""}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]"
            />
          </div>
          <div className="text-xs">
            <label className="block font-medium text-[#1D2327] mb-1">Placeholder Blocks (HTML)</label>
            <textarea
              rows={6}
              value={editing.placeholderHtml || ""}
              onChange={(e) => setEditing({ ...editing, placeholderHtml: e.target.value })}
              className="w-full border border-[#8C8F94] p-2.5 font-mono text-xs text-[#1D2327] rounded-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await onSave(editing);
                setEditing(null);
              }}
              className="px-4 py-1.5 bg-[#2271B1] text-white text-xs font-semibold rounded-sm cursor-pointer"
            >
              Save Template
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] text-xs text-[#1D2327] rounded-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="bg-white border border-[#C3C4C7] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 bg-[#F0F6FC] text-[#2271B1] border border-[#2271B1]/30 text-[10px] font-semibold uppercase rounded-sm">
                    {tpl.postType}
                  </span>
                  <span className="text-[11px] text-[#646970]">{tpl.defaultCategory}</span>
                </div>
                <h4 className="font-semibold text-sm text-[#1D2327] mb-1">{tpl.name}</h4>
                <p className="text-xs text-[#646970] mb-3">{tpl.description}</p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-[#F0F0F1] text-xs">
                <button
                  type="button"
                  onClick={() => setEditing(tpl)}
                  className="px-2.5 py-1 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-[#1D2327] rounded-sm flex items-center gap-1 cursor-pointer"
                >
                  <Edit className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleClone(tpl)}
                  className="px-2.5 py-1 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-[#1D2327] rounded-sm flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Clone
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(tpl.id)}
                  className="ml-auto text-red-600 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── 3. USERS & 4-ROLE RBAC MANAGER (Brief Section 3) ── */
export function WpUsersManager({
  users,
  authors,
  onSaveUser,
  onDeleteUser,
}: {
  users: CmsUser[];
  authors: Author[];
  onSaveUser: (data: Partial<CmsUser> & { password?: string }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteUser: (email: string) => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("editor");
  const [authorId, setAuthorId] = useState("");
  const [err, setErr] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const res = await onSaveUser({ email, name, password, role, authorId });
    if (!res.ok) {
      setErr(res.error || "Could not save user.");
      return;
    }
    setEmail("");
    setName("");
    setPassword("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-[#1D2327]">Team &amp; Permissions</h2>
        <p className="text-xs text-[#646970]">
          Roles: <strong>Admin</strong> (full control), <strong>Editor</strong> (review &amp; publish all posts),{" "}
          <strong>Author</strong> (publish own posts), <strong>Contributor</strong> (drafts &amp; review submission).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Add / Update User Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-4 bg-white border border-[#C3C4C7] p-4 space-y-3 text-xs">
          <h3 className="font-semibold text-sm text-[#1D2327] flex items-center gap-1.5 border-b border-[#F0F0F1] pb-2">
            <UserPlus className="w-4 h-4 text-[#2271B1]" /> Add / Update Team Member
          </h3>
          {err && <div className="p-2 bg-red-50 border border-red-300 text-red-700">{err}</div>}
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Email Address</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="writer@planetoffilms.com" />
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Display Name</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="Editorial Staff" />
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Password (min 6 chars)</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="Leave blank when updating role only" />
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white text-[#1D2327]">
              <option value="admin">Admin (Full Control)</option>
              <option value="editor">Editor (Manage &amp; Publish All Posts)</option>
              <option value="author">Author (Create &amp; Publish Own Posts)</option>
              <option value="contributor">Contributor (Draft &amp; Submit for Review)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Linked Byline Author (Optional)</label>
            <select value={authorId} onChange={(e) => setAuthorId(e.target.value)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white text-[#1D2327]">
              <option value="">None (Unassigned)</option>
              {authors.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="w-full py-2 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm cursor-pointer">
            Save Account
          </button>
        </form>

        {/* Users Table */}
        <div className="lg:col-span-8 bg-white border border-[#C3C4C7] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Linked Byline</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F1] text-[#1D2327]">
              {users.map((u) => (
                <tr key={u.email} className="hover:bg-[#F6F7F7]">
                  <td className="p-3 font-medium">{u.name}</td>
                  <td className="p-3 font-mono text-[11px]">{u.email}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-sm uppercase text-[10px] font-semibold ${
                      u.role === "admin" || u.role === "superadmin" ? "bg-purple-100 text-purple-800" :
                      u.role === "editor" ? "bg-blue-100 text-blue-800" :
                      u.role === "author" ? "bg-emerald-100 text-emerald-800" :
                      "bg-amber-100 text-amber-800"
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-3 text-[#646970]">
                    {u.authorId ? (authors.find((a) => a.id === u.authorId)?.name || u.authorId) : "—"}
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button type="button" onClick={() => { setEmail(u.email); setName(u.name); setRole(u.role); setAuthorId(u.authorId || ""); }}
                      className="text-[#2271B1] hover:underline cursor-pointer">Edit</button>
                    {u.email !== "admin@planetoffilms.com" && (
                      <button type="button" onClick={() => onDeleteUser(u.email)} className="text-red-600 hover:underline cursor-pointer">
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─── 4. CATEGORIES & TAGS MANAGER ──────────────────── */
export function WpTaxonomiesManager({
  mode,
  categories,
  tags,
  onSaveCategory,
  onDeleteCategory,
}: {
  mode: "categories" | "tags";
  categories: Category[];
  tags: Array<{ tag: string; count: number }>;
  onSaveCategory: (name: string, slug?: string) => Promise<void>;
  onDeleteCategory: (id: number) => Promise<void>;
}) {
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [tagSearch, setTagSearch] = useState("");

  if (mode === "tags") {
    const filtered = tags.filter((t) => !tagSearch || t.tag.toLowerCase().includes(tagSearch.toLowerCase()));
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#1D2327]">Post Tags ({tags.length})</h2>
            <p className="text-xs text-[#646970]">
              Manage story tags used for topic grouping and related article discovery.
            </p>
          </div>
          <input
            type="text"
            value={tagSearch}
            onChange={(e) => setTagSearch(e.target.value)}
            placeholder="Filter tags..."
            className="border border-[#8C8F94] bg-white px-3 py-1.5 text-xs text-[#1D2327] rounded-sm w-64"
          />
        </div>
        <div className="bg-white border border-[#C3C4C7] p-4 flex flex-wrap gap-2">
          {filtered.slice(0, 120).map((t) => (
            <span key={t.tag} className="px-2.5 py-1 bg-[#F6F7F7] border border-[#DCDCDE] text-xs text-[#1D2327] rounded-sm">
              #{t.tag} <strong className="text-[#2271B1]">({t.count})</strong>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-[#1D2327]">Categories ({categories.length})</h2>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!catName.trim()) return;
            await onSaveCategory(catName.trim(), catSlug.trim() || undefined);
            setCatName("");
            setCatSlug("");
          }}
          className="lg:col-span-4 bg-white border border-[#C3C4C7] p-4 space-y-3 text-xs"
        >
          <h3 className="font-semibold text-sm text-[#1D2327]">Add New Category</h3>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Name</label>
            <input type="text" required value={catName} onChange={(e) => setCatName(e.target.value)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="e.g. Box Office" />
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Slug</label>
            <input type="text" value={catSlug} onChange={(e) => setCatSlug(e.target.value)}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="box-office" />
          </div>
          <button type="submit" className="px-4 py-1.5 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer">
            Add Category
          </button>
        </form>
        <div className="lg:col-span-8 bg-white border border-[#C3C4C7] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Slug</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F1] text-[#1D2327]">
              {categories.map((c) => (
                <tr key={c.id} className="hover:bg-[#F6F7F7]">
                  <td className="p-3 font-medium">{c.name}</td>
                  <td className="p-3 font-mono text-[#646970]">{c.slug}</td>
                  <td className="p-3 text-right">
                    <button type="button" onClick={() => onDeleteCategory(c.id)} className="text-red-600 hover:underline cursor-pointer">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─── 5. MENUS & HOMEPAGE SECTIONS MANAGER ───────────── */
export function WpAppearanceManager({
  mode,
  menus,
  sections,
  onSaveMenus,
  onSaveSections,
}: {
  mode: "menus" | "homepage-sections";
  menus: MenuItem[];
  sections: HomepageSectionConfig[];
  onSaveMenus: (items: MenuItem[]) => Promise<void>;
  onSaveSections: (items: HomepageSectionConfig[]) => Promise<void>;
}) {
  const [localMenus, setLocalMenus] = useState<MenuItem[]>(menus);
  const [localSections, setLocalSections] = useState<HomepageSectionConfig[]>(sections);
  const [newLabel, setNewLabel] = useState("");
  const [newTarget, setNewTarget] = useState("");
  const [newLocation, setNewLocation] = useState<"header" | "footer">("header");

  if (mode === "menus") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-[#1D2327]">Navigation Menus (Header &amp; Footer)</h2>
            <p className="text-xs text-[#646970]">Customize header and footer links dynamically.</p>
          </div>
          <button
            type="button"
            onClick={() => onSaveMenus(localMenus)}
            className="px-4 py-2 bg-[#2271B1] text-white text-xs font-semibold rounded-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Menu Structure
          </button>
        </div>

        <div className="bg-white border border-[#C3C4C7] p-4 flex flex-wrap gap-2 items-end text-xs">
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Menu Label</label>
            <input type="text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)}
              className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="e.g. Web Stories" />
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Route Slug / Path</label>
            <input type="text" value={newTarget} onChange={(e) => setNewTarget(e.target.value)}
              className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-[#1D2327]" placeholder="web-stories" />
          </div>
          <div>
            <label className="block font-medium text-[#1D2327] mb-1">Location</label>
            <select value={newLocation} onChange={(e) => setNewLocation(e.target.value as any)}
              className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white text-[#1D2327]">
              <option value="header">Header Navbar</option>
              <option value="footer">Footer Links</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!newLabel.trim() || !newTarget.trim()) return;
              setLocalMenus([
                ...localMenus,
                {
                  id: `menu_${Date.now()}`,
                  label: newLabel.trim(),
                  target: newTarget.trim(),
                  location: newLocation,
                  order: localMenus.length + 1,
                  visible: true,
                },
              ]);
              setNewLabel("");
              setNewTarget("");
            }}
            className="px-3.5 py-1.5 border border-[#2271B1] text-[#2271B1] bg-[#F6F7F7] rounded-sm font-medium cursor-pointer"
          >
            + Add to Menu
          </button>
        </div>

        <div className="bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs text-[#1D2327]">
          {localMenus.map((m, idx) => (
            <div key={m.id} className="p-3 flex flex-wrap items-center gap-3">
              <span className="px-2 py-0.5 bg-[#F0F0F1] uppercase text-[10px] font-semibold rounded-sm">{m.location}</span>
              <input
                type="text"
                value={m.label}
                onChange={(e) => {
                  const next = [...localMenus];
                  next[idx] = { ...m, label: e.target.value };
                  setLocalMenus(next);
                }}
                className="border border-[#DCDCDE] px-2 py-1 rounded-sm font-medium"
              />
              <span className="font-mono text-[#646970]">/{m.target}</span>
              <label className="ml-auto flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={m.visible}
                  onChange={(e) => {
                    const next = [...localMenus];
                    next[idx] = { ...m, visible: e.target.checked };
                    setLocalMenus(next);
                  }}
                />
                Visible
              </label>
              <button
                type="button"
                onClick={() => setLocalMenus(localMenus.filter((x) => x.id !== m.id))}
                className="text-red-600 hover:underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1D2327]">Homepage Sections Manager</h2>
          <p className="text-xs text-[#646970]">Control section headings, display order, visibility, and item limits.</p>
        </div>
        <button
          type="button"
          onClick={() => onSaveSections(localSections)}
          className="px-4 py-2 bg-[#2271B1] text-white text-xs font-semibold rounded-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> Save Homepage Layout
        </button>
      </div>

      <div className="bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs text-[#1D2327]">
        {localSections.map((sec, idx) => (
          <div key={sec.id} className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-3 font-mono font-semibold text-[#2271B1]">{sec.key}</div>
            <div className="md:col-span-4">
              <input
                type="text"
                value={sec.title}
                onChange={(e) => {
                  const next = [...localSections];
                  next[idx] = { ...sec, title: e.target.value };
                  setLocalSections(next);
                }}
                className="w-full border border-[#8C8F94] px-2 py-1 rounded-sm"
              />
            </div>
            <div className="md:col-span-2 flex items-center gap-1">
              <span>Max:</span>
              <input
                type="number"
                min={1}
                max={20}
                value={sec.maxItems}
                onChange={(e) => {
                  const next = [...localSections];
                  next[idx] = { ...sec, maxItems: Number(e.target.value) || 6 };
                  setLocalSections(next);
                }}
                className="w-16 border border-[#8C8F94] px-2 py-1 rounded-sm"
              />
            </div>
            <div className="md:col-span-3 flex items-center justify-end gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sec.enabled}
                  onChange={(e) => {
                    const next = [...localSections];
                    next[idx] = { ...sec, enabled: e.target.checked };
                    setLocalSections(next);
                  }}
                />
                Enabled
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── 6. FESTIVALS & AWARDS MANAGER ──────────────────── */
export function WpFestivalsManager({
  entries,
  onSave,
  onDelete,
}: {
  entries: FestivalAwardEntry[];
  onSave: (entry: Partial<FestivalAwardEntry>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [dates, setDates] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState<"Festival" | "Awards">("Festival");
  const [topAward, setTopAward] = useState("");
  const [status, setStatus] = useState<"Upcoming" | "Active" | "Concluded">("Upcoming");
  const [year, setYear] = useState(2026);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDates("");
    setLocation("");
    setCategory("Festival");
    setTopAward("");
    setStatus("Upcoming");
    setYear(2026);
  };

  const startEdit = (f: FestivalAwardEntry) => {
    setStatusMessage("");
    setErrorMessage("");
    setEditingId(f.id);
    setName(f.name || "");
    setDates(f.dates || "");
    setLocation(f.location || "");
    setCategory(f.category === "Awards" ? "Awards" : "Festival");
    setTopAward(f.topAward || "");
    setStatus(f.status === "Active" || f.status === "Concluded" ? f.status : "Upcoming");
    setYear(Number(f.year) || 2026);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-[#1D2327]">Festivals &amp; Awards Management ({entries.length})</h2>
          <p className="text-xs text-[#646970]">Manage Oscars, BAFTA, Cannes, Venice, TIFF, BIFF, and Golden Globes entries.</p>
        </div>
        {editingId && (
          <span className="px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-800 text-xs font-medium rounded-sm">
            Editing: {name || editingId}
          </span>
        )}
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">
          {errorMessage}
        </div>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setErrorMessage("");
          setStatusMessage("");
          if (!name.trim()) {
            setErrorMessage("Please enter a festival or awards ceremony name.");
            return;
          }
          setIsSaving(true);
          try {
            await onSave({
              id: editingId || undefined,
              name: name.trim(),
              dates: dates.trim() || `TBA ${year}`,
              location: location.trim() || "International",
              category,
              topAward: topAward.trim() || "Grand Prize",
              status,
              year,
            });
            setStatusMessage(`${editingId ? "Updated" : "Added"} festival/award "${name.trim()}".`);
            resetForm();
          } catch (err: any) {
            setErrorMessage(err?.message || "Failed to save festival/award entry.");
          } finally {
            setIsSaving(false);
          }
        }}
        className="bg-white border border-[#C3C4C7] p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#1D2327]"
      >
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
          placeholder="Festival / Awards Name" className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm" />
        <input type="text" required value={dates} onChange={(e) => setDates(e.target.value)}
          placeholder="Dates (e.g. May 12 - May 23, 2026)" className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm" />
        <input type="text" required value={location} onChange={(e) => setLocation(e.target.value)}
          placeholder="Location (e.g. Cannes, France)" className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm" />
        <select value={category} onChange={(e) => setCategory(e.target.value as any)}
          className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white">
          <option value="Festival">Festival</option>
          <option value="Awards">Awards</option>
        </select>
        <input type="text" value={topAward} onChange={(e) => setTopAward(e.target.value)}
          placeholder="Top Award (e.g. Palme d'Or)" className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm" />
        <div className="flex flex-wrap gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value as any)}
            className="border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white flex-1">
            <option value="Upcoming">Upcoming</option>
            <option value="Active">Active</option>
            <option value="Concluded">Concluded</option>
          </select>
          <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value) || 2026)}
            className="border border-[#8C8F94] px-2 py-1.5 rounded-sm w-20" />
          <button type="submit" disabled={isSaving} className="px-4 py-1.5 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer disabled:opacity-50">
            {isSaving ? "Saving..." : editingId ? "Update" : "Add"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="px-3 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] text-[#1D2327] rounded-sm cursor-pointer">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs text-[#1D2327]">
        {entries.map((f) => (
          <div key={f.id} className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${editingId === f.id ? "bg-[#F0F6FC]" : ""}`}>
            <div>
              <div className="font-semibold text-sm flex items-center gap-2">
                <Trophy className="w-3.5 h-3.5 text-[#C5A059]" /> {f.name} ({f.year})
                <span className="px-2 py-0.5 bg-[#F0F0F1] text-[10px] rounded-sm">{f.category}</span>
              </div>
              <div className="text-[#646970]">
                {f.dates} · {f.location} · Top Prize: {f.topAward}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-sm text-[11px]">{f.status}</span>
              <button
                type="button"
                onClick={() => startEdit(f)}
                className="px-2.5 py-1 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-[#1D2327] rounded-sm inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit className="w-3 h-3" /> Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  setErrorMessage("");
                  setStatusMessage("");
                  try {
                    await onDelete(f.id);
                    setStatusMessage(`Deleted "${f.name}".`);
                  } catch (err: any) {
                    setErrorMessage(err?.message || "Failed to delete festival/award entry.");
                  }
                }}
                className="text-red-600 hover:underline cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
