[English](README.md) | 简体中文

# repo-kit

一套零外部依赖的通用 AI 代码治理框架，专为“小步快跑、低仪式感、高防回归”的人机协作研发流程设计。

它不依赖繁琐的任务卡片状态机、多角色扮演或外部评论审批机器人，而是把约束直接焊进仓库本身：

- **极简入口**：2 行 [CLAUDE.md](CLAUDE.md) + 精炼版 [AGENTS.md](AGENTS.md)，任何 AI 编程助手进门 10 秒看懂规则。
- **子系统实景活地图**：[docs/subsystems/](docs/subsystems/README.md) 直接记录真值源、调用链、测试函数锚点与验证命令（禁止脆性行号锚点）。
- **实战编码与安全铁律**：[docs/code-standards.md](docs/code-standards.md)（先红后绿、同构兄弟全扫、读失败视为 unknown）与 [docs/contributors.md](docs/contributors.md)（外部 PR 五步防害审查）。
- **仓内内生守卫单测**：[guard-examples/](guard-examples/README.md) 提供 Go、Rust、TS、Python、Zig 示例，让 `go test` / `cargo test` / `node --test` / `pytest` / `zig build test` 在 1 秒内拦住架构违规。
- **零依赖自动门禁**：[checks/](docs/subsystems/checks-engine.md) 仅依赖 Node.js >= 22，离线校验文档死链、子系统路径、Actions 40 位 SHA 锁定、`main` 不中断并发与 600 行文件上限棘轮。
- **三振自演进机制**：[LESSONS.md](LESSONS.md) + [skills/lessons-review/SKILL.md](skills/lessons-review/SKILL.md) 将重复踩坑满 3 次自动晋升为编码规范与仓内守卫单测。

---

## 三种接入方式对比

| 接入方式 | 适用场景 | 入口方式 | 对已有文件的影响 |
| :--- | :--- | :--- | :--- |
| **方式 1：GitHub 模板 + `detach`** | 在 GitHub 网页点 **Use this template** 新建仓库 | GitHub Template -> `detach` | 自动清理框架作者侧目录并重置为干净业务项目骨架 |
| **方式 2：本地脚手架 `init`** | 在本机新建空白仓库 | `node .../repo-kit.mjs init` | 默认拒绝覆盖非空目录，安全生成新项目骨架 |
| **方式 3：存量仓库迁入 `adopt`** | 已有代码库中途接入治理体系 | `node .../repo-kit.mjs adopt` | 默认跳过所有已存在文件（除非 `--force`）；自动将存量 `>600` 行文件写入 `.repo-kit-baseline.json` 基线 |

支持的 `--lang` 语言预设：`go`、`rust`、`ts`、`python`、`zig`、`generic`。

前置环境：**Node.js >= 22** 与 **Git**（如需使用 `Makefile` 和 `.agents/*` 快捷入口，另需 GNU Make 与 POSIX shell）。

---

## 方式 1：新建仓库 — GitHub Template + `detach`

适合直接在 GitHub 点击 **Use this template** 创建新项目。

### 手工步骤

