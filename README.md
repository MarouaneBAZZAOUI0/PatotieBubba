# Our list

A shared checklist for two. Both of you can add, tick and change things. Nobody needs an account to use it.

## Files

```
config.js                      ← the one you'll edit: title, categories, database address
index.html                     ← page layout: which components show, in what order
style.css                      ← colours and look shared by the whole page
app.js                         ← shared code: database, copy, messages, starting components
components/
  jar/
    jar.js                     ← Our jar: post-it notes to each other
    jar.css                    ← its look (post-it colours at the top)
  checklist/
    checklist.js               ← the checklist
    checklist.css              ← its look
README.md                      ← this guide
```

Keep this exact folder structure in the repository.

### Adding a component later
1. Put its files in `components/NAME/` (`NAME.js` and `NAME.css`).
2. In `index.html`, add `<section data-component="NAME"></section>` where it should appear,
   its `<link rel="stylesheet" href="components/NAME/NAME.css">` in the head,
   and its `<script src="components/NAME/NAME.js"></script>` at the bottom.

## Change the categories

Open `config.js` on GitHub, click the pencil icon, edit the `categories` lines, then click **Commit changes**. The site updates within a minute or two.

- Rename a category: change its `name` or `emoji`.
- Add one: copy a line and give it a new `id`.
- Remove one: delete its line. Any tasks still in it move to "Other".
- Don't change an `id` once tasks use it.

## One-time setup

### 1. Put the site on GitHub Pages
1. Create a free GitHub account and a new **public** repository (for example `our-list`).
2. Click **Add file → Upload files** and drag in all the files and the `components` folder together, so the folder structure is kept.
3. Go to **Settings → Pages**. Under "Branch" choose `main` and `/ (root)`, then press **Save**.
4. After about a minute your link appears there: `https://YOUR-NAME.github.io/our-list/`.

### 2. Create the free database (Firebase)
1. Go to https://console.firebase.google.com and create a project. You can turn off Analytics.
2. Open **Build → Realtime Database → Create database** and choose **Start in locked mode**.
3. Open the **Rules** tab, replace everything with this, then press **Publish**:
   ```json
   {
     "rules": {
       "lists": {
         "$list": { ".read": true, ".write": true }
       }
     }
   }
   ```
4. On the **Data** tab, copy the address at the top. It looks like
   `https://our-list-1234-default-rtdb.firebaseio.com`.

### 3. Connect them
Edit `config.js` on GitHub and paste the address between the quotes:
```js
firebaseUrl: "https://our-list-1234-default-rtdb.firebaseio.com",
```
Commit, wait a minute, open your link and tap **Copy link** to send it to her.

Until step 3 is done, the list is saved only in the browser you're using.
