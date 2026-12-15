// ============================================================
//  EDIT THIS FILE ON GITHUB TO CHANGE THE LIST'S SETTINGS
// ============================================================
window.LIST_CONFIG = {

  // Your Firebase Realtime Database address (see README.md)
  firebaseUrl: "https://patotiebubba-default-rtdb.europe-west1.firebasedatabase.app/",

  // Title shown at the top of the page
  title: "Our checklist",

  // Name of the list inside the database. Change it only if you want a fresh empty list.
  listName: "ours",

  // Categories, in the order they appear on the page.
  //  - id:    short word, no spaces. Don't change it once tasks use it,
  //           or those tasks move to "Other".
  //  - name:  what the page shows (rename freely)
  //  - emoji: one emoji for the category header
  // To add one, copy a line. To remove one, delete its line.
  categories: [
    { id: "long_dist",      name: "Long distance activities",      emoji: "💌" },
    { id: "watch",      name: "Watch list",      emoji: "🎞️" },
    { id: "visits",      name: "Visits activities",      emoji: "✈️" },
    { id: "future",      name: "For after the long distance",      emoji: "👨‍❤️‍👩" }
  ],
};
