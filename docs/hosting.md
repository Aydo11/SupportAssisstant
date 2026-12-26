# Putting Pathway on its own server

This guide moves Pathway from Render's free plan to a small server of your own in London. When you finish you will have:

- your own web address with the padlock (HTTPS), so iPhones let staff use the microphone and add Pathway to the Home Screen;
- records that stay put when you update. Render's free plan wipes them on every update;
- a locked backup every night. Copies are kept on the server for 14 days and also kept with a second company in the UK.

You do not need to be a developer. You will copy and paste some commands. Each step says what you should see.

**Fictional data only.** Until the checks at the end are done, do not put any real tenant's details in Pathway.

The files this guide uses are in the `deploy` folder:

| File | What it does |
|---|---|
| `setup.sh` | Sets up a new server in one go |
| `Caddyfile` | Gets the padlock certificate and passes visits to Pathway |
| `pathway.service` | Keeps Pathway running. It restarts Pathway after a crash and starts it when the server boots |
| `pathway.env.example` | Your settings: the AI key and where the backups go |
| `backup.sh`, `pathway-backup.timer` | Makes the nightly backup |
| `restore.sh` | Puts records back from a backup |
| `update.sh` | Updates Pathway with one command |

---

## 1. Decide three things first

1. **Which company runs the server.** Pick one of these:
   - **DigitalOcean**: choose a "Droplet" in the **London (LON1)** region, Ubuntu 24.04, Basic, **4 GB memory / 2 CPUs**.
   - **Amazon Lightsail**: choose the **London (eu-west-2)** region, Linux "OS only", Ubuntu 24.04, the **4 GB** plan.

   Either is fine. 4 GB leaves room for the tests that run during every update.
2. **The web address.** Pick something like `pathway.valorhousing.org.uk`. You need a domain name that you own, or the person who runs your website can add it for you.
3. **Where the off-site backups go.** This should be a different company from the server company, in the UK. If the server company has a problem, your backups are still safe. A good choice is **Amazon S3 in London (eu-west-2)**. Any "S3-compatible" storage in the UK works too.

## 2. Make the server

On the company's website, make the server with the settings from step 1.

- For logging in, choose **SSH key**. This is a key file on your PC, so there is no password for anyone to guess. To make one, open **PowerShell** on your PC and type:

  ```powershell
  ssh-keygen -t ed25519
  ```

  Press **Enter** to accept the suggested file name, then choose a passphrase. If it says the file already exists, answer **n**: you already have a key. Then copy the public half, ready to paste into the website:

  ```powershell
  Get-Content $HOME\.ssh\id_ed25519.pub | Set-Clipboard
  ```

  Only ever share the file that ends in `.pub`. If you can only choose a password, make it long and keep it in your password manager.
- Write down the server's **IP address**. It looks like `203.0.113.25`.

## 3. Point your web address at the server

Go to the company where your domain name is managed. Add a DNS record:

| Type | Name | Value |
|---|---|---|
| A | `pathway` (the first part of your web address) | the server's IP address |

It can take from a few minutes up to a few hours to start working. To check, open **PowerShell** on your PC and type:

```powershell
Resolve-DnsName pathway.your-domain.org.uk
```

When it shows the server's IP address, carry on.

## 4. Run the setup

1. Open **PowerShell** on your PC and go to your Pathway folder. Copy the setup file onto the server. Change the IP address to your own:

   ```powershell
   scp deploy\setup.sh root@203.0.113.25:
   ```

   On Lightsail, use `ubuntu@` instead of `root@`.
2. Log in to the server:

   ```powershell
   ssh root@203.0.113.25
   ```

3. Become the admin user, then run the setup with your web address:

   ```bash
   sudo -i
   bash ~/setup.sh pathway.your-domain.org.uk
   ```

   On Lightsail the file is in `/home/ubuntu/`, so type: `bash /home/ubuntu/setup.sh pathway.your-domain.org.uk`

The setup stops twice to ask you to do something:

