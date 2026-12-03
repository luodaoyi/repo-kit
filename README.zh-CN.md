# 仓库工具包

提供仓库规范、贡献指南、技能、子系统地图和持续集成配置。

仓库提供初始化、规范检查、脚手架和测试入口。
环境要求和接入步骤见[接入指南](docs/adoption.md)。

具备 Node.js 24、GNU Make 和 POSIX shell 后，可使用以下命令：

```sh
make setup
make check
make test
```

每个文件最多 600 行，统一使用 LF 换行。除本文件外，仓库内容均使用英文。
管理员需要另行应用分支保护配置，将 `ci-gate` 设为合并前必需的检查。

参见[贡献指南](CONTRIBUTING.md)、[子系统地图](docs/subsystems/README.md)
和[英文说明](README.md)。许可证为 [MIT](LICENSE)。
