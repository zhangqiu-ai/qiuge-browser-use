# FastAPI 项目 - 部署指南

你可以使用 Docker Compose 将项目部署到远程服务器。

本项目期望你有一个 Traefik 代理来处理与外部世界的通信和 HTTPS 证书。

你可以使用 CI/CD（持续集成和持续部署）系统进行自动部署，已经有使用 GitHub Actions 的配置。

但是你需要先配置几件事情。 🤓

## 准备工作

- 准备好一个可用的远程服务器。
- 配置你的域名的 DNS 记录，使其指向你刚创建的服务器的 IP。
- 为你的域名配置通配符子域名，这样你就可以为不同的服务使用多个子域名，例如 `*.fastapi-project.example.com`。这对于访问不同的组件很有用，比如 `dashboard.fastapi-project.example.com`、`api.fastapi-project.example.com`、`traefik.fastapi-project.example.com`、`adminer.fastapi-project.example.com` 等。同样也适用于 `staging` 环境，如 `dashboard.staging.fastapi-project.example.com`、`adminer.staging.fastapi-project.example.com` 等。
- 在远程服务器上安装和配置 [Docker](https://docs.docker.com/engine/install/)（安装 Docker Engine，而不是 Docker Desktop）。

## 公共 Traefik

我们需要一个 Traefik 代理来处理传入连接和 HTTPS 证书。

以下步骤你只需要执行一次。

### Traefik Docker Compose

- 在远程服务器上创建一个目录来存储你的 Traefik Docker Compose 文件：

```bash
mkdir -p /root/code/traefik-public/
```

将 Traefik Docker Compose 文件复制到你的服务器。你可以在本地终端中运行 `rsync` 命令来完成：

```bash
rsync -a docker-compose.traefik.yml root@your-server.example.com:/root/code/traefik-public/
```

### Traefik 公共网络

这个 Traefik 将需要一个名为 `traefik-public` 的 Docker "公共网络"来与你的环境进行通信。

这样，就可以有一个单独的公共 Traefik 代理来处理与外部世界的通信（HTTP 和 HTTPS），在它后面，你可以有一个或多个具有不同域名的环境，即使它们都在同一个服务器上。

要创建一个名为 `traefik-public` 的 Docker "公共网络"，在你的远程服务器上运行以下命令：

```bash
docker network create traefik-public
```

### Traefik 环境变量

Traefik Docker Compose 文件需要在启动前在你的终端中设置一些环境变量。你可以在远程服务器上运行以下命令来完成。

- 创建 HTTP 基本认证的用户名，例如：

```bash
export USERNAME=admin
```

- 创建一个包含 HTTP 基本认证密码的环境变量，例如：

```bash
export PASSWORD=changethis
```

- 使用 openssl 生成密码的"哈希"版本，并将其存储在环境变量中：

```bash
export HASHED_PASSWORD=$(openssl passwd -apr1 $PASSWORD)
```

要验证哈希密码是否正确，你可以打印它：

```bash
echo $HASHED_PASSWORD
```

- 创建一个包含服务器域名的环境变量，例如：

```bash
export DOMAIN=fastapi-project.example.com
```

- 创建一个包含 Let's Encrypt 邮箱的环境变量，例如：

```bash
export EMAIL=admin@example.com
```

**注意**：你需要设置一个不同的邮箱，`@example.com` 的邮箱不会生效。

### 启动 Traefik Docker Compose

进入你在远程服务器上复制 Traefik Docker Compose 文件的目录：

```bash
cd /root/code/traefik-public/
```

现在环境变量已设置，且 `docker-compose.traefik.yml` 就位，你可以通过运行以下命令启动 Traefik Docker Compose：

```bash
docker compose -f docker-compose.traefik.yml up -d
```

## 部署 FastAPI 项目

现在你已经配置好了 Traefik，你可以使用 Docker Compose 部署你的 FastAPI 项目。

**注意**：你可能想跳到关于使用 GitHub Actions 进行持续部署的部分。

## 环境变量

你需要先设置一些环境变量。

设置 `ENVIRONMENT`，默认为 `local`（用于开发），但当部署到服务器时，你会使用类似 `staging` 或 `production` 的值：

```bash
export ENVIRONMENT=production
```

设置 `DOMAIN`，默认为 `localhost`（用于开发），但部署时你会使用自己的域名，例如：

```bash
export DOMAIN=fastapi-project.example.com
```

你可以设置多个变量，比如：

- `PROJECT_NAME`：项目名称，用于 API 文档和邮件。
- `STACK_NAME`：用于 Docker Compose 标签和项目名称的堆栈名称，这在 `staging`、`production` 等环境中应该不同。你可以使用相同的域名，将点替换为横线，例如 `fastapi-project-example-com` 和 `staging-fastapi-project-example-com`。
- `BACKEND_CORS_ORIGINS`：允许的 CORS 源列表，用逗号分隔。
- `SECRET_KEY`：FastAPI 项目的密钥，用于签署令牌。
- `FIRST_SUPERUSER`：第一个超级用户的邮箱，这个超级用户将是可以创建新用户的用户。
- `FIRST_SUPERUSER_PASSWORD`：第一个超级用户的密码。
- `SMTP_HOST`：用于发送邮件的 SMTP 服务器主机，这来自你的邮件提供商（例如 Mailgun、Sparkpost、Sendgrid 等）。
- `SMTP_USER`：用于发送邮件的 SMTP 服务器用户。
- `SMTP_PASSWORD`：用于发送邮件的 SMTP 服务器密码。
- `EMAILS_FROM_EMAIL`：用于发送邮件的邮箱账户。
- `POSTGRES_SERVER`：PostgreSQL 服务器的主机名。你可以保留默认的 `db`，这由同一个 Docker Compose 提供。除非你使用第三方提供商，否则通常不需要更改此项。
- `POSTGRES_PORT`：PostgreSQL 服务器的端口。你可以保留默认值。除非你使用第三方提供商，否则通常不需要更改此项。
- `POSTGRES_PASSWORD`：Postgres 密码。
- `POSTGRES_USER`：Postgres 用户，你可以保留默认值。
- `POSTGRES_DB`：用于此应用程序的数据库名称。你可以保留默认值 `app`。
- `SENTRY_DSN`：如果你使用 Sentry，其 DSN。

## GitHub Actions 环境变量

有一些仅由 GitHub Actions 使用的环境变量，你可以配置：

- `LATEST_CHANGES`：由 GitHub Action [latest-changes](https://github.com/tiangolo/latest-changes) 使用，根据合并的 PR 自动添加发布说明。它是一个个人访问令牌，详情请阅读文档。
- `SMOKESHOW_AUTH_KEY`：用于使用 [Smokeshow](https://github.com/samuelcolvin/smokeshow) 处理和发布代码覆盖率，按照他们的说明创建一个（免费的）Smokeshow 密钥。

### 生成密钥

`.env` 文件中的一些环境变量默认值为 `changethis`。

你必须用密钥更改它们，要生成密钥可以运行以下命令：

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

复制内容并用作密码/密钥。再次运行该命令以生成另一个安全密钥。

### 使用 Docker Compose 部署

环境变量设置好后，你可以使用 Docker Compose 部署：

```bash
docker compose -f docker-compose.yml up -d
```

对于生产环境，你不会想要 `docker-compose.override.yml` 中的覆盖配置，这就是为什么我们明确指定使用 `docker-compose.yml` 文件。

## 持续部署（CD）

你可以使用 GitHub Actions 自动部署你的项目。 😎

你可以有多个环境部署。

已经配置了两个环境，`staging` 和 `production`。 🚀

### 安装 GitHub Actions Runner

- 在你的远程服务器上，为你的 GitHub Actions 创建一个用户：

```bash
sudo adduser github
```

- 为 `github` 用户添加 Docker 权限：

```bash
sudo usermod -aG docker github
```

- 临时切换到 `github` 用户：

```bash
sudo su - github
```

- 进入 `github` 用户的主目录：

```bash
cd
```

- [按照官方指南安装 GitHub Action 自托管运行器](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/adding-self-hosted-runners#adding-a-self-hosted-runner-to-a-repository)。

- 当被问及标签时，为环境添加一个标签，例如 `production`。你也可以稍后添加标签。

安装后，指南会告诉你运行一个命令来启动运行器。然而，一旦你终止该进程或者你与服务器的本地连接断开，它就会停止。

为了确保它在启动时运行并继续运行，你可以将其安装为服务。要做到这一点，退出 `github` 用户并返回到 `root` 用户：

```bash
exit
```

执行此操作后，你将回到之前的用户。并且你将在属于该用户的之前的目录中。

在能够进入 `github` 用户目录之前，你需要成为 `root` 用户（你可能已经是）：

```bash
sudo su
```

- 作为 `root` 用户，进入 `github` 用户主目录中的 `actions-runner` 目录：

```bash
cd /home/github/actions-runner
```

- 将自托管运行器安装为服务，使用 `github` 用户：

```bash
./svc.sh install github
```

- 启动服务：

```bash
./svc.sh start
```

- 检查服务状态：

```bash
./svc.sh status
```

你可以在官方指南中了解更多信息：[将自托管运行器应用程序配置为服务](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/configuring-the-self-hosted-runner-application-as-a-service)。

### 设置 Secrets

在你的仓库中，为你需要的环境变量配置 secrets，与上面描述的相同，包括 `SECRET_KEY` 等。按照[设置仓库 secrets 的官方 GitHub 指南](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions#creating-secrets-for-a-repository)进行操作。

当前的 Github Actions 工作流程需要这些 secrets：

- `DOMAIN_PRODUCTION`
- `DOMAIN_STAGING`
- `STACK_NAME_PRODUCTION`
- `STACK_NAME_STAGING`
- `EMAILS_FROM_EMAIL`
- `FIRST_SUPERUSER`
- `FIRST_SUPERUSER_PASSWORD`
- `POSTGRES_PASSWORD`
- `SECRET_KEY`
- `LATEST_CHANGES`
- `SMOKESHOW_AUTH_KEY`

## GitHub Action 部署工作流程

在 `.github/workflows` 目录中有 GitHub Action 工作流程，已经配置好用于部署到环境（带有标签的 GitHub Actions 运行器）：

- `staging`：在推送（或合并）到 `master` 分支后。
- `production`：在发布版本后。

如果你需要添加额外的环境，可以使用这些作为起点。

## URL 地址

将 `fastapi-project.example.com` 替换为你的域名。

### 主要 Traefik 仪表板

Traefik UI：`https://traefik.fastapi-project.example.com`

### 生产环境

前端：`https://dashboard.fastapi-project.example.com`

后端 API 文档：`https://api.fastapi-project.example.com/docs`

后端 API 基础 URL：`https://api.fastapi-project.example.com`

Adminer：`https://adminer.fastapi-project.example.com`

### 测试环境

前端：`https://dashboard.staging.fastapi-project.example.com`

后端 API 文档：`https://api.staging.fastapi-project.example.com/docs`

后端 API 基础 URL：`https://api.staging.fastapi-project.example.com`

Adminer：`https://adminer.staging.fastapi-project.example.com`