- **"Add this key on GitHub."** It shows a line that starts with `ssh-ed25519`. On GitHub, open the Pathway repository and go to **Settings > Deploy keys > Add deploy key**. Paste the line. Leave **Allow write access** switched **off**. Then press Enter on the server.
- **"YOUR BACKUP KEY."** It shows a block of text that starts with `-----BEGIN PRIVATE KEY-----` and ends with `-----END PRIVATE KEY-----`. Copy **all of it**, including those two lines, into a secure note in your password manager. Then press Enter.
  - This is the only key that can open your backups. It is **not** kept on the server, so a thief who gets into the server still cannot read the backups.
  - If you lose this key, nobody can open the backups. Keep a second copy somewhere safe too.

The setup ends with `Done.`. It is safe to run it again: it skips what is already done.

## 5. Add the AI key

On the server, type:

```bash
nano /etc/pathway/pathway.env
```

After `ANTHROPIC_API_KEY=`, paste your Claude API key. Press **Ctrl+O** and then **Enter** to save, and **Ctrl+X** to close. Then type:

```bash
systemctl restart pathway
```

Only the admin user can read this file. Never put the key anywhere else: not in GitHub, not in an email.

## 6. Check the padlock (HTTPS)

1. On your PC, open `https://pathway.your-domain.org.uk`. You should see the Pathway sign-in page, with a padlock next to the address.
2. Open `https://pathway.your-domain.org.uk/healthz`. It should say **ok**. That means Pathway is running and its records can be read.
3. To find the demo sign-ins, type this on the server:

   ```bash
   journalctl -u pathway | grep -A8 "Demo sign-ins" | tail -8
   ```

   There is one username and password for each role. They change every time Pathway restarts, unless that person set their own password.

If there is no padlock, check step 3 again. The certificate can only be fetched once the web address points at the server. To see what went wrong, type `journalctl -u caddy -n 30`.

## 7. Set up the off-site backup copy

Each night, the backup is copied to your storage bucket in the UK. Using Amazon S3 as the example:

1. In the Amazon (AWS) console, make an **S3 bucket** in **Europe (London) eu-west-2**. Call it something like `valor-pathway-backups`. Leave **Block all public access** switched on.
2. In the bucket, add a **Lifecycle rule** that deletes files after **30 days**. That way old backups clear themselves out.
3. In **IAM**, make a user just for backups. Give it permission to **add and list files in this one bucket only**, and **not to delete**. Make an **access key** for it.
4. On the server, type this as one line, with your own key, secret and bucket name:

   ```bash
   rclone config create offsite s3 provider AWS access_key_id YOUR_KEY_ID secret_access_key YOUR_SECRET region eu-west-2 location_constraint eu-west-2 no_check_bucket true
   ```

5. Open the settings file again with `nano /etc/pathway/pathway.env`. Set:

   ```
   BACKUP_OFFSITE=offsite:valor-pathway-backups
   ```

6. Make a backup now, to test it:

   ```bash
   pathway-backup
   ```

   You should see `Backup made: ...` and then `Copied off-site to ...`.

## 8. Check the backups are working (do this every week)

| Check | Type this on the server | What you should see |
|---|---|---|
| When the next backup runs | `systemctl list-timers pathway-backup` | a time tonight |
| Did last night's backup work? | `journalctl -u pathway-backup -n 5` | `Backup made` and `Copied off-site`, no `WARNING` or `failed` |
| The copies on the server | `ls -lh /var/backups/pathway` | up to 14 files, one for each night |
| The copies in the bucket | `rclone ls offsite:valor-pathway-backups` | the same names |

