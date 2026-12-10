# Desktop icon source

These desktop icons are generated from the existing Mentor brand symbol at
`frontend/landing/public/favicon.svg`. No new brand artwork is introduced.

From `frontend`, regenerate with:

```sh
npm run tauri -- icon landing/public/favicon.svg -o src-tauri/icons
```

Keep the desktop PNG, ICO, ICNS and Windows Store logo files. The command also
generates Android/iOS assets; those remain the mobile task owner's responsibility
and are not included in this desktop change.
