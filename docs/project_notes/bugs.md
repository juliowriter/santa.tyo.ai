# Bugs and lessons

Fixed bugs that taught something reusable. Newest first. Add an entry when a fix carries a lesson for future work.

---

| Date | Bug | Cause | Fix / lesson |
|---|---|---|---|
| 2026-12-15 | Share preview of Portuguese videos showed English title and description | `src/i18n/request.ts` ignored the `locale` that `getTranslations({ locale })` passes to `getRequestConfig`, and crawlers send no `Accept-Language` | Use the explicit locale when given. Lesson: test link previews with a crawler user agent and no language header |
| 2026-12-12 | First play after delivery cut off after a few seconds | The video page swapped our local `<video>` for Bunny's iframe 20 s after load when Bunny became ready, killing playback | Never swap once the local video has played. Lesson: never replace a media element the user may be watching |
| 2026-12-12 | WhatsApp share text showed "?" in place of the emoji | The `wa.me` redirect mangles 4-byte characters | Use `https://api.whatsapp.com/send?text=` and no emoji in the share text |
| 2026-12-12 | Spanish "¡Jo, jo, jo!" laugh came out as 14 s of babble | The TTS model kept talking past a short, unusual text | Text changed to "¡Ho, ho, ho!"; duration guard (`chars × 0.14 + pauses + 2.5 s`) on base builds and name audio. Lesson: always check TTS length against the text |
| 2026-12-12 | Black Santa laugh showed fists; Classic laugh had a waving black-gloved hand | Model generated hands from a wider frame / wave prompt | Black: free 1.5× top crop (`ZOOM`); Classic: re-render with a hands-down prompt and hands in the negative prompt ($0.15) |
| 2026-12-12 | Build output 915 MB | `output: "standalone"` traced `storage/` | Removed standalone; `turbopackIgnore` comment on `process.cwd()` in `storage.ts` |
| 2026-12-12 | Prod certificate request failed (404 on the challenge) | certbot's nginx authenticator did not work with the prod nginx setup | Webroot `/var/www/certbot` + `location /.well-known/acme-challenge/`, then `certbot install --nginx` |
| 2026-12-12 | Could not create the prod database | The shared app DB user has no `CREATE` | Created `santa` and its user on 10.116.0.3 through an SSH hop from 10.116.0.5 |
| 2026-12-12 | `pkill -f` ended the shell running it | The pattern matched the shell's own command line | Stop processes by PID only |
