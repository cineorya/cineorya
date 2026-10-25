# Deployment guide — Cineorya production (VPS + Docker + Caddy)

Целевая инфраструктура: обычный Ubuntu LTS VPS (например Hetzner CX33: 4 vCPU /
8 GB RAM / ~80 GB SSD — но ничего здесь не завязано на Hetzner-специфичный API),
всё приложение в Docker-контейнерах, Caddy как единственная точка входа
(TLS + reverse proxy). PostgreSQL и Redis — тоже в Docker, не публикуются наружу.

Ничего в этом документе не требует root/Node/pnpm напрямую на хосте — всё,
кроме самого Docker Engine, собирается и запускается внутри контейнеров.

---

## 0. Что нужно от вас перед началом

Этот guide доведён до состояния "готово к деплою", но реальный deploy требует
доступа, которого у ассистента нет и не будет:

- Hetzner (или другой) аккаунт и созданный VPS с публичным IPv4 (и, если нужно, IPv6);
- доменное имя и доступ к его DNS;
- SSH-доступ к серверу (или вы выполняете команды сами по шагам ниже).

Как только эти три пункта есть — выполняйте разделы 1–9 по порядку. Каждый
шаг, где ассистент не может подключиться к серверу напрямую, явно помечен
**[ВЫПОЛНИТЬ ВРУЧНУЮ]**.

---

## 1. Создание сервера

Рекомендуемая конфигурация (пример — Hetzner Cloud):

- **Image:** Ubuntu 24.04 LTS (или любой текущий Ubuntu LTS)
- **Type:** CX33 (4 vCPU / 8 GB RAM) или аналог
- **Disk:** ~80 GB SSD/NVMe
- **Firewall:** создать, но правила настроим в разделе 11 — ничего специфичного
  для Hetzner не требуется, deployment scripts работают на любом Ubuntu VPS.

**[ВЫПОЛНИТЬ ВРУЧНУЮ]** Создайте VPS, запишите его публичный IP(v4/v6) и
убедитесь, что у вас есть SSH-доступ (ключ, не пароль, см. раздел 12).

---

## 2. DNS

Для домена (пример: `cineorya.app`) нужны записи:

| Type | Name  | Value           |
|------|-------|-----------------|
| A    | `@`   | `<VPS_IPv4>`    |
| A    | `api` | `<VPS_IPv4>`    |
| AAAA | `@`   | `<VPS_IPv6>` *(только если VPS реально имеет рабочий IPv6)* |
| AAAA | `api` | `<VPS_IPv6>` *(аналогично)* |

Если нужен `www`: добавьте `A www → <VPS_IPv4>` и либо redirect на уровне DNS-провайдера,
либо отдельный Caddy site block (не входит в текущий минимальный `Caddyfile`).

**[ВЫПОЛНИТЬ ВРУЧНУЮ]** Создайте эти записи у вашего DNS-провайдера, затем
проверьте резолвинг (с любой машины, не обязательно с сервера):

```bash
dig +short cineorya.app
dig +short api.cineorya.app
```

Оба должны вернуть IP вашего VPS. Если не возвращают — подождите
распространения DNS (может занять от минут до часов) и повторите, **не
запускайте Caddy до того, как резолвинг заработает** — иначе Let's Encrypt
не сможет пройти HTTP-01 challenge и уйдёт в rate-limit backoff.

---

## 3. Первоначальная настройка сервера

**[ВЫПОЛНИТЬ ВРУЧНУЮ / через SSH]**

```bash
# 1. Обновить пакеты
sudo apt update && sudo apt upgrade -y

# 2. Создать deploy-пользователя (не root для повседневной работы)
sudo adduser deploy
sudo usermod -aG sudo deploy
# скопировать ваш SSH-публичный ключ в ~deploy/.ssh/authorized_keys,
# затем залогиниться как deploy и продолжать от его имени

# 3. Установить Docker Engine (официальный способ, не через apt snap-пакет)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker deploy
# перелогиниться, чтобы группа docker применилась

# 4. Docker Compose plugin уже входит в get-docker.sh — проверить:
docker compose version
```

