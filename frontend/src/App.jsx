import { useState, useEffect, useRef } from "react";
import {
  Plus, Search, Calendar as CalendarIcon, BookOpen, Home, X, Check,
  ExternalLink, Trash2, ChevronLeft, ChevronRight, Pencil, Flame,
  Clock, RotateCcw,
} from "lucide-react";

// ---------- constants ----------
const TOPIC_SUGGESTIONS = [
  "Arrays", "Strings", "Hashing", "Two Pointers", "Sliding Window",
  "Linked List", "Stack", "Queue", "Trees", "Binary Search", "Graphs",
  "Heap", "Dynamic Programming", "Backtracking", "Greedy",
  "Bit Manipulation", "Math", "Recursion", "Trie", "Other",
];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const DIFF_STYLE = {
  Easy: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  Medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  Hard: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

// ---------- date helpers ----------
const toDateStr = (d) => {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
};
const todayStr = () => toDateStr(new Date());
const addDays = (dateStr, n) => {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};
const fmtNice = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
};
const fmtDay = (dateStr) => {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// revision status for a solved problem relative to today
function revisionStatus(p, today) {
  if (p.status !== "solved") return null;
  if (p.revisionStage >= 2 || !p.nextRevisionDate) return "completed";
  if (p.nextRevisionDate < today) return "overdue";
  if (p.nextRevisionDate === today) return "due";
  return "upcoming";
}
const STATUS_STYLE = {
  overdue: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  due: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  upcoming: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  completed: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};
const STATUS_LABEL = { overdue: "Overdue", due: "Due today", upcoming: "Upcoming", completed: "Completed" };

// ---------- empty problem template ----------
const emptyForm = (overrides = {}) => ({
  id: null,
  name: "",
  lcNumber: "",
  url: "",
  topic: "",
  difficulty: "Easy",
  pattern: "",
  notes: "",
  timeTaken: "",
  confidence: 3,
  solvedIndependently: true,
  status: "planned", // planned | solved
  plannedDate: todayStr(),
  dateSolved: "",
  revisionStage: 0,
  nextRevisionDate: null,
  ...overrides,
});

// In dev, this is empty and Vite's proxy (vite.config.js) forwards /api to localhost:4000.
// In production, set VITE_API_URL (in Vercel's project env vars) to your Render backend URL,
// e.g. https://dsa-tracker-backend.onrender.com
const API_BASE = import.meta.env.VITE_API_URL || "";

export default function App() {
  const [problems, setProblems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("today");
  const [modal, setModal] = useState(null); // {mode, data}
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [search, setSearch] = useState("");
  const [filterTopic, setFilterTopic] = useState("All");
  const [filterDiff, setFilterDiff] = useState("All");
  const [sortBy, setSortBy] = useState("recent");
  const skipSave = useRef(true);

  const today = todayStr();

  // load from backend
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/problems`);
        const data = await res.json();
        setProblems(Array.isArray(data) ? data : []);
      } catch (e) {
        console.error("Failed to load problems. Is the backend running on port 4000?", e);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // save to backend (whole list, whenever it changes)
  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) { skipSave.current = false; return; }
    (async () => {
      try {
        await fetch(`${API_BASE}/api/problems`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(problems),
        });
      } catch (e) {
        console.error("save failed", e);
      }
    })();
  }, [problems, loaded]);

  // ---------- actions ----------
  const saveProblem = (data) => {
    if (data.id) {
      setProblems((prev) => prev.map((p) => (p.id === data.id ? { ...p, ...data } : p)));
    } else {
      setProblems((prev) => [...prev, { ...data, id: uid() }]);
    }
    setModal(null);
  };

  const deleteProblem = (id) => {
    setProblems((prev) => prev.filter((p) => p.id !== id));
  };

  const markPlannedSolved = (id) => {
    setProblems((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: "solved",
              dateSolved: today,
              revisionStage: 0,
              nextRevisionDate: addDays(today, 7),
            }
          : p
      )
    );
  };

  const markRevisionDone = (id) => {
    setProblems((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        if (p.revisionStage === 0) {
          return { ...p, revisionStage: 1, nextRevisionDate: addDays(p.dateSolved, 30) };
        }
        return { ...p, revisionStage: 2, nextRevisionDate: null };
      })
    );
  };

  // ---------- derived ----------
  const solved = problems.filter((p) => p.status === "solved");
  const plannedToday = problems.filter((p) => p.status === "planned" && p.plannedDate === today);
  const revisionsToday = solved.filter((p) => {
    const st = revisionStatus(p, today);
    return st === "due" || st === "overdue";
  });
  const streak = computeStreak(solved);

  const topicsInUse = Array.from(new Set(problems.map((p) => p.topic).filter(Boolean))).sort();

  let libraryList = solved.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || p.name.toLowerCase().includes(q) || String(p.lcNumber).toLowerCase().includes(q);
    const matchesTopic = filterTopic === "All" || p.topic === filterTopic;
    const matchesDiff = filterDiff === "All" || p.difficulty === filterDiff;
    return matchesSearch && matchesTopic && matchesDiff;
  });
  libraryList = libraryList.sort((a, b) => {
    if (sortBy === "recent") return (b.dateSolved || "").localeCompare(a.dateSolved || "");
    if (sortBy === "name") return a.name.localeCompare(b.name);
    if (sortBy === "revision") return (a.nextRevisionDate || "9999").localeCompare(b.nextRevisionDate || "9999");
    return 0;
  });

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Loading your revision tracker…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans">
      {/* Sidebar */}
      <div className="w-56 shrink-0 border-r border-slate-800 flex flex-col p-4 gap-1">
        <div className="flex items-center gap-2 px-2 py-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center font-bold text-sm">D</div>
          <div>
            <div className="font-semibold text-sm leading-tight">DSA Revision</div>
            <div className="text-[10px] text-slate-500">Tracker</div>
          </div>
        </div>
        <button
          onClick={() => setModal({ mode: "add-planned", data: emptyForm({ plannedDate: today }) })}
          className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 transition-colors text-white text-sm font-medium rounded-lg py-2 mb-4"
        >
          <Plus size={16} /> Add Problem
        </button>
        <NavItem icon={<Home size={16} />} label="Today" active={tab === "today"} onClick={() => setTab("today")} />
        <NavItem icon={<CalendarIcon size={16} />} label="Planner" active={tab === "planner"} onClick={() => setTab("planner")} />
        <NavItem icon={<BookOpen size={16} />} label="Library" active={tab === "library"} onClick={() => setTab("library")} />
        <div className="flex-1" />
        {streak > 0 && (
          <div className="flex items-center gap-2 px-2 py-2 text-sm text-amber-400">
            <Flame size={16} /> {streak} day streak
          </div>
        )}
      </div>

      {/* Main */}
      <div className="flex-1 p-6 overflow-auto">
        {tab === "today" && (
          <TodayView
            today={today}
            plannedToday={plannedToday}
            revisionsToday={revisionsToday}
            onMarkSolved={markPlannedSolved}
            onMarkRevision={markRevisionDone}
            onEdit={(p) => setModal({ mode: p.status === "solved" ? "edit-solved" : "edit-planned", data: p })}
            onDelete={deleteProblem}
            onLogSolved={() => setModal({ mode: "add-solved", data: emptyForm({ status: "solved", dateSolved: today, plannedDate: "" }) })}
          />
        )}
        {tab === "planner" && (
          <PlannerView
            problems={problems}
            today={today}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            calMonth={calMonth}
            setCalMonth={setCalMonth}
            onAdd={(date) => setModal({ mode: "add-planned", data: emptyForm({ plannedDate: date }) })}
            onEdit={(p) => setModal({ mode: p.status === "solved" ? "edit-solved" : "edit-planned", data: p })}
            onMarkSolved={markPlannedSolved}
            onMarkRevision={markRevisionDone}
            onDelete={deleteProblem}
          />
        )}
        {tab === "library" && (
          <LibraryView
            list={libraryList}
            total={solved.length}
            search={search}
            setSearch={setSearch}
            filterTopic={filterTopic}
            setFilterTopic={setFilterTopic}
            filterDiff={filterDiff}
            setFilterDiff={setFilterDiff}
            sortBy={sortBy}
            setSortBy={setSortBy}
            topics={topicsInUse}
            today={today}
            onEdit={(p) => setModal({ mode: "edit-solved", data: p })}
            onDelete={deleteProblem}
          />
        )}
      </div>

      {modal && (
        <ProblemModal
          mode={modal.mode}
          initial={modal.data}
          onClose={() => setModal(null)}
          onSave={saveProblem}
        />
      )}
    </div>
  );
}

function computeStreak(solved) {
  const dates = new Set(solved.map((p) => p.dateSolved));
  let streak = 0;
  let d = todayStr();
  // allow today to be empty and still count yesterday onward
  if (!dates.has(d)) d = addDays(d, -1);
  while (dates.has(d)) {
    streak += 1;
    d = addDays(d, -1);
  }
  return streak;
}

// ---------------- Nav ----------------
function NavItem({ icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
        active ? "bg-indigo-500/15 text-indigo-300" : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
      }`}
    >
      {icon} {label}
    </button>
  );
}

