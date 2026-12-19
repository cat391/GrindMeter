import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiCheck,
  FiChevronDown,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiLock,
  FiPlus,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import PropTypes from "prop-types";
import { UserAuth } from "../context/AuthContext";
import { useCategoryContext } from "../context/CategoryContext";
import useTimerEntries from "./useTimerEntries";
import {
  addCategory,
  categoryNameError,
  deleteCategory,
  moveSessions,
  renameCategory,
  setCategoryHidden,
} from "../utils/categoryStore";
import {
  categoryColors,
  formatDuration,
  parseDay,
} from "../utils/timerStats";

const NAME_INPUT =
  "min-w-0 flex-1 border-b border-white/20 bg-transparent py-2 text-sm text-white outline-none transition-colors placeholder:text-white/35 focus:border-customGreen-100";
const ICON_BUTTON =
  "grid h-8 w-8 shrink-0 place-items-center rounded text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40";
const TEXT_BUTTON =
  "rounded px-2 py-1.5 text-white/60 transition-colors hover:text-white disabled:opacity-40";
const SECTION_TITLE =
  "font-mono text-[11px] uppercase tracking-[0.18em] text-white/50";
const NO_CATEGORY = "No Category";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Runs a save, keeping the button busy and showing a message if it fails
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action, failure) => {
    setBusy(true);
    setError("");
    try {
      await action();
      return true;
    } catch (err) {
      console.error(failure, err);
      setError(failure);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

function CategoryRow({
  name,
  color,
  hidden,
  categories,
  onRename,
  onToggleHidden,
  onDelete,
}) {
  const [mode, setMode] = useState("view");
  const [draft, setDraft] = useState(name);
  const { busy, error, setError, run } = useAction();

  const showView = () => {
    setMode("view");
    setDraft(name);
    setError("");
  };

  const submitRename = (event) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (trimmed === name) {
      showView();
      return;
    }
    const nameError = categoryNameError(trimmed, categories, name);
    if (nameError) {
      setError(nameError);
      return;
    }
    run(() => onRename(name, trimmed), "Couldn't rename category");
  };

  const toggleHidden = async () => {
    if (await run(() => onToggleHidden(name, !hidden), "Couldn't update category")) {
      setMode("view");
    }
  };

  return (
    <li className="border-b border-white/[0.07] py-1 last:border-b-0">
      {mode === "edit" ? (
        <form onSubmit={submitRename} className="flex items-center gap-1">
          <input
            autoFocus
            aria-label={`Rename ${name}`}
            value={draft}
            maxLength={60}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              // Escape leaves the rename without closing Settings
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                showView();
              }
            }}
            className={`${NAME_INPUT} mr-2`}
          />
          <button type="submit" aria-label="Save name" disabled={busy} className={`${ICON_BUTTON} text-customGreen-100`}>
            <FiCheck />
          </button>
          <button type="button" aria-label="Cancel rename" disabled={busy} onClick={showView} className={ICON_BUTTON}>
            <FiX />
          </button>
        </form>
      ) : mode === "delete" ? (
        <div className="py-1">
          <p className="text-xs leading-4 text-white/70">
            Delete <span className="text-white">{name}</span>? It leaves this
            list, but its time stays on Profile and you can restore it later.
            {!hidden && " To only keep it out of the timer, hide it instead."}
          </p>
          <div className="mt-2 flex justify-end gap-1 text-xs">
            <button type="button" disabled={busy} onClick={showView} className={TEXT_BUTTON}>
              Cancel
            </button>
            {!hidden && (
              <button
                type="button"
                disabled={busy}
                onClick={toggleHidden}
                className="rounded border border-white/20 px-2 py-1 text-white/80 transition-colors enabled:hover:border-white/40 enabled:hover:text-white disabled:opacity-40"
              >
                Hide instead
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => onDelete(name), "Couldn't delete category")}
              className="rounded border border-red-500/70 px-2 py-1 text-red-400 transition-colors enabled:hover:bg-red-600 enabled:hover:text-white disabled:opacity-40"
            >
              {busy ? "Saving" : "Delete"}
            </button>
          </div>
        </div>
      ) : (
        <div className="group flex items-center gap-2.5">
          <span
            aria-hidden="true"
            style={{ backgroundColor: color }}
            className={`h-2 w-2 shrink-0 rounded-full ${hidden ? "opacity-40" : ""}`}
          />
          <span
            title={name}
            className={`min-w-0 flex-1 truncate py-2 text-sm ${
              hidden ? "text-white/40" : "text-white"
            }`}
          >
            {name}
            {hidden && (
              <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                Hidden
              </span>
            )}
          </span>
          <button
            type="button"
            aria-label={hidden ? `Show ${name} in timer` : `Hide ${name} from timer`}
            title={hidden ? "Show in timer" : "Hide from timer"}
            aria-pressed={hidden}
            disabled={busy}
            onClick={toggleHidden}
            className={ICON_BUTTON}
          >
            {hidden ? <FiEyeOff size={14} /> : <FiEye size={14} />}
          </button>
          <button type="button" aria-label={`Rename ${name}`} title="Rename" onClick={() => setMode("edit")} className={ICON_BUTTON}>
            <FiEdit2 size={14} />
          </button>
          <button
            type="button"
            aria-label={`Delete ${name}`}
            title="Delete"
            onClick={() => setMode("delete")}
            className={`${ICON_BUTTON} hover:text-red-400`}
          >
            <FiTrash2 size={14} />
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="pb-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </li>
  );
}

