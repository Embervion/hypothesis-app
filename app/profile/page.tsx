"use client";
import {workspace,observeWorkspace,readStudies,recount,saveRecords,sameOutcome} from "../workspace";

import {copyPlan,type Integrity} from "../integrity";
import {BackupPanel} from "../BackupPanel";
import {NotebookEditor} from "../NotebookEditor";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

type ReviewerProfile = {
  id: string;
  name: string;
  expertiseTags: string[];
  successfulReplications: number;
  failedReplications: number;
  totalReviews: number;
  reliabilityScore: number; // 0-100, calculated as: (successful / total) * 100
};

type WeightedComment = {
  id: string;
  author: string;
  message: string;
  createdAt: string;
  reviewerProfile?: ReviewerProfile;
  weight?: number; // Calculated based on reviewer credibility
};

type Prediction = {
  id: string;
  predictorName: string;
  predictedOutcome: string;
  lockedAt: string;
  correctness?: "correct" | "incorrect" | "pending";
};

type PredictorProfile = {
  name: string;
  totalPredictions: number;
  correctPredictions: number;
  accuracyScore: number;
};

type Hypothesis = {
  integrity?:Integrity;
  resultVersion?:number;
  id: string;
  title: string;
  claim: string;
  method: string;
  createdAt: string;
  owner?:string; isPrivate?:boolean;
  parentId?: string;
  forkCount: number;
  forkReason?: "verify" | "build" | "disprove";
  upvotes?: number;
  downvotes?: number;
  media?: Array<{ type: "image" | "video"; data: string; name: string }>;
  dataTable?: {
    columns: string[];
    rows: string[][];
  };
  chartData?: {
    type: "bar" | "line" | "pie";
    label: string;
    dataKey: string;
    data: Array<Record<string, any>>;
  };
  comments?: Array<{
    id: string;
    author: string;
    message: string;
    createdAt: string;
    reviewerProfile?: ReviewerProfile;
    reactions?: Array<{
      emoji: '👍' | '❤️' | '🎯' | '💡' | '⚠️';
      users: string[];
    }>;
  }>;
  draft?: string;
  article?: {
    conclusion: string;
    sources: string[];
    methods: string;
    publishedAt: string;
  };
  isShared?: boolean;
  collaborators?: string[];
  changeHistory?: Array<{
    id: string;
    author: string;
    action: string;
    timestamp: string;
  }>;
  methodLocked?: boolean;
  methodVersions?: Array<{
    id: string;
    version: number;
    content: string;
    lockedAt: string;
    lockedBy: string;
  }>;
  predictions?: Prediction[];
  actualResult?: string;
};

type Notebook = {
  id: string;
  hypothesisId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  cells: Array<{
    id: string;
    language: "markdown" | "code";
    content: string;
  }>;
  isShared?: boolean;
  collaborators?: string[];
  changeHistory?: Array<{
    id: string;
    author: string;
    action: string;
    timestamp: string;
  }>;
};

const STORAGE_KEY = "hypotheses_v1";
const NOTEBOOKS_KEY = "notebooks_v1";

function loadHypotheses():Hypothesis[]{
  try{return readStudies<Hypothesis>()}catch{return []}
}

function saveHypotheses(items: Hypothesis[]) {
  saveRecords(items);
}

function loadNotebooks(): Notebook[] {
  try {
    const raw = workspace().getItem(NOTEBOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveNotebooks(items: Notebook[]) {
  workspace().setItem(NOTEBOOKS_KEY, JSON.stringify(items));
}

function addChangeToHistory(
  hypothesis: Hypothesis,
  author: string,
  action: string
): Hypothesis {
  const updated = { ...hypothesis };
  if (!updated.changeHistory) {
    updated.changeHistory = [];
  }

  const newChange = {
    id: Date.now().toString(),
    author,
    action,
    timestamp: new Date().toISOString(),
  };

  updated.changeHistory.push(newChange);
  return updated as Hypothesis;
}

const COLORS = ["#235c9f", "#b25740", "#237876", "#a57629", "#647590", "#81564b"];

function DataTableDisplay({ dataTable }: { dataTable?: Hypothesis["dataTable"] }) {
  if (!dataTable) return null;
  return (
    <div className="mt-4 overflow-x-auto">
      <div className="text-sm text-gray-400 mb-2">Data Table</div>
      <table className="w-full text-sm border-collapse border border-paper-border">
        <thead>
          <tr className="bg-paper-panel">
            {dataTable.columns.map((col, idx) => (
              <th key={idx} className="border border-paper-border px-3 py-2 text-left text-gray-300">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dataTable.rows.map((row, ridx) => (
            <tr key={ridx} className="hover:bg-paper-panel">
              {row.map((cell, cidx) => (
                <td key={cidx} className="border border-paper-border px-3 py-2 text-gray-200">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartDisplay({ chartData }: { chartData?: Hypothesis["chartData"] }) {
  if (!chartData || !chartData.data.length) return null;

  return (
    <div className="mt-4">
      <div className="text-sm text-gray-400 mb-3">{chartData.label}</div>
      <div className="bg-paper-panel rounded p-4">
        <ResponsiveContainer width="100%" height={300}>
          {chartData.type === "bar" && (
            <BarChart data={chartData.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5dee9" />
              <XAxis dataKey="name" stroke="#53677d" />
              <YAxis stroke="#53677d" />
              <Tooltip contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #d5dee9" }} />
              <Bar dataKey={chartData.dataKey} fill={COLORS[0]} />
            </BarChart>
          )}
          {chartData.type === "line" && (
            <LineChart data={chartData.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5dee9" />
              <XAxis dataKey="name" stroke="#53677d" />
              <YAxis stroke="#53677d" />
              <Tooltip contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #d5dee9" }} />
              <Line type="monotone" dataKey={chartData.dataKey} stroke={COLORS[0]} />
            </LineChart>
          )}
          {chartData.type === "pie" && (
            <PieChart>
              <Pie
                data={chartData.data}
                dataKey={chartData.dataKey}
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label
              >
                {chartData.data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #d5dee9" }} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const [items, setItems] = useState<Hypothesis[]>([]);
  const [forkingId, setForkingId] = useState<string | null>(null);
  const [forkTitle, setForkTitle] = useState("");
  const [forkReason, setForkReason] = useState<"verify" | "build" | "disprove">("build");
  const [commentingId, setCommentingId] = useState<string | null>(null);
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentMessage, setCommentMessage] = useState("");
  const [collaborationRequests, setCollaborationRequests] = useState<any[]>([]);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [selectedHypoForNotebook, setSelectedHypoForNotebook] = useState<string | null>(null);
  const [notebookTitle, setNotebookTitle] = useState("");

  const [editingNotebookId, setEditingNotebookId] = useState<string | null>(null);

  useEffect(() => {
    function refresh(){
    const studies=loadHypotheses();setItems(studies);
    setNotebooks(loadNotebooks());
    // Load collaboration requests
    const requestsKey = "collaboration_requests_v1";
    try {
      const raw = workspace().getItem(requestsKey);
      const requests = raw ? JSON.parse(raw) : [];
      setCollaborationRequests(requests.filter((r: any) => r.status === "pending" && studies.some(h=>h.id===r.hypothesisId)));
    } catch {
      setCollaborationRequests([]);
    }
    }
    refresh();
    const anchor=decodeURIComponent(location.hash?.slice(1)||"");
    if(anchor)requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView());
    return observeWorkspace(refresh);
  }, []);

  const sorted = useMemo(() => {
    return [...items].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [items]);

  const stats = useMemo(() => {
    const total = items.length;
    const verifyForks = items.filter((h) => h.forkReason === "verify").length;
    const buildForks = items.filter((h) => h.forkReason === "build").length;
    const disproveForks = items.filter((h) => h.forkReason === "disprove").length;
    const originalHypos = items.filter((h) => !h.parentId).length;
    const forkedHypos = items.filter((h) => h.parentId).length;
    const totalForkCount = items.reduce((sum, h) => sum + (h.forkCount ?? 0), 0);

    return {
      total,
      originalHypos,
      forkedHypos,
      totalForkCount,
      verifyForks,
      buildForks,
      disproveForks,
    };
  }, [items]);

  function handleDeleteHypothesis(id: string) {
    console.log("DELETE BUTTON CLICKED for hypothesis:", id);
    if (!confirm("Delete this hypothesis?")) {
      console.log("Delete cancelled by user");
      return;
    }
    console.log("Deleting hypothesis:", id);
    const updated = recount(items.filter((h) => h.id !== id));
    saveHypotheses(updated);
    setItems(updated);
    console.log("Hypothesis deleted");
  }

  function handleForkClick(id: string, parentTitle: string) {
    console.log("FORK BUTTON CLICKED for hypothesis:", id);
    setForkingId(id);
    setForkTitle(`Fork of "${parentTitle}"`);
    setForkReason("build");
  }

  function handleSubmitFork() {
    if (!forkingId || !forkTitle.trim()) {
      alert("Please enter a title for the forked hypothesis");
      return;
    }

    const parentHypo = items.find((h) => h.id === forkingId);
    if (!parentHypo) return;

    console.log("SUBMITTING FORK for parent:", forkingId);

    const forkedHypo: Hypothesis = {
      id: Date.now().toString(),
      title: forkTitle,
      claim: parentHypo.claim,
      method: parentHypo.method,
      createdAt: new Date().toISOString(),
      parentId: forkingId,
      integrity:copyPlan(parentHypo,forkTitle,"Fork of "+parentHypo.title+" v"+(parentHypo.integrity?.versions.length||1)),
      isPrivate:parentHypo.isPrivate, owner:parentHypo.owner, methodLocked:true,
      methodVersions:[{id:"1",version:1,content:parentHypo.method,lockedAt:new Date().toISOString(),lockedBy:parentHypo.owner||"Local researcher"}],
      forkCount: 0,
      forkReason: forkReason,
    };

    // Update parent's fork count
    const updated = items.map((h) =>
      h.id === forkingId ? { ...h, forkCount: h.forkCount + 1 } : h
    );
    updated.push(forkedHypo);

    saveHypotheses(updated);
    setItems(updated);

    console.log("Fork created:", forkedHypo);
    setForkingId(null);
    setForkTitle("");
  }

  function handleCancelFork() {
    console.log("Fork cancelled");
    setForkingId(null);
    setForkTitle("");
  }

  function handleUpvote(id: string) {
    console.log("UPVOTE CLICKED for hypothesis:", id);
    const updated = items.map((h) =>
      h.id === id ? { ...h, upvotes: (h.upvotes ?? 0) + 1 } : h
    );
    saveHypotheses(updated);
    setItems(updated);
  }

  function handleDownvote(id: string) {
    console.log("DOWNVOTE CLICKED for hypothesis:", id);
    const updated = items.map((h) =>
      h.id === id ? { ...h, downvotes: (h.downvotes ?? 0) + 1 } : h
    );
    saveHypotheses(updated);
    setItems(updated);
  }

  function handleAddComment(hypothesisId: string) {
    if (!commentAuthor.trim() || !commentMessage.trim()) {
      alert("Please enter both name and message");
      return;
    }

    console.log("ADD COMMENT for hypothesis:", hypothesisId);
    const updated = items.map((h) => {
      if (h.id === hypothesisId) {
        let updated: any = {
          ...h,
          comments: [
            ...(h.comments || []),
            {
              id: Date.now().toString(),
              author: commentAuthor,
              message: commentMessage,
              createdAt: new Date().toISOString(),
            },
          ],
        };

        // Track change if shared
        if (updated.isShared) {
          updated = addChangeToHistory(updated, commentAuthor, `Added comment: "${commentMessage.substring(0, 50)}..."`);
        }

        return updated;
      }
      return h;
    });

    saveHypotheses(updated);
    setItems(updated);
    setCommentingId(null);
    setCommentAuthor("");
    setCommentMessage("");
    console.log("Comment added");
  }

  function handleDeleteComment(hypothesisId: string, commentId: string) {
    console.log("DELETE COMMENT:", commentId);
    if (!confirm("Delete this comment?")) return;

    const updated = items.map((h) => {
      if (h.id === hypothesisId) {
        return {
          ...h,
          comments: (h.comments || []).filter((c) => c.id !== commentId),
        };
      }
      return h;
    });

    saveHypotheses(updated);
    setItems(updated);
    console.log("Comment deleted");
  }

  function handleCollaborationResponse(requestId: string, accepted: boolean) {
    console.log(`Collaboration request ${accepted ? "accepted" : "denied"}:`, requestId);

    const requestsKey = "collaboration_requests_v1";
    const request = collaborationRequests.find((r) => r.id === requestId);

    const updated = collaborationRequests.map((r) =>
      r.id === requestId ? { ...r, status: accepted ? "accepted" : "denied" } : r
    );

    // Also update all requests in workspace()
    let allRequests: any[] = [];
    try {
      const raw = workspace().getItem(requestsKey);
      allRequests = raw ? JSON.parse(raw) : [];
    } catch {}

    const updatedAll = allRequests.map((r) =>
      r.id === requestId ? { ...r, status: accepted ? "accepted" : "denied" } : r
    );

    workspace().setItem(requestsKey, JSON.stringify(updatedAll));

    // If accepted, create a shared hypothesis and shared notebook on both accounts
    if (accepted && request) {
      const hypothesis = items.find((h) => h.id === request.hypothesisId);
      if (hypothesis) {
        // Create shared hypothesis with both users as collaborators
        const sharedHypothesisId = Date.now().toString();
        const sharedHypothesis: Hypothesis = {
          integrity:copyPlan(hypothesis,hypothesis.title+" (collaboration)","Local collaboration copy"),
          title:hypothesis.title+" (collaboration)", claim:hypothesis.claim,method:hypothesis.method,
          owner:hypothesis.owner,isPrivate:hypothesis.isPrivate,methodLocked:hypothesis.methodLocked,
          methodVersions:hypothesis.methodVersions,createdAt:new Date().toISOString(),forkCount:0,
          id: sharedHypothesisId,
          isShared: true,
          collaborators: [request.requester], // The acceptor's name
          changeHistory: [
            {
              id: "1",
              author: request.requester,
              action: "Created shared hypothesis",
              timestamp: new Date().toISOString(),
            },
          ],
        };

        // Add to current user's hypotheses
        const updatedHypotheses = [...items, sharedHypothesis];
        saveHypotheses(updatedHypotheses);
        setItems(updatedHypotheses);

        // Create shared notebook for this collaboration
        const sharedNotebook: Notebook = {
          id: crypto.randomUUID(),
          hypothesisId: sharedHypothesisId,
          title: `${hypothesis.title} - Collaborative Notes`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isShared: true,
          collaborators: [request.requester],
          cells: [
            {
              id: "1",
              language: "markdown",
              content: `# ${hypothesis.title} - Collaborative Research Notes\n\nStarting collaborative research with ${request.requester}...\n\n## Research Plan\n\n## Findings\n\n## Next Steps`,
            },
          ],
          changeHistory: [
            {
              id: "1",
              author: request.requester,
              action: "Created shared notebook",
              timestamp: new Date().toISOString(),
            },
          ],
        };

        // Add shared notebook to notebooks
        const updatedNotebooks = [...notebooks, sharedNotebook];
        saveNotebooks(updatedNotebooks);
        setNotebooks(updatedNotebooks);

        console.log("Shared hypothesis created:", sharedHypothesis);
        console.log("Shared notebook created:", sharedNotebook);
      }
    }

    setCollaborationRequests(updated.filter((r) => r.status === "pending"));

    if (accepted) {
      alert(`Collaboration accepted! A local study and notebook were created in this workspace.`);
    }
  }

  function handleCreateNotebook() {
    if (!selectedHypoForNotebook || !notebookTitle.trim()) {
      alert("Please enter a notebook title");
      return;
    }

    const newNotebook: Notebook = {
      id: crypto.randomUUID(),
      hypothesisId: selectedHypoForNotebook,
      title: notebookTitle,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cells: [
        {
          id: "1",
          language: "markdown",
          content: "# Research Notes\n\nStart documenting your research here...",
        },
      ],
    };

    const updated = [...notebooks, newNotebook];
    saveNotebooks(updated);
    setNotebooks(updated);
    setSelectedHypoForNotebook(null);
    setNotebookTitle("");
    console.log("Notebook created:", newNotebook);
  }

  function handleDeleteNotebook(notebookId: string) {
    if (!confirm("Delete this notebook?")) return;
    const updated = notebooks.filter((n) => n.id !== notebookId);
    saveNotebooks(updated);
    setNotebooks(updated);
    setEditingNotebookId(null);
  }

  function getNotebooksForHypothesis(hypothesisId: string): Notebook[] {
    return notebooks.filter((n) => n.hypothesisId === hypothesisId);
  }

  return (
    <main className="researcher">
      {/* Header */}
      <div className="mb-12">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-5xl font-semibold mb-2">
               Research profile
            </h1>
            <p className="text-lg text-gray-600">
              Track your hypotheses, achievements, and research impact.
            </p>
          </div>
          <Link
            href="/new"
            className="px-6 py-3 rounded-lg text-white font-bold transition-all duration-300"
          >
             New hypothesis
          </Link>
        </div>
      </div>

      <div className="record-tools"><Link href="/explore?scope=saved">Bookmarks</Link><Link href="/account">Account & shared studies</Link><Link href="/compare">Compare studies</Link></div>
      <BackupPanel/>
      {/* Animated Stats Grid */}
      {/* eslint-disable-next-line @next/next/no-inline-styles */}
      <div className="grid gap-4 sm:grid-cols-4 mb-8">
        <div className="relative overflow-hidden rounded-lg p-6 bg-white/40 border border-white/60 hover:border-blue-400/60 transition-all duration-300">

          <div className="relative z-10">

            <div className="text-sm text-gray-600 font-medium">Total Hypotheses</div>
            <div className="mt-3 text-3xl font-semibold text-blue-600">{stats.total}</div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-lg p-6 bg-white/40 border border-white/60 hover:border-green-400/60 transition-all duration-300">

          <div className="relative z-10">

            <div className="text-sm text-gray-600 font-medium">Original Ideas</div>
            <div className="mt-3 text-3xl font-semibold text-green-600">{stats.originalHypos}</div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-lg p-6 bg-white/40 border border-white/60 hover:border-orange-400/60 transition-all duration-300">

          <div className="relative z-10">

            <div className="text-sm text-gray-600 font-medium">Forks Created</div>
            <div className="mt-3 text-3xl font-semibold text-orange-600">{stats.forkedHypos}</div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-lg p-6 bg-white/40 border border-white/60 hover:border-pink-400/60 transition-all duration-300">

          <div className="relative z-10">

            <div className="text-sm text-gray-600 font-medium">Times Forked</div>
            <div className="mt-3 text-3xl font-semibold text-pink-600">{stats.totalForkCount ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Fork Reason Breakdown with Badges */}
      {(stats.verifyForks > 0 || stats.buildForks > 0 || stats.disproveForks > 0) && (
        <>
          {/* eslint-disable-next-line @next/next/no-inline-styles */}
          <div className="mb-8">
          <div className="relative overflow-hidden rounded-lg p-6 bg-white/40 border border-white/60">

            <div className="relative z-10">
              <h3 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                <span> Fork Breakdown</span>
              </h3>
              <div className="grid gap-4 sm:grid-cols-3">
                {stats.verifyForks > 0 && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-blue-500/20 border border-blue-400/30">

                    <div>
                      <div className="text-xs font-semibold text-blue-700">Verify</div>
                      <div className="text-lg font-semibold text-blue-600">{stats.verifyForks}</div>
                    </div>
                  </div>
                )}
                {stats.buildForks > 0 && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-green-500/20 border border-green-400/30">

                    <div>
                      <div className="text-xs font-semibold text-green-700">Build</div>
                      <div className="text-lg font-semibold text-green-600">{stats.buildForks}</div>
                    </div>
                  </div>
                )}
                {stats.disproveForks > 0 && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/20 border border-red-400/30">

                    <div>
                      <div className="text-xs font-semibold text-red-700">Disprove</div>
                      <div className="text-lg font-semibold text-red-600">{stats.disproveForks}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        </>
      )}

      {/* Collaboration Requests with animated badges */}
      {collaborationRequests.length > 0 && (
        <>
          {/* eslint-disable-next-line @next/next/no-inline-styles */}
          <div className="mb-8">
          <div className="relative overflow-hidden rounded-lg p-6 border border-purple-400/30">
            <div className="relative z-10">
              <h3 className="text-sm font-bold text-purple-900 mb-4 flex items-center gap-2">
                <span className=""> Collaboration Requests</span>
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-white text-xs font-bold">
                  {collaborationRequests.length}
                </span>
              </h3>
              <div className="space-y-3">
                {collaborationRequests.map((request, idx) => (
                    <div
                      key={request.id}
                      className="bg-white/20 rounded-lg p-4 border border-purple-300/30"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="font-semibold text-purple-900">{request.requester}</div>
                        <p className="text-sm text-gray-700 mt-1">{request.topic}</p>
                        <div className="text-xs text-gray-600 mt-2">
                          {new Date(request.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleCollaborationResponse(request.id, true)}
                          className="px-3 py-1.5 text-white rounded-lg text-sm font-semibold transition-all duration-300"
                          title="Accept collaboration request"
                        >
                          ✓ Accept
                        </button>
                        <button
                          onClick={() => handleCollaborationResponse(request.id, false)}
                          className="px-3 py-1.5 text-white rounded-lg text-sm font-semibold transition-all duration-300"
                          title="Deny collaboration request"
                        >
                          × Deny
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          </div>
        </>
      )}

      {/* Hypotheses List */}
      {items.length === 0 ? (
        <div className="text-center py-16">

          <h3 className="text-2xl font-bold text-gray-900 mb-2">No hypotheses yet</h3>
          <p className="text-gray-600 mb-6">
            Your saved hypotheses and research activity will appear here.
          </p>
          <Link
            href="/new"
            className="inline-block px-6 py-3 rounded-lg text-white font-semibold transition-all duration-300"
          >
            Create a hypothesis →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((h, idx) => (
              <article id={"study-"+h.id}
                key={h.id}
                className="relative overflow-hidden rounded-lg p-6 bg-white/40 border border-white/60 hover:border-blue-400/60 transition-all duration-300 dark: cursor-pointer group"
              >
              {/* Gradient overlay on hover */}


              <div className="relative z-10">
                {/* Header Row */}
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-sm">{h.parentId ? "Fork" : "Original"}</span>
                      <h2 className="text-2xl font-bold text-gray-900 group-hover:text-blue-600 transition line-clamp-2">
                        {h.title}
                      </h2>
                    </div>

                    {/* Badges Row */}
                    <div className="flex flex-wrap gap-2 mt-2">
                      {h.parentId && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-orange-700 border border-orange-300/30">
                          {h.forkReason === "verify" ? " Verify" : h.forkReason === "build" ? " Build" : " Disprove"}
                        </span>
                      )}
                      {h.forkCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-blue-700 border border-blue-300/30">
                           {h.forkCount} fork{h.forkCount !== 1 ? "s" : ""}
                        </span>
                      )}
                      {h.isShared && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-purple-700 border border-purple-300/30">
                           Shared
                        </span>
                      )}
                      {h.collaborators && h.collaborators.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-pink-700 border border-pink-300/30">
                           {h.collaborators.length}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Timestamp */}
                  <div className="text-xs text-gray-600 font-medium whitespace-nowrap">
                    {new Date(h.createdAt).toLocaleDateString()}
                  </div>
                </div>

                {/* Claim Preview */}
                <p className="text-sm text-gray-700 line-clamp-2 mb-4 ml-8">
                  {h.claim}
                </p>

                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-3 mb-4 ml-8">
                  <div className="flex items-center gap-2">

                    <div className="text-xs">
                      <div className="font-bold text-gray-900">{h.upvotes ?? 0}</div>
                      <div className="text-gray-600">Upvotes</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">

                    <div className="text-xs">
                      <div className="font-bold text-gray-900">{h.comments?.length ?? 0}</div>
                      <div className="text-gray-600">Comments</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">

                    <div className="text-xs">
                      <div className="font-bold text-gray-900">
                        {h.article ? "Published" : "Draft"}
                      </div>
                      <div className="text-gray-600">Status</div>
                    </div>
                  </div>
                </div>

                <div className="record-tools">
                  <Link href={"/study?id="+encodeURIComponent(h.id)}>Open study →</Link>
                  <Link className="analysisLink" href={"/analysis?study="+encodeURIComponent(h.id)}>Analyze data →</Link>
                  <button onClick={()=>setSelectedHypoForNotebook(h.id)}>New notebook</button>
                  {h.isPrivate&&<span>Private</span>}
                </div>
                {getNotebooksForHypothesis(h.id).map(book=><div key={book.id} className="record-detail">
                  <strong>{book.title}</strong>
                  <span>{book.cells.length} {book.cells.length===1?"cell":"cells"} · {new Date(book.updatedAt).toLocaleString()}</span>
                  {editingNotebookId===book.id ? <NotebookEditor book={book} cancel={()=>setEditingNotebookId(null)}
                    save={(title,cells,original)=>{
                      const latest=loadNotebooks();
                      if(latest.find(b=>b.id===book.id)?.updatedAt!==original)throw Error("Notebook changed elsewhere. Export this draft before reloading.");
                      const updated=latest.map(b=>b.id===book.id?{...b,title,cells,updatedAt:new Date().toISOString()}:b);
                      saveNotebooks(updated);setNotebooks(updated);setEditingNotebookId(null);
                    }}/> :<>
                    <button onClick={()=>setEditingNotebookId(book.id)}>Open notebook</button>
                    <button onClick={()=>handleDeleteNotebook(book.id)}>Delete notebook</button>
                  </>}
                </div>)}
                {commentingId===h.id && <form className="record-detail" onSubmit={e=>{e.preventDefault();handleAddComment(h.id)}}>
                  <input placeholder="Comment author" value={commentAuthor} onChange={e=>setCommentAuthor(e.target.value)} required/>
                  <textarea placeholder="Your comment" value={commentMessage} onChange={e=>setCommentMessage(e.target.value)} required/>
                  <button>Post comment</button><button type="button" onClick={()=>setCommentingId(null)}>Cancel</button>
                </form>}
                {/* Actions Row */}
                <div className="flex gap-2 pt-4 border-t border-white/20">
                  <button
                    onClick={() => handleForkClick(h.id, h.title)}
                    className="flex-1 px-3 py-2 rounded-lg text-orange-700 font-semibold text-sm transition border border-orange-300/30"
                    title="Fork this hypothesis"
                  >
                     Fork
                  </button>
                  <button
                    onClick={() => {setCommentAuthor("");setCommentMessage("");setCommentingId(h.id)}}
                    className="flex-1 px-3 py-2 rounded-lg text-blue-700 font-semibold text-sm transition border border-blue-300/30"
                    title="Add a comment"
                  >
                     Comment
                  </button>
                  <button
                    onClick={() => handleDeleteHypothesis(h.id)}
                    className="flex-1 px-3 py-2 rounded-lg text-red-700 font-semibold text-sm transition border border-red-300/30"
                    title="Delete this hypothesis"
                  >
                     Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Fork Modal */}
      {forkingId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-gray-100 rounded-lg border border-paper-border p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-4">Create a Fork</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-800 font-medium mb-1">
                  Fork Title
                </label>
                <input
                  type="text"
                  value={forkTitle}
                  onChange={(e) => setForkTitle(e.target.value)}
                  className="w-full rounded bg-paper-panel border border-paper-border p-2 text-gray-900 focus:border-blue-500 focus:outline-none"
                  placeholder="Enter a title for this fork"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm text-gray-800 font-medium mb-2">
                  Fork Reason
                </label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="forkReason"
                      value="verify"
                      checked={forkReason === "verify"}
                      onChange={(e) => setForkReason(e.target.value as "verify" | "build" | "disprove")}
                      className="w-4 h-4"
                    />
                    <span className="text-sm text-gray-800"> Verify - Test for repeatable results</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="forkReason"
                      value="build"
                      checked={forkReason === "build"}
                      onChange={(e) => setForkReason(e.target.value as "verify" | "build" | "disprove")}
                      className="w-4 h-4"
                    />
                    <span className="text-sm text-gray-800"> Build - Extend or improve the idea</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="forkReason"
                      value="disprove"
                      checked={forkReason === "disprove"}
                      onChange={(e) => setForkReason(e.target.value as "verify" | "build" | "disprove")}
                      className="w-4 h-4"
                    />
                    <span className="text-sm text-gray-800"> Disprove - Challenge or refute</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  onClick={handleSubmitFork}
                  className="flex-1 bg-green-primary text-green-text px-4 py-2 rounded hover:bg-green-hover font-medium"
                >
                  Create Fork
                </button>
                <button
                  onClick={handleCancelFork}
                  className="flex-1 bg-green-primary text-green-text px-4 py-2 rounded hover:bg-green-hover font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Notebook Modal */}
      {selectedHypoForNotebook && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-neutral-200 p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold text-neutral-900 mb-4"> Create Research Notebook</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-neutral-700 font-medium mb-1">
                  Notebook Title
                </label>
                <input
                  type="text"
                  value={notebookTitle}
                  onChange={(e) => setNotebookTitle(e.target.value)}
                  className="w-full rounded bg-white border border-neutral-300 p-2 text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-200 focus:border-neutral-500"
                  placeholder="e.g., Experimental Results, Literature Review"
                  maxLength={100}
                  onKeyPress={(e) => e.key === "Enter" && handleCreateNotebook()}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4">
              <button
                onClick={handleCreateNotebook}
                className="flex-1 bg-green-primary text-green-text px-4 py-2 rounded hover:bg-green-hover font-medium"
              >
                Create
              </button>
              <button
                onClick={() => {
                  setSelectedHypoForNotebook(null);
                  setNotebookTitle("");
                }}
                className="flex-1 text-neutral-700 border border-neutral-300 px-4 py-2 rounded hover:text-neutral-900 hover:bg-neutral-50 font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