// ---------------- Today ----------------
function TodayView({ today, plannedToday, revisionsToday, onMarkSolved, onMarkRevision, onEdit, onDelete, onLogSolved }) {
  const total = plannedToday.length + revisionsToday.length;
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold mb-1">{fmtDay(today)}</h1>
      <p className="text-slate-500 text-sm mb-6">
        {total === 0 ? "Nothing scheduled for today." : `${total} problem${total > 1 ? "s" : ""} on your plate today.`}
      </p>

      <Section
        title={`To solve today — ${plannedToday.length}`}
        empty="No new problems planned for today. Add some from the Planner tab, or log one you already solved."
        action={
          <button onClick={onLogSolved} className="text-xs text-indigo-300 hover:text-indigo-200 flex items-center gap-1">
            <Plus size={13} /> Log a solved problem
          </button>
        }
      >
        {plannedToday.map((p) => (
          <ProblemCard
            key={p.id}
            p={p}
            today={today}
            primaryAction={{ label: "Mark Solved", icon: <Check size={14} />, onClick: () => onMarkSolved(p.id) }}
            onEdit={() => onEdit(p)}
            onDelete={() => onDelete(p.id)}
          />
        ))}
      </Section>

      <Section
        title={`Revisions due — ${revisionsToday.length}`}
        empty="No revisions due today."
      >
        {revisionsToday.map((p) => (
          <ProblemCard
            key={p.id}
            p={p}
            today={today}
            primaryAction={{ label: "Mark Revised", icon: <RotateCcw size={14} />, onClick: () => onMarkRevision(p.id) }}
            onEdit={() => onEdit(p)}
            onDelete={() => onDelete(p.id)}
          />
        ))}
      </Section>
    </div>
  );
}