CategoryRow.propTypes = {
  name: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  hidden: PropTypes.bool.isRequired,
  categories: PropTypes.arrayOf(PropTypes.string).isRequired,
  onRename: PropTypes.func.isRequired,
  onToggleHidden: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

function DeletedRow({ name, seconds, onRestore }) {
  const { busy, error, run } = useAction();
  return (
    <li className="border-b border-white/[0.07] py-1 last:border-b-0">
      <div className="flex items-center gap-2.5">
        <span title={name} className="min-w-0 flex-1 truncate py-2 text-sm text-white/60">
          {name}
        </span>
        <span className="font-mono text-xs text-white/40">
          {formatDuration(seconds)}
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => onRestore(name), "Couldn't restore category")}
          className="rounded px-2 py-1.5 text-xs text-customGreen-100 transition-opacity hover:opacity-70 disabled:opacity-40"
        >
          {busy ? "Restoring" : "Restore"}
        </button>
      </div>
      {error && (
        <p role="alert" className="pb-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </li>
  );
}

DeletedRow.propTypes = {
  name: PropTypes.string.isRequired,
  seconds: PropTypes.number.isRequired,
  onRestore: PropTypes.func.isRequired,
};

const formatEntryDay = (day) =>
  parseDay(day).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

// Puts No Category days back into a category, for time that lost its name
function MoveTime({ entries, names, onMove }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState([]);
  const [target, setTarget] = useState("");
  const { busy, error, run } = useAction();
  const [moved, setMoved] = useState("");

  const days = entries
    .filter((entry) => entry.category === NO_CATEGORY && entry.seconds > 0)
    .sort((a, b) => b.date.localeCompare(a.date) || b.seconds - a.seconds);
  const dayCounts = days.reduce(
    (counts, { date }) => counts.set(date, (counts.get(date) || 0) + 1),
    new Map()
  );
  const chosen = selected.filter((id) => days.some((day) => day.id === id));
  const destination = names.includes(target) ? target : "";

  const toggle = (id) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );

  const submit = async (event) => {
    event.preventDefault();
    if (!destination || chosen.length === 0) return;
    const count = chosen.length;
    if (await run(() => onMove(chosen, destination), "Couldn't move time")) {
      setSelected([]);
      setMoved(`Moved ${plural(count, "day")} to ${destination}`);
    }
  };

  if (days.length === 0 || names.length === 0) return null;

  return (
    <section className="mt-6 border-t border-white/[0.07] pt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex w-full items-center justify-between ${SECTION_TITLE} transition-colors hover:text-white`}
      >
        Move No Category time
        <FiChevronDown
          aria-hidden="true"
          size={14}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <form onSubmit={submit} className="mt-3">
          <p className="text-xs leading-4 text-white/50">
            Choose days to move into a category. A split day has two separate
            No Category totals, so one of them likely came from a category that
            was deleted.
          </p>
          <ul aria-label="No Category days" className="quiet-scrollbar mt-3 max-h-48 overflow-y-auto pr-1">
            {days.map(({ id, date, seconds }) => (
              <li key={id}>
                <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={chosen.includes(id)}
                    disabled={busy}
                    onChange={() => toggle(id)}
                    className="h-3.5 w-3.5 shrink-0 accent-customGreen-100"
                  />
                  <span className="min-w-0 flex-1 truncate text-white/80">
                    {formatEntryDay(date)}
                    {dayCounts.get(date) > 1 && (
                      <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                        Split day
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-xs text-white/50">
                    {formatDuration(seconds)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-2">
            <select
              aria-label="Move to category"
              value={destination}
              disabled={busy}
              onChange={(event) => {
                setTarget(event.target.value);
                setMoved("");
              }}
              className="min-w-0 flex-1 rounded border border-white/15 bg-customBlack-100 px-2 py-1.5 text-xs text-white outline-none [color-scheme:dark] focus:border-white/40"
            >
              <option value="">Move to…</option>
              {names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy || !destination || chosen.length === 0}
              className="shrink-0 rounded border border-customGreen-100/70 px-2.5 py-1.5 text-xs text-customGreen-100 transition-colors enabled:hover:bg-customGreen-100 enabled:hover:text-customBlack-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? "Moving" : `Move ${plural(chosen.length, "day")}`}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-xs text-red-400">
              {error}
            </p>
          )}
          {moved && !error && (
            <p role="status" className="mt-2 text-xs text-customGreen-100">
              {moved}
            </p>
          )}
        </form>
      )}
    </section>
  );
}

MoveTime.propTypes = {
  entries: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      date: PropTypes.string.isRequired,
      category: PropTypes.string.isRequired,
      seconds: PropTypes.number.isRequired,
    })
  ).isRequired,
  names: PropTypes.arrayOf(PropTypes.string).isRequired,
  onMove: PropTypes.func.isRequired,
};

