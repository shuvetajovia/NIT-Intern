# Run the demo on GitHub Codespaces

The source is at https://github.com/shuvetajovia/NIT-Intern.

GitHub Pages is static hosting and cannot execute this Node.js server or its SQLite database. Use Codespaces for a temporary live demo on GitHub. It is a development environment, not always-on production hosting; when the codespace stops or times out, the link stops serving the app. Account usage limits/billing may apply.

1. Open the repository. Choose **Code > Codespaces > Create codespace on main**.
2. In its terminal, run:

```sh
nvm install 24
nvm use 24
npm test
npm start
```

No npm install is needed: the app has no package dependencies.

3. Open the **Ports** tab. Port **3000** should appear; add it if it does not.
4. Right-click port 3000 and choose **Port Visibility > Public** to let reviewers open it.
5. Leave the port's backend protocol at **HTTP**. GitHub supplies an HTTPS public URL.
6. Copy the forwarded URL ending in `app.github.dev` and open it.
7. Log in as `admin`, `production`, `salesmanA`, `salesmanB`, `auditor` or `owner`. All demo accounts use `SnackDemo2026!`.

Keep `npm start` and the codespace running during review. To restart later, reopen the same codespace and run `nvm use 24` then `npm start`. Data is stored in `data/factory.sqlite` in that codespace; it is not committed to GitHub. A different/deleted codespace does not retain that database.

The server automatically uses Codespaces' configured external HTTPS origin for request checks and secure cookies. For another reverse-proxy host, set `PUBLIC_ORIGIN=https://your-public-host` before starting.

For a fresh benchmark recording, stop the server with Ctrl+C and use a new database filename:

```sh
DB_PATH=data/recording-1.sqlite npm start
```

No GitHub Pages configuration or Vercel deployment is needed. Do not select a static Pages deployment for this full-stack application.

Official references:
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace
