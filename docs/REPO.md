
<!-- BACKUP-REPO:BEGIN -->
## Repository & backups

- **GitHub:** https://github.com/juliowriter/santa.tyo.ai (public, branch `main`)
- **Keep it updated:** from `/var/www/santa.tyo.ai` on dev, stage files explicitly (`git add <paths>`, review `git status` first) then `git commit -m "..." && git push`. Never commit `.env` or `storage/` (videos, children's names and audio): both are gitignored.
  Pushes authenticate automatically as root via the stored git credential helper.
  The repo is **public**: never commit tokens, `.env` files, server IPs or customer data.
- **Deploys do not use git:** prod (10.116.0.5) gets code by rsync from dev (`docs/environments/DEPLOYMENT.md`).
- **Database + storage backup:** not set up yet for Santa (see `docs/project_notes/issues.md`).
<!-- BACKUP-REPO:END -->