1. 在 GitHub 打开 [luodaoyi/repo-kit](https://github.com/luodaoyi/repo-kit)，点击 **Use this template** -> **Create a new repository**。
2. 克隆新仓库并在根目录执行一次 `detach`：

```sh
git clone git@github.com:<you>/<your-repo>.git
cd <your-repo>
node scripts/repo-kit.mjs detach . --name "<your-repo>" --lang go --with-ratchet
```

3. 运行本地验证：

```sh
node scripts/setup.mjs
node scripts/checks/check-all.mjs
```

4. 提交并推送至 `main`：

```sh
git add -A
git commit -m "chore: initialize project governance from repo-kit"
git push -u origin main
```

`detach` 会自动删除框架作者侧文件（`templates/`、`guard-examples/`、`checks/`、`scripts/repo-kit.mjs` 及框架自身说明文档），同时将校验器安装到 `scripts/checks/*.mjs`，并保留 `skills/` 供 AI 助手继续使用。

### 直接发给 AI 的接入提示词

```text
我刚通过 luodaoyi/repo-kit 的 GitHub Template 创建了这个新仓库。
请帮我把它转换成干净的独立业务项目：

1. 执行 `node scripts/repo-kit.mjs detach . --name "<项目名>" --lang <go|rust|ts|python|zig|generic> --with-ratchet`。
2. 阅读 `skills/bootstrap/SKILL.md`、`AGENTS.md` 和 `docs/code-standards.md`。
3. 根据本项目的实际技术栈，补全 `AGENTS.md`、`Makefile` 和 `.github/workflows/ci.yml` 中的构建、测试与检查命令。
4. 在 `docs/subsystems/` 下创建首批子系统实景地图（禁止行号锚点，只写真实源码路径与守护测试名）。
5. 运行 `node scripts/setup.mjs` 和 `node scripts/checks/check-all.mjs` 验证全绿，并向我汇报修改清单与实际运行结果。
```

---

## 方式 2：新建仓库 — 本地 CLI `init`

适合先在本地把 `repo-kit` 克隆一份作为通用工具仓，每次新开本地项目时一键生成骨架。

### 手工步骤

1. 克隆一次 `luodaoyi/repo-kit` 到本地：

```sh
git clone git@github.com:luodaoyi/repo-kit.git
```

2. 为新项目目录生成治理骨架：

```sh
node repo-kit/scripts/repo-kit.mjs init ./my-app --name my-app --lang rust --with-ratchet
cd my-app
git init -b main
node scripts/setup.mjs
node scripts/checks/check-all.mjs
```

### 直接发给 AI 的接入提示词

```text
请使用通用治理框架 `luodaoyi/repo-kit`（本地路径 `<REPO_KIT_PATH>`；若不存在则先克隆 `git@github.com:luodaoyi/repo-kit.git`），在 `<TARGET_DIR>` 初始化一个名为 `<项目名>`、技术栈为 `<go|rust|ts|python|zig|generic>` 的新仓库：

1. 执行 `node <REPO_KIT_PATH>/scripts/repo-kit.mjs init <TARGET_DIR> --name <项目名> --lang <LANG> --with-ratchet`。
2. 若目标目录尚未初始化 Git，执行 `git -C <TARGET_DIR> init -b main`。
3. 阅读 `<REPO_KIT_PATH>/skills/bootstrap/SKILL.md`、`AGENTS.md` 和 `docs/code-standards.md`。
4. 按项目真实结构调整 `AGENTS.md`、`Makefile`、`.agents/setup` 与 `.github/workflows/ci.yml`，并在 `docs/subsystems/` 建立初始子系统地图。
5. 参考 `<REPO_KIT_PATH>/guard-examples/` 为本项目添加至少 1 个仓内守卫单测。
6. 运行 `node scripts/setup.mjs`、`node scripts/checks/check-all.mjs` 与对应语言的测试命令，汇报全部实际输出。
```

---

## 方式 3：存量仓库中途迁入 — 无损 `adopt`

`adopt` 专门用于将现有老项目平稳接入治理体系，具备三项安全保障：

- **默认不覆盖**：已有的 `README.md`、`AGENTS.md`、`Makefile` 等文件全部保留跳过（除非显式传 `--force`）。
- **不破坏现有 CI**：如果仓库里已经存在 `.github/workflows/ci.yml`，`adopt` 会把治理检查写入独立的 `.github/workflows/repo-kit-guardrails.yml`。
- **老债平滑棘轮**：传入 `--with-ratchet` 时，会自动扫描当前超过 600 行的存量源码写入 `.repo-kit-baseline.json`；老文件第一天即可通过检查，但**新增超过 600 行的文件**或**存量文件继续膨胀**会立即失败拦截。

### 手工步骤

1. 在现有仓库切出独立分支或 Worktree：

```sh
git checkout -b chore/adopt-repo-kit
```

2. 执行无损迁入：

```sh
node <REPO_KIT_PATH>/scripts/repo-kit.mjs adopt . --lang ts --with-ratchet
```

3. 运行本地检查：

```sh
node scripts/setup.mjs
node scripts/checks/check-all.mjs
```

4. 把 `node scripts/checks/check-all.mjs` 接入你原有的 CI 聚合门禁（`ci-gate`），并为核心模块补齐 `docs/subsystems/*.md`。

### 直接发给 AI 的接入提示词

```text
请将当前存量仓库无损接入 `luodaoyi/repo-kit` 治理体系（`repo-kit` 路径为 `<REPO_KIT_PATH>`；若本地没有请先克隆 `git@github.com:luodaoyi/repo-kit.git` 到临时目录），所有改动都在新分支 `chore/adopt-repo-kit` 上进行：

1. 严禁覆盖我们现有的 `README.md`、正在使用的 `ci.yml` 或任何业务代码。
2. 执行 `node <REPO_KIT_PATH>/scripts/repo-kit.mjs adopt . --lang <go|rust|ts|python|zig|generic> --with-ratchet`。
3. 遵循 `<REPO_KIT_PATH>/skills/bootstrap/SKILL.md`：
   - 通读真实代码入口，在 `docs/subsystems/` 为核心模块编写准确的实景活地图（真值源、调用链、不变量与守护测试名、验证命令；严禁使用行号锚点）。
   - 如果仓库原本已有 `AGENTS.md` 或 `Makefile`，在保留原有有效命令和约束的前提下，把 `repo-kit` 入口和 `node scripts/checks/check-all.mjs` 门禁合并进去。
   - 检查 `.github/workflows/`，确保主合并门禁（`ci-gate`）会执行 `node scripts/checks/check-all.mjs`（或关联 `repo-kit-guardrails.yml`）。
4. 参考 `<REPO_KIT_PATH>/guard-examples/`，结合本项目最容易踩坑的边界条件编写 2–3 个仓内守卫单测。
5. 运行项目原有全部测试以及 `node scripts/setup.mjs`、`node scripts/checks/check-all.mjs`，确认全部通过后向我汇报。
```

---

## 日常持续演进：通用 Skills 与三振晋升

仓库内置两个完全通用、无任何项目绑定的 Agent Skill：

- [skills/bootstrap/SKILL.md](skills/bootstrap/SKILL.md)：用于新仓初始化或老仓接入阶段，引导 AI 生成准确的 `docs/subsystems/*.md` 与守卫单测。
- [skills/lessons-review/SKILL.md](skills/lessons-review/SKILL.md)：用于定期复盘 `LESSONS.md` 中 `<!-- reviewed-through: ... -->` 游标之后的 `main` 提交，执行**三振晋升规则**（同类问题出现第 3 次时，强制升级写入 `docs/code-standards.md` 并补齐仓内守卫单测）。

建议将 `skills/bootstrap` 与 `skills/lessons-review` 安装到本机全局 `~/.agents/skills/`，以便在任意仓库中直接调用。

### 定期复盘的 AI 提示词

```text
请阅读 `skills/lessons-review/SKILL.md`、`LESSONS.md` 和 `docs/code-standards.md`。
检查 `main` 分支从 `LESSONS.md` 顶部 `reviewed-through` 游标到当前 HEAD 的所有提交，找出重复返工、回滚或薄弱验证模式：
- 更新 `LESSONS.md` 的触发证据与复现次数；
- 若同一模式已累计达到第 3 次，将其规则晋升写入 `docs/code-standards.md` 并补齐对应的仓内守卫单测；
- 更新 `reviewed-through` 游标，运行 `node scripts/checks/check-all.mjs` 与全量测试后汇报结果。
```

---

## 可复用 CI Workflow 与主分支保护

### 方案 A：离线自包含校验（默认）

`init`、`adopt` 和 `detach` 都会把 `checks/*.mjs` 直接复制到业务仓的 `scripts/checks/` 目录，因此离线环境与私有仓库都能零外债独立运行。

### 方案 B：引用远端 Reusable Workflow

```yaml
jobs:
  guardrails:
    uses: luodaoyi/repo-kit/.github/workflows/reusable-guardrails.yml@<40位-commit-sha>
    with:
      docs_dirs: docs
      require_ci_gate: true
      run_line_ratchet: true
```

### 一键配置标准化分支保护

CI 跑通后，可使用 [.github/branch-protection.json](.github/branch-protection.json)（强制 `ci-gate`、`strict: true`、`enforce_admins: true`）锁定 `main` 分支：

```sh
node scripts/apply-branch-protection.mjs <owner>/<repo> --dry-run
node scripts/apply-branch-protection.mjs <owner>/<repo>
```

---

## CLI 参数速查（`scripts/repo-kit.mjs`）

```text
用法: node scripts/repo-kit.mjs <init|adopt|detach> [目标目录]
  --lang <go|rust|ts|python|zig|generic>   指定语言预设（默认 generic）
  --name <NAME>                            项目显示名称
  --base-sha <SHA>                         LESSONS.md 初始游标 SHA
  --date <YYYY-MM-DD>                      LESSONS.md 初始游标日期
  --with-ratchet                           启用 600 行文件上限棘轮，并为存量超长文件生成基线
  --force                                  在 adopt/detach 时强制覆盖已存在的受管文件
```

## 文档索引与许可证

- [接入指南](docs/adoption.md) | [编码规范](docs/code-standards.md) | [贡献者安全策略](docs/contributors.md)
- [子系统地图规范](docs/subsystems/README.md) | [多语言守卫单测范例](guard-examples/README.md)
- [仓库总入口（AGENTS.md）](AGENTS.md) | [贡献指南](CONTRIBUTING.md) | [经验教训（LESSONS.md）](LESSONS.md)
- 许可证：[MIT](LICENSE)
