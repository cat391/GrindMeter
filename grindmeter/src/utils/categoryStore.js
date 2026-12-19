import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocsFromServer,
  increment,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import db from "../firebase-config";

const RESERVED_NAMES = ["none", "all data", "no category"];
const BATCH_LIMIT = 500;

// Returns a message when a name can't be used, or an empty string when it can
export function categoryNameError(name, categories, currentName = "") {
  const normalized = name.toLowerCase();
  if (!normalized) return "Enter a name";
  const taken =
    RESERVED_NAMES.includes(normalized) ||
    categories.some(
      (category) =>
        category.toLowerCase() === normalized &&
        category.toLowerCase() !== currentName.toLowerCase()
    );
  return taken ? "Category already exists" : "";
}

// Only call once the server has confirmed this account has no category record
export async function createUserRecords(userEmail) {
  await addDoc(collection(db, "categories"), {
    userEmail,
    categories: ["None"],
  });
  await setDoc(doc(db, "timerData", userEmail), { userEmail }, { merge: true });
}

// These read from the server because an offline read can be empty or partial,
// which would make a rename or delete skip saved time.
async function categoriesDocument(userEmail) {
  const snapshot = await getDocsFromServer(
    query(collection(db, "categories"), where("userEmail", "==", userEmail))
  );
  if (snapshot.empty) throw new Error("No categories found for this account");
  return snapshot.docs[0];
}

// Moves session history first and saves the name lists in the last batch, so
// a failure leaves the old category in place and the action can be retried.
async function moveSessionsAndSaveNames(
  userEmail,
  categoriesRef,
  names,
  fromCategory,
  toCategory
) {
  const sessions = await getDocsFromServer(
    query(
      collection(db, `timerData/${userEmail}/timerUse`),
      where("category", "==", fromCategory)
    )
  );
  const updates = [
    ...sessions.docs.map((session) => [session.ref, { category: toCategory }]),
    [categoriesRef, names],
  ];
  for (let start = 0; start < updates.length; start += BATCH_LIMIT) {
    const batch = writeBatch(db);
    updates
      .slice(start, start + BATCH_LIMIT)
      .forEach(([ref, data]) => batch.update(ref, data));
    await batch.commit();
  }
}

// Adding a name that still has time in history brings that time back with it
export async function addCategory(userEmail, name) {
  const document = await categoriesDocument(userEmail);
  await updateDoc(document.ref, { categories: arrayUnion(name) });
}

export async function renameCategory(userEmail, currentName, newName) {
  const document = await categoriesDocument(userEmail);
  const { categories: saved, hidden = [] } = document.data();
  if (!saved.includes(currentName)) throw new Error("Category not found");
  const rename = (name) => (name === currentName ? newName : name);
  await moveSessionsAndSaveNames(
    userEmail,
    document.ref,
    { categories: saved.map(rename), hidden: hidden.map(rename) },
    currentName,
    newName
  );
}

// Hidden categories stay in Settings and history but leave the timer's list
export async function setCategoryHidden(userEmail, name, hidden) {
  const document = await categoriesDocument(userEmail);
  await updateDoc(document.ref, {
    hidden: hidden ? arrayUnion(name) : arrayRemove(name),
  });
}

// Removes the name only. Its saved time keeps the name, so the category can be
// restored later; erasing time is a separate action on Profile.
export async function deleteCategory(userEmail, name) {
  const document = await categoriesDocument(userEmail);
  await updateDoc(document.ref, {
    categories: arrayRemove(name),
    hidden: arrayRemove(name),
  });
}

// Moves chosen day totals into a category. A day that category already has is
// merged into it, so each category keeps one total per day.
export async function moveSessions(userEmail, sessionIds, toCategory) {
  const { docs } = await getDocsFromServer(
    collection(db, `timerData/${userEmail}/timerUse`)
  );
  const targetByDate = new Map(
    docs
      .filter((session) => session.data().category === toCategory)
      .map((session) => [session.data().date, session])
  );
  const moves = docs
    .filter((session) => sessionIds.includes(session.id))
    .map((session) => {
      const { date, duration } = session.data();
      const target = targetByDate.get(date);
      if (target) {
        return (batch) => {
          batch.update(target.ref, { duration: increment(Number(duration) || 0) });
          batch.delete(session.ref);
        };
      }
      targetByDate.set(date, session);
      return (batch) => batch.update(session.ref, { category: toCategory });
    });
  // Each move writes at most twice, and its writes stay in one batch
  for (let start = 0; start < moves.length; start += BATCH_LIMIT / 2) {
    const batch = writeBatch(db);
    moves.slice(start, start + BATCH_LIMIT / 2).forEach((move) => move(batch));
    await batch.commit();
  }
}