Node.js/pnpm на хост **не устанавливаются** — всё собирается внутри Docker
multi-stage образов (`apps/api/Dockerfile`, `apps/web/Dockerfile`).

---

## 4. Firewall

### UFW (если используете его на самом сервере)

```bash
sudo ufw allow 22/tcp     # SSH — см. ниже про нестандартный порт
sudo ufw allow 80/tcp     # HTTP (редирект на HTTPS)
sudo ufw allow 443/tcp    # HTTPS
sudo ufw enable
sudo ufw status verbose
```

Если SSH слушает не на 22 (вы сами это настроили) — замените `22/tcp` на
реальный порт. Не предполагайте нестандартный порт без подтверждения —
по умолчанию это 22.

**Явно НЕ открывайте** `3000`, `3001`, `5432`, `6379` — в
`docker-compose.prod.yml` они и не публикуются на хост (см. раздел 5), так
что открытие их в firewall ничего не дало бы, но и не нужно.

### Hetzner Cloud Firewall (альтернатива/дополнение к UFW)

В панели Hetzner: Firewalls → Create Firewall →

- Inbound: `22/tcp` (ваш IP или any), `80/tcp` any, `443/tcp` any
- Остальное — deny by default (так уже работает по умолчанию у Hetzner Firewall)

**[ВЫПОЛНИТЬ ВРУЧНУЮ]** — это делается в Hetzner-панели, ассистент туда
доступа не имеет.

---

## 5. SSH security basics

- Предпочитать SSH-ключи, не пароли.
- Password-авторизацию можно отключить (`PasswordAuthentication no` в
  `/etc/ssh/sshd_config`) **только после того, как вы подтвердили, что
  логин по ключу работает** — иначе рискуете потерять доступ к серверу.
- `root`-логин по SSH можно ограничить (`PermitRootLogin no`), но сначала
  убедитесь, что пользователь `deploy` (раздел 3) работает и имеет `sudo`.
- Не делайте оба изменения одним махом без проверки между ними.

Это всё — ручные правки `sshd_config` на сервере; ассистент не будет
автоматически менять SSH-конфигурацию, поскольку ошибка здесь может отрезать
доступ к серверу.

---

## 6. Клонирование репозитория и `.env.prod`

**[ВЫПОЛНИТЬ ВРУЧНУЮ / через SSH, от имени `deploy`]**

```bash
git clone <URL_РЕПОЗИТОРИЯ> cineorya
cd cineorya

cp .env.prod.example .env.prod
nano .env.prod   # заполнить реальными значениями — см. раздел 7
chmod 600 .env.prod
```

**Никогда не коммитьте `.env.prod`** — он уже в `.gitignore`.

---

## 7. Заполнение `.env.prod`

Полный список переменных и их смысл — в `.env.prod.example`. Кратко:

| Переменная | Значение в production |
|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | новый случайный пароль — **не** dev-пароль |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | см. раздел 8 — сгенерировать новые |
| `TMDB_API_TOKEN` | ваш реальный TMDB v4 Read Access Token |
| `WEB_DOMAIN` / `API_DOMAIN` | бare-домены для Caddy, напр. `cineorya.app` / `api.cineorya.app` |
| `ACME_EMAIL` | email для уведомлений Let's Encrypt |
| `WEB_APP_URL` | **с https://**, напр. `https://cineorya.app` — должен точно совпадать с реальным origin фронтенда (используется в CORS) |
| `NEXT_PUBLIC_API_URL` | **с https://**, напр. `https://api.cineorya.app` — вшивается в браузерный бандл на этапе сборки |
| `SWAGGER_ENABLED` | `false` |