export default function CategoryManager({ onNavigate }) {
  const { user } = UserAuth();
  const { categories, hiddenCategories, currentCategory, setCurrentCategory } =
    useCategoryContext();
  const { entries } = useTimerEntries(user?.email);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  if (!user) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <FiLock aria-hidden="true" className="text-white/40" size={20} />
        <p className="text-sm text-white/70">
          Sign in to organize your time by category.
        </p>
        <Link
          to="/profile"
          onClick={onNavigate}
          className="text-sm text-customGreen-100 transition-opacity hover:opacity-70"
        >
          Go to Profile
        </Link>
      </div>
    );
  }

  const names = categories.filter((name) => name !== "None");
  const colors = categoryColors([], categories);
  // A deleted category is any name that still has time saved under it
  const deletedTotals = new Map();
  entries.forEach(({ category, seconds }) => {
    if (category === NO_CATEGORY || categories.includes(category)) return;
    deletedTotals.set(category, (deletedTotals.get(category) || 0) + seconds);
  });
  const deleted = [...deletedTotals].sort(([a], [b]) => a.localeCompare(b));

  const handleAdd = async (event) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    const nameError = categoryNameError(trimmed, categories);
    if (nameError) {
      setError(nameError);
      return;
    }
    setAdding(true);
    setError("");
    try {
      await addCategory(user.email, trimmed);
      setDraft("");
    } catch (err) {
      console.error("Couldn't add category", err);
      setError("Couldn't add category");
    } finally {
      setAdding(false);
    }
  };

  const handleRename = async (currentName, newName) => {
    await renameCategory(user.email, currentName, newName);
    if (currentCategory === currentName) setCurrentCategory(newName);
  };

  const handleDelete = async (name) => {
    await deleteCategory(user.email, name);
    if (currentCategory === name) setCurrentCategory("None");
  };

  const handleToggleHidden = (name, hidden) =>
    setCategoryHidden(user.email, name, hidden);

  const handleRestore = (name) => addCategory(user.email, name);

  const handleMove = (sessionIds, toCategory) =>
    moveSessions(user.email, sessionIds, toCategory);

  return (
    <div>
      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <input
          aria-label="New category"
          placeholder="New category"
          value={draft}
          maxLength={60}
          disabled={adding}
          autoComplete="off"
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
          }}
          className={NAME_INPUT}
        />
        <button
          type="submit"
          aria-label="Add category"
          disabled={adding || !draft.trim()}
          className={`${ICON_BUTTON} enabled:text-customGreen-100`}
        >
          <FiPlus size={18} />
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-400">
          {error}
        </p>
      )}

      {names.length === 0 ? (
        <p className="mt-6 text-sm text-white/50">No categories yet.</p>
      ) : (
        <>
          <p className="mt-3 text-xs leading-4 text-white/50">
            Hide a category to keep it out of the timer&apos;s list. Its time
            stays on Profile.
          </p>
          <ul aria-label="Your categories" className="mt-2">
            {names.map((name) => (
              <CategoryRow
                key={name}
                name={name}
                color={colors.get(name)}
                hidden={hiddenCategories.includes(name)}
                categories={categories}
                onRename={handleRename}
                onToggleHidden={handleToggleHidden}
                onDelete={handleDelete}
              />
            ))}
          </ul>
        </>
      )}

      {deleted.length > 0 && (
        <section className="mt-6 border-t border-white/[0.07] pt-4">
          <h3 className={SECTION_TITLE}>Deleted</h3>
          <ul aria-label="Deleted categories" className="mt-2">
            {deleted.map(([name, seconds]) => (
              <DeletedRow
                key={name}
                name={name}
                seconds={seconds}
                onRestore={handleRestore}
              />
            ))}
          </ul>
        </section>
      )}

      <MoveTime entries={entries} names={names} onMove={handleMove} />
    </div>
  );
}

CategoryManager.propTypes = {
  onNavigate: PropTypes.func.isRequired,
};
