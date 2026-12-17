// npm run reset            -> deletes ALL attendees and event notes
// npm run reset -- --demo  -> deletes only the demo attendees from `npm run seed`
import { deleteAll, deleteWhere } from "../lib/store.js";

if (process.argv.includes("--demo")) {
  await deleteWhere((m) => m.demo === true);
  console.log("Demo attendees deleted. Real attendees and event notes are untouched.");
} else {
  await deleteAll();
  console.log("Everything in the room was deleted. Run `npm run setup` to load the event notes again.");
}