Полный список реально используемых env vars в коде (проверено через grep по
`process.env.*` / `ConfigService.get`): `DATABASE_URL`, `PORT`, `NODE_ENV`,
`SWAGGER_ENABLED`, `WEB_APP_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
`JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `TMDB_API_TOKEN`,
`TMDB_API_BASE_URL`, `REDIS_URL` (backend); `NEXT_PUBLIC_API_URL` (frontend,
единственная `NEXT_PUBLIC_*` переменная в проекте). Email/SMTP-переменных
нет — `MailService` логирует ссылку сброса пароля в stdout (см. README).

---

## 8. Генерация secrets

**Никогда не используйте dev-секреты в production.**

```bash
# JWT secrets — выполнить дважды, для ACCESS и REFRESH по отдельности:
openssl rand -base64 48
```

Вставьте вывод прямо в `.env.prod` (`JWT_ACCESS_SECRET=...`,
`JWT_REFRESH_SECRET=...`) — **не сохраняйте вывод команды больше нигде**
(ни в истории shell при вставке в чат, ни в отдельном файле).

```bash
# Postgres пароль — отдельное случайное значение:
openssl rand -hex 24
```

---

## 9. Сборка и первый запуск

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod up --build -d
```

Это поднимает `postgres` → `redis` → `api` (который выполняет
`prisma migrate deploy`, затем запускает собранный `dist/main.js`) → `web`
→ `caddy` (который автоматически получает TLS-сертификат Let's Encrypt для
`WEB_DOMAIN`/`API_DOMAIN` — для этого DNS из раздела 2 обязателен *до* этого
шага).

Проверить:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
docker compose -f docker-compose.prod.yml --env-file .env.prod logs api | head -30
```

В логах `api` должно быть: `12 migrations found`, затем либо
`No pending migrations to apply` (повторный деплой), либо список
`Applying migration ...` (первый деплой на чистой базе) — **никогда**
`prisma migrate dev`. Также будет видна строка
`[Bootstrap] Cineorya API listening on port 3001`.

Проверить сайты:

```bash
curl -I https://<WEB_DOMAIN>
curl https://<API_DOMAIN>/health
```

### Локальный dry run без реального домена

Если вы хотите протестировать именно этот (с Caddy) compose-файл локально,
без реального DNS/домена — укажите в `.env.prod` `WEB_DOMAIN=localhost` и
`API_DOMAIN=api.localhost`. Caddy распознает non-public имя и выпустит
сертификат через свой **внутренний** CA вместо Let's Encrypt (браузер будет
жаловаться на недоверенный сертификат — это ожидаемо для dry run,
`curl -k` / `curl --insecure` для проверки через терминал). Для настоящего
домена ничего менять не нужно — Let's Encrypt включается автоматически.

---

## 10. Создание первого администратора

Seed-скрипта для admin-аккаунта в проекте нет и не будет (намеренно, из
соображений безопасности — см. README). Процесс:

1. Зарегистрируйте обычный аккаунт через `https://<WEB_DOMAIN>/register`.
2. Повысьте его роль, выполнив скрипт **внутри уже запущенного `api`
   контейнера**:

   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.prod exec api \
     node scripts/promote-admin.js admin@example.com
   ```

   (Скрипт обращается к той же базе через `DATABASE_URL`, уже заданный в
   окружении контейнера — никаких дополнительных credentials передавать не
   нужно.)
3. Пользователю нужно перелогиниться (`/login`) или обновить сессию, чтобы
   получить новый access-токен с ролью `ADMIN`.

Не включайте admin email/пароль в репозиторий или в этот документ.

---

## 11. Деплой обновлений (workflow)

```bash
cd cineorya
./scripts/backup-db.sh                                     # см. раздел 12 — backup перед любым релизом
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod build
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
docker compose -f docker-compose.prod.yml --env-file .env.prod ps     # все healthy?
docker compose -f docker-compose.prod.yml --env-file .env.prod logs api --tail 30   # migrate deploy прошёл?
```

Это **не** zero-downtime (`api`/`web` на секунды перезапускаются) — для
дипломного проекта это осознанно допустимо; Kubernetes/blue-green здесь не
нужны. Последовательность: backup → pull → build → (migrate, автоматически
при старте `api`) → restart → health check — именно в этом порядке, backup
всегда первым.

Volumes (`cineorya_postgres_prod_data`, `cineorya_api_uploads`, `caddy_data`,
`caddy_config`) не затрагиваются `up -d`/`build` — переживают любой обычный
деплой.

---

## 12. Backup / restore базы данных

```bash
./scripts/backup-db.sh
# -> backups/cineorya_YYYYMMDD_HHMMSS.sql (gitignored)
```

Restore (деструктивно — перезаписывает совпадающие строки, требует
подтверждения):

```bash
./scripts/restore-db.sh backups/cineorya_20261025_120000.sql
```

Выполняйте `backup-db.sh` перед любым деплоем, который включает новую
Prisma-миграцию.

---

## 13. Будущий CI/CD (сейчас — не настроено)

GitHub Actions deployment сейчас не добавлен — для push-to-deploy потребуются
ваши SSH-credentials/secrets в GitHub Secrets, что должно быть явным
осознанным решением с вашей стороны, а не автоматическим добавлением.

Когда будете готовы, минимальный workflow выглядит так (псевдо-YAML, не
добавлен в репозиторий):

```yaml
on:
  push:
    branches: [main]
jobs:
  deploy:
    steps:
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.VPS_HOST }}
          username: deploy
          key: ${{ secrets.VPS_SSH_KEY }}
          script: |
            cd cineorya
            ./scripts/backup-db.sh
            git pull
            docker compose -f docker-compose.prod.yml --env-file .env.prod up --build -d
```

До тех пор — manual deploy по разделу 11 полностью достаточен.

---

## 14. Post-deployment checklist

После первого реального деплоя пройти по пунктам:

- [ ] `https://<WEB_DOMAIN>` и `https://<API_DOMAIN>/health` отдают
      доверенный браузером (не self-signed) сертификат.
- [ ] `http://<WEB_DOMAIN>` редиректит на `https://`.
- [ ] Guest: Home, Movies, TV, Search, People.
- [ ] Auth: Register → Login → refresh cookie установлен → reload → сессия
      восстановлена → Logout → refresh больше не работает.
- [ ] User: Rating, Review, Favorite, Watchlist, Profile, Settings.
- [ ] Social: Friends, Activity, Notifications, Reports.
- [ ] Recommendations.
- [ ] Admin: dashboard, users, reviews, titles, reports (через
      только что созданный admin-аккаунт из раздела 10).
- [ ] `GET /docs` и `GET /docs-json` → 404.
- [ ] Порты `5432`/`6379`/`3000`/`3001` недоступны снаружи
      (`curl` с другой машины на `<IP>:5432` и т.д. должен не соединяться).
- [ ] `docker compose ... logs` не содержит secrets/stack traces/повторяющихся
      crash-loop записей.
- [ ] `docker stats` — RAM каждого сервиса в разумных пределах относительно
      лимита VPS (для CX33 с 8 GB этого достаточно с большим запасом).
- [ ] Restart test: `docker compose ... restart` — БД, аватарки, сессии
      переживают restart; Redis переподключается.

Эти проверки выполняются **после** реального деплоя на настоящем сервере —
ассистент не может их выполнить без доступа к серверу/домену.

---

## 15. Известные ограничения текущей архитектуры

- **Avatar uploads** хранятся в Docker volume (`cineorya_api_uploads`) на
  одном сервере — это осознанно допустимо для single-server деплоя. При
  будущем горизонтальном масштабировании (несколько `api`-инстансов/серверов)
  понадобится объектное хранилище (S3-совместимое и т.п.) — S3 сейчас
  намеренно не добавлен, поскольку текущий масштаб (один VPS) не требует его.
- **Zero-downtime deploy** не реализован — короткий restart `api`/`web` во
  время деплоя ожидаем и допустим для текущего масштаба проекта.
- **CI/CD** не настроен — деплой выполняется вручную по разделу 11.