function Section({ title, empty, action, children }) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</h2>
        {action}
      </div>
      {hasChildren ? (
        <div className="flex flex-col gap-3">{children}</div>
      ) : (
        <div className="text-sm text-slate-600 border border-dashed border-slate-800 rounded-xl py-6 text-center">
          {empty}
        </div>
      )}
    </div>
  );
}

function ProblemCard({ p, today, primaryAction, onEdit, onDelete }) {
  const status = revisionStatus(p, today);
  return (
    <div className="border border-slate-800 bg-slate-900/60 rounded-xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            {p.lcNumber && <span className="text-slate-500 text-xs">#{p.lcNumber}</span>}
            <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${DIFF_STYLE[p.difficulty] || DIFF_STYLE.Easy}`}>
              {p.difficulty}
            </span>
            {status && (
              <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${STATUS_STYLE[status]}`}>
                {STATUS_LABEL[status]}
              </span>
            )}
          </div>
          <div className="font-semibold text-slate-100">{p.name || "Untitled problem"}</div>
          <div className="flex items-center gap-2 flex-wrap mt-1.5">
            {p.topic && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                {p.topic}
              </span>
            )}
            {p.pattern && <span className="text-[11px] text-slate-500">{p.pattern}</span>}
          </div>
          {p.status === "solved" && (
            <div className="text-[11px] text-slate-500 mt-1.5">
              Last solved {fmtNice(p.dateSolved)}
              {p.nextRevisionDate && ` · next revision ${fmtNice(p.nextRevisionDate)}`}
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          {p.url && (
            <a href={p.url} target="_blank" rel="noreferrer" className="text-slate-500 hover:text-slate-300">
              <ExternalLink size={15} />
            </a>
          )}
          <div className="flex items-center gap-1">
            <button onClick={onEdit} className="text-slate-500 hover:text-slate-300 p-1">
              <Pencil size={14} />
            </button>
            <button onClick={onDelete} className="text-slate-500 hover:text-rose-400 p-1">
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
      {primaryAction && (
        <button
          onClick={primaryAction.onClick}
          className="mt-3 flex items-center gap-1.5 text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-lg px-3 py-1.5 hover:bg-emerald-500/25 transition-colors"
        >
          {primaryAction.icon} {primaryAction.label}
        </button>
      )}
    </div>
  );
}