The backup is made in a safe way while Pathway keeps running. It makes a proper copy of the database (SQLite's own backup method), checks the copy, then packs it with every uploaded file and locks it with your backup key.

## 9. Put records back from a backup (restore)

Only do this if the records are lost or damaged, or when you practise (see below).

1. Pick a backup. To use one from the bucket, copy it to the server first:

   ```bash
   rclone copy offsite:valor-pathway-backups/pathway-2026-12-20-0231.backup /root/
   ```

2. Put your backup key on the server for a moment. Type `nano /root/backup-key.pem`, paste the whole key from your password manager, then save and close.
3. Restore:

   ```bash
   pathway-restore /root/pathway-2026-12-20-0231.backup /root/backup-key.pem
   ```

   It unpacks and checks the backup first. If the key is wrong, or the file is damaged, it stops and changes nothing. If all is well, it stops Pathway for a moment, moves the current records aside, puts the restored ones in and starts Pathway again.
4. **Take the key off the server straight away:**

   ```bash
   shred -u /root/backup-key.pem
   ```

5. Check Pathway looks right. The old records are kept in a folder called `/var/lib/pathway.before-restore-...`. Once you are happy, you can delete that folder.

**Practise this every 3 months**, on a spare server or a quiet evening. A backup is only proven when you have restored it.

## 10. Update Pathway

When there is a new version on GitHub, type this on the server:

```bash
pathway-update
```

It gets the new version and runs every test (this takes a few minutes), while the old version keeps running.

- If any test fails, nothing changes. Staff keep using the old version.
- If the new version will not start, the old version is put back by itself.
- Your records are never touched by an update.

## 11. Rough monthly cost

| What | Roughly |
|---|---|
| Server, 4 GB, London (DigitalOcean or Lightsail) | £19 to £25 |
| Off-site backup storage (a few GB in London) | under £1 |
| Domain name (if you need a new one) | about £1 (£10 to £15 a year) |
| Claude API | depends on use; see the AI costs page in Pathway |
| **Total, not counting AI** | **about £20 to £27 a month** |

Prices change, so check them on the company's website before you sign up. Some companies also charge VAT on top.

## 12. Before any real tenant data goes in

This server is safer than Render's free plan, but it is not yet enough for real people's records. First:

1. **DPIA (Data Protection Impact Assessment)**, signed off by your Data Protection Officer. It must cover where the server and the backups are, who can get in, and how long records are kept.
2. **Cyber Essentials** (ideally **Cyber Essentials Plus**). This is the UK government's basic security check, and many councils and housing providers ask for it.
3. **A UK data processing agreement with the AI provider**, covering where the data is processed, that it is not used for training, and how long it is kept. Do the same with the server company and the backup storage company (their standard data processing agreements under UK GDPR).
4. **Start empty, for real.** A real Pathway never shares a data folder with the demo, so it will not start on the demo's records. Stop Pathway (`sudo systemctl stop pathway`), move the demo's folder aside (`sudo mv /var/lib/pathway /var/lib/pathway-demo && sudo mkdir /var/lib/pathway && sudo chown pathway: /var/lib/pathway`), take `--demo` out of `PATHWAY_ARGS` in `/etc/pathway/pathway.env`, and start it again (`sudo systemctl start pathway`). It starts with no tenants, properties or staff, and prints a one-time setup code: `journalctl -u pathway | grep "setup code"`. Open Pathway, choose **Set up Pathway**, make yourself the first admin, then give each person their own account on the Staff page. Turn on two-step sign-in for the server company, GitHub and AWS accounts.
5. **Pathway's own two-step sign-in is off by default.** To turn it on for everyone at once, sign in as an admin, open **Settings → Two-step sign-in**, choose "Required for managers and admins" (or "Required for everyone") and press **Save**.
6. Each person then sets it up at their next sign-in: they scan a QR code with Microsoft Authenticator or Google Authenticator, type a code, and print or save their 10 backup codes.
7. The setup script puts a `PATHWAY_KEY` in `/etc/pathway/pathway.env`; it locks the two-step keys. Keep a copy somewhere safe with your backup private key: without it, a restored Pathway can't check two-step codes and an admin must reset everyone's.
5. **Agree who looks after it.** Someone has to check the backups every week (step 8), practise a restore every 3 months (step 9) and run updates.
