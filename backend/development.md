# FastAPI 项目 - 开发指南

## Docker Compose

- 使用 Docker Compose 启动本地开发环境：

```bash
docker compose watch
```

**注意：docker compose 文件中前端和后端已注释，所以这俩容器不会启动，推荐[本地开发](#本地开发)**

- 现在你可以打开浏览器，访问以下 URL：

前端（使用 Docker 构建，基于路径处理路由）：<http://localhost:5173>

后端（基于 OpenAPI 的 JSON Web API）：<http://localhost:8000>

自动交互式文档（基于 OpenAPI 后端的 Swagger UI）：<http://localhost:8000/docs>

Adminer（数据库 Web 管理工具）：<http://localhost:8080>

Traefik UI（查看代理如何处理路由）：<http://localhost:8090>

**注意**：首次启动开发环境时，可能需要等待一分钟才能准备就绪。这期间后端会等待数据库准备完成并进行配置。你可以通过查看日志来监控进度。

要查看日志，请在另一个终端中运行：

```bash
docker compose logs
```

要查看特定服务的日志，添加服务名称即可，例如：

```bash
docker compose logs backend
```

## 本地开发 {#本地开发}

Docker Compose 文件配置使得每个服务都可以在 `localhost` 的不同端口上访问。

对于后端和前端，它们使用与本地开发服务器相同的端口，因此后端在 `http://localhost:8000`，前端在 `http://localhost:5173`。

这样，你可以关闭 Docker Compose 中的某个服务，启动其本地开发服务，一切仍然可以正常工作，因为它们都使用相同的端口。

例如，你可以在 Docker Compose 中停止 `frontend` 服务，在另一个终端中运行：

```bash
docker compose stop frontend
```

然后启动本地前端开发服务器：

```bash
cd frontend
npm run dev
```

或者你可以停止 `backend` Docker Compose 服务：

```bash
docker compose stop backend
```

然后运行后端的本地开发服务器：

```bash
cd backend
fastapi dev app/main.py
```

## 停止所有容器服务

```bash
# 根目录执行
docker compose stop
```

---

**---以下内容可以暂时忽略---**

## 在 `localhost.tiangolo.com` 上使用 Docker Compose

当你启动 Docker Compose 环境时，默认使用 `localhost`，每个服务（后端、前端、adminer 等）使用不同的端口。

当你部署到生产环境（或测试环境）时，每个服务将部署在不同的子域名下，例如后端使用 `api.example.com`，前端使用 `dashboard.example.com`。

在[部署指南](deployment.md)中，你可以了解到已配置的代理 Traefik。它负责根据子域名将流量传输到各个服务。

如果你想在本地测试这一切是否正常工作，可以编辑本地 `.env` 文件，修改：

```dotenv
DOMAIN=localhost.tiangolo.com
```

Docker Compose 文件将使用这个设置来配置服务的基本域名。

Traefik 将使用此配置将 `api.localhost.tiangolo.com` 的流量传输到后端，将 `dashboard.localhost.tiangolo.com` 的流量传输到前端。

域名 `localhost.tiangolo.com` 是一个特殊域名，它（及其所有子域名）被配置为指向 `127.0.0.1`。这样你就可以在本地开发中使用它。

更新后，重新运行：

```bash
docker compose watch
```

在部署时（例如在生产环境中），主要的 Traefik 配置在 Docker Compose 文件之外。对于本地开发，在 `docker-compose.override.yml` 中包含了一个 Traefik，仅用于让你测试域名是否按预期工作，例如使用 `api.localhost.tiangolo.com` 和 `dashboard.localhost.tiangolo.com`。

## Docker Compose 文件和环境变量

有一个主要的 `docker-compose.yml` 文件，包含适用于整个环境的所有配置，它会被 `docker compose` 自动使用。

还有一个 `docker-compose.override.yml` 文件，包含用于开发的覆盖配置，例如将源代码挂载为卷。它会被 `docker compose` 自动用于覆盖 `docker-compose.yml` 的配置。

这些 Docker Compose 文件使用 `.env` 文件中的配置，这些配置会作为环境变量注入到容器中。

它们还使用一些额外的配置，这些配置来自在调用 `docker compose` 命令之前在脚本中设置的环境变量。

更改变量后，确保重启环境：

```bash
docker compose watch
```

## .env 文件

`.env` 文件包含所有配置、生成的密钥和密码等。

根据你的工作流程，你可能想要将其从 Git 中排除，例如如果你的项目是公开的。在这种情况下，你需要确保为 CI 工具设置一种方式，在构建或部署项目时获取这些配置。

一种方法是将每个环境变量添加到你的 CI/CD 系统中，并更新 `docker-compose.yml` 文件以直接读取特定的环境变量，而不是读取 `.env` 文件。

## 预提交和代码检查

我们使用一个名为 [pre-commit](https://pre-commit.com/) 的工具进行代码检查和格式化。

当你安装它后，它会在 git 提交之前运行。这样可以确保代码在提交之前保持一致性和格式化。

你可以在项目根目录找到一个包含配置的 `.pre-commit-config.yaml` 文件。

### 安装 pre-commit 以自动运行

`pre-commit` 已经是项目依赖的一部分，但如果你愿意，也可以按照[官方 pre-commit 文档](https://pre-commit.com/)全局安装它。

安装并可使用 `pre-commit` 工具后，你需要在本地仓库中"安装"它，这样它就可以在每次提交前自动运行。

使用 `uv`，你可以这样做：

```bash
❯ uv run pre-commit install
pre-commit installed at .git/hooks/pre-commit
```

现在每当你尝试提交时，例如使用：

```bash
git commit
```

...pre-commit 将运行并检查和格式化你即将提交的代码，并要求你在提交之前再次使用 git 添加该代码（暂存）。

然后你可以再次 `git add` 修改/修复的文件，现在你就可以提交了。

#### 手动运行 pre-commit 钩子

你也可以在所有文件上手动运行 `pre-commit`，使用 `uv` 可以这样做：

```bash
❯ uv run pre-commit run --all-files
check for added large files..............................................Passed
check toml...............................................................Passed
check yaml...............................................................Passed
ruff.....................................................................Passed
ruff-format..............................................................Passed
eslint...................................................................Passed
prettier.................................................................Passed
```

## URL 地址

生产或测试环境的 URL 将使用相同的路径，但使用你自己的域名。

### 开发环境 URL

用于本地开发的 URL。

前端：<http://localhost:5173>

后端：<http://localhost:8000>

自动交互式文档（Swagger UI）：<http://localhost:8000/docs>

自动替代文档（ReDoc）：<http://localhost:8000/redoc>

Adminer：<http://localhost:8080>

Traefik UI：<http://localhost:8090>

MailCatcher：<http://localhost:1080>

### 配置 `localhost.tiangolo.com` 后的开发环境 URL

用于本地开发的 URL。

前端：<http://dashboard.localhost.tiangolo.com>

后端：<http://api.localhost.tiangolo.com>

自动交互式文档（Swagger UI）：<http://api.localhost.tiangolo.com/docs>

自动替代文档（ReDoc）：<http://api.localhost.tiangolo.com/redoc>

Adminer：<http://localhost.tiangolo.com:8080>

Traefik UI：<http://localhost.tiangolo.com:8090>

MailCatcher：<http://localhost.tiangolo.com:1080>