// ---------------- Planner ----------------
function PlannerView({ problems, today, selectedDate, setSelectedDate, calMonth, setCalMonth, onAdd, onEdit, onMarkSolved, onMarkRevision, onDelete }) {
  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const first = new Date(year, month, 1);
  const startWeekday = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const dateHasItems = (dateStr) => {
    const planned = problems.some((p) => p.status === "planned" && p.plannedDate === dateStr);
    const revision = problems.some((p) => p.status === "solved" && p.nextRevisionDate === dateStr && p.revisionStage < 2);
    return { planned, revision };
  };

  const dayItems = problems.filter(
    (p) =>
      (p.status === "planned" && p.plannedDate === selectedDate) ||
      (p.status === "solved" && p.nextRevisionDate === selectedDate && p.revisionStage < 2)
  );

  return (
    <div className="flex gap-6 max-w-5xl">
      <div className="flex-1">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">
            {first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </h1>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCalMonth(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-900 text-slate-400"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCalMonth(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-900 text-slate-400"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] text-slate-500 mb-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={i} />;
            const dateStr = toDateStr(new Date(year, month, d));
            const { planned, revision } = dateHasItems(dateStr);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === today;
            return (
              <button
                key={i}
                onClick={() => setSelectedDate(dateStr)}
                className={`aspect-square rounded-lg text-sm flex flex-col items-center justify-center gap-0.5 border transition-colors ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-500/10"
                    : isToday
                    ? "border-slate-700"
                    : "border-transparent hover:bg-slate-900"
                }`}
              >
                <span className={isToday ? "font-bold text-indigo-300" : "text-slate-200"}>{d}</span>
                <span className="flex gap-0.5">
                  {planned && <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />}
                  {revision && <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-4 mt-4 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-sky-400" /> To solve</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-purple-400" /> Revision</span>
        </div>
      </div>

      <div className="w-80 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm">{fmtNice(selectedDate)}</h2>
          <button
            onClick={() => onAdd(selectedDate)}
            className="text-xs text-indigo-300 hover:text-indigo-200 flex items-center gap-1"
          >
            <Plus size={13} /> Plan a problem
          </button>
        </div>
        <div className="flex flex-col gap-3">
          {dayItems.length === 0 && (
            <div className="text-sm text-slate-600 border border-dashed border-slate-800 rounded-xl py-6 text-center">
              Nothing planned for this date.
            </div>
          )}
          {dayItems.map((p) => (
            <ProblemCard
              key={p.id}
              p={p}
              today={today}
              primaryAction={
                p.status === "planned"
                  ? { label: "Mark Solved", icon: <Check size={14} />, onClick: () => onMarkSolved(p.id) }
                  : { label: "Mark Revised", icon: <RotateCcw size={14} />, onClick: () => onMarkRevision(p.id) }
              }
              onEdit={() => onEdit(p)}
              onDelete={() => onDelete(p.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------- Library ----------------
function LibraryView({ list, total, search, setSearch, filterTopic, setFilterTopic, filterDiff, setFilterDiff, sortBy, setSortBy, topics, today, onEdit, onDelete }) {
  return (
    <div className="max-w-5xl">
      <h1 className="text-xl font-bold mb-1">Problem Library</h1>
      <p className="text-slate-500 text-sm mb-4">{total} problem{total !== 1 ? "s" : ""} solved</p>

      <div className="flex gap-2 mb-4 flex-wrap">
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 flex-1 min-w-[200px]">
          <Search size={14} className="text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or number..."
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-slate-600"
          />
        </div>
        <select value={filterTopic} onChange={(e) => setFilterTopic(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
          <option value="All">All Topics</option>
          {topics.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={filterDiff} onChange={(e) => setFilterDiff(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
          <option value="All">All Difficulties</option>
          {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
          <option value="recent">Sort: Recently Solved</option>
          <option value="name">Sort: Name</option>
          <option value="revision">Sort: Next Revision</option>
        </select>
      </div>

      <div className="flex flex-col gap-3">
        {list.length === 0 && (
          <div className="text-sm text-slate-600 border border-dashed border-slate-800 rounded-xl py-10 text-center">
            No problems match. Try clearing filters, or log one from the Today tab.
          </div>
        )}
        {list.map((p) => (
          <ProblemCard key={p.id} p={p} today={today} onEdit={() => onEdit(p)} onDelete={() => onDelete(p.id)} />
        ))}
      </div>
    </div>
  );
}

// ---------------- Modal ----------------
function ProblemModal({ mode, initial, onClose, onSave }) {
  const [form, setForm] = useState(initial);
  const isSolvedForm = mode === "add-solved" || mode === "edit-solved";
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.name.trim()) return;
    let data = { ...form };
    if (mode === "add-solved") {
      data = { ...data, status: "solved", dateSolved: data.dateSolved || todayStr(), revisionStage: 0, nextRevisionDate: addDays(data.dateSolved || todayStr(), 7) };
    }
    onSave(data);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-slate-950 border border-slate-800 rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-950">
          <h2 className="font-bold text-lg">
            {mode.startsWith("edit") ? "Edit Problem" : isSolvedForm ? "Log Solved Problem" : "Plan a Problem"}
          </h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300"><X size={18} /></button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Label>Problem Name</Label>
              <TextInput value={form.name} onChange={(v) => set("name", v)} placeholder="Two Sum" />
            </div>
            <div>
              <Label>LC Number</Label>
              <TextInput value={form.lcNumber} onChange={(v) => set("lcNumber", v)} placeholder="1" />
            </div>
          </div>

          <div>
            <Label>LeetCode URL</Label>
            <TextInput value={form.url} onChange={(v) => set("url", v)} placeholder="https://leetcode.com/problems/..." />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Topic</Label>
              <input
                list="topic-list"
                value={form.topic}
                onChange={(e) => set("topic", e.target.value)}
                placeholder="Arrays"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <datalist id="topic-list">
                {TOPIC_SUGGESTIONS.map((t) => <option key={t} value={t} />)}
              </datalist>
            </div>
            <div>
              <Label>Difficulty</Label>
              <select
                value={form.difficulty}
                onChange={(e) => set("difficulty", e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div>
            <Label>Pattern</Label>
            <TextInput value={form.pattern} onChange={(v) => set("pattern", v)} placeholder="Sliding Window, Hash Map..." />
          </div>

          {!isSolvedForm && (
            <div>
              <Label>Date to Solve</Label>
              <input
                type="date"
                value={form.plannedDate}
                onChange={(e) => set("plannedDate", e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          )}

          {isSolvedForm && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Date Solved</Label>
                  <input
                    type="date"
                    value={form.dateSolved}
                    onChange={(e) => set("dateSolved", e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <Label>Time Taken (min)</Label>
                  <TextInput value={form.timeTaken} onChange={(v) => set("timeTaken", v)} placeholder="25" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <Label>Solved Independently?</Label>
                  <select
                    value={form.solvedIndependently ? "yes" : "no"}
                    onChange={(e) => set("solvedIndependently", e.target.value === "yes")}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                <div>
                  <Label>Confidence (1-5)</Label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => set("confidence", n)}
                        className={`w-8 h-8 rounded-lg border text-sm ${
                          n <= form.confidence
                            ? "bg-amber-500/20 border-amber-500/40 text-amber-400"
                            : "border-slate-800 text-slate-600"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {mode === "edit-solved" && form.nextRevisionDate && (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock size={13} /> Next revision scheduled {fmtNice(form.nextRevisionDate)}
                </div>
              )}
            </>
          )}

          <div>
            <Label>Notes</Label>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={2}
              placeholder="Key insight, mistake to avoid next time..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500 resize-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 p-5 border-t border-slate-800 sticky bottom-0 bg-slate-950">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-400 hover:text-slate-200">Cancel</button>
          <button
            onClick={submit}
            className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
          >
            {mode.startsWith("edit") ? "Save Changes" : "Add Problem"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Label({ children }) {
  return <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-1.5">{children}</div>;
}
function TextInput({ value, onChange, placeholder }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500 placeholder:text-slate-600"
    />
  );
}
