# veFaaS 部署与核验

> 首次上线 2026-12-21，应用与线上地址见下表。仓库事实见 [../AGENTS.md](../AGENTS.md)；GitHub Pages 发布流程见 [agent-release.md](agent-release.md)。只部署前端静态站点，`server/` 健康检查服务不在本流程内。

## 线上资源

| 项 | 值 |
| --- | --- |
| 平台 | 火山引擎函数服务（veFaaS） |
| 地域 | `cn-beijing`（华北2·北京） |
| 应用 | `hdl-order-demo` / `a6c95120088a` |
| 底层函数 | `igba3rjj`（运行时 `native-node20/v1`） |
| 触发器 | APIG，网关 `gd2mmgqq5ni4n75n9rj50`（`faas-application-serverless-gateway`） |
| 访问地址 | `https://s2klehktr8318ikttjn5a.apigateway-cn-beijing.volceapi.com/` |
| 控制台 | `https://console.volcengine.com/vefaas/region:vefaas+cn-beijing/application/detail/a6c95120088a` |
| 构建配置 | `npm ci && npm run build` → 输出 `dist/`，静态托管端口 `8000` |

静态站点由平台生成的 Caddyfile 托管（`dist/DefaultCaddyFile`，构建时生成，已随 `dist/` 被忽略，不入库）。

## 首次部署（已执行，供复现）

```bash
npm i -g @volcengine/vefaas-cli@latest
vefaas --version                   # 需 >= 0.2.7
vefaas login                       # 或 --accessKey/--secretKey（STS 再加 --sessionToken）

vefaas gateway list --first        # 新应用需要已有 APIG 网关，缺失时先到控制台创建
vefaas deploy \
  --newApp hdl-order-demo \
  --gatewayName <gateway-name> \
  --buildCommand "npm ci && npm run build" \
  --outputPath dist \
  --port 8000 \
  --yes
vefaas domains                     # 取访问地址
```

`vefaas inspect` 对该仓库的自动识别结果为 Vite 静态站点；自动识别的包管理器是 pnpm，实际统一用 npm，需显式传 `--buildCommand`。

## 日常发布

```bash
cd repos/plumeflyfly_deliveryai-demo-zhengxiang
vefaas config list                 # 确认绑定的 application / function ID 与地域
vefaas deploy --yes                # 重新构建并发布，生成新 revision
```

`.vefaas/` 已列入 `.gitignore`，不随仓库分发；换机器需重新 `vefaas deploy --app hdl-order-demo`（或 `--appId`）建立绑定。

## 上线核验

1. 发布状态：`vefaas app info --id a6c95120088a -o json` → `Status=deploy_success`。
2. 实例健康：`vefaas fn instances --id igba3rjj` → `status=Ready`。
3. 首页可访问：`curl -sI <访问地址>` → `200`；滚动发布期间偶发连接失败，间隔数秒重试 2–3 次。
4. 资源可用：从首页取出 `assets/index-*.js`、`assets/index-*.css`，逐个 `curl -o /dev/null -w "%{http_code}"` 应为 `200`，体积与本地 `dist/` 一致。
5. 内容抽查：`curl -s <访问地址>/assets/index-*.js | grep -o 沸点 | head`，确认线上包含当前构建内容。
6. 交互抽查（浏览器）：首页选桌 → “进入点餐”，地址应变为 `#/menu` 并渲染分类与菜品。
7. 直接访问 `#/menu` 但未绑定桌台会被路由纠偏回首页，这是 `useViewRoute` 的预期行为，不是部署缺陷。

## 失败排查

| 现象 | 处理 |
| --- | --- |
| `No credentials found` / 签名错误 | `vefaas login` 重新登录；STS 过期需重新签发 |
| SSO 登录后报无法操作 APIG / CR | SSO 授权域不足，改用 AK/SK：<https://console.volcengine.com/iam/keymanage> |
| 无可用网关，`--newApp` 失败 | `vefaas gateway list --first` 确认；无结果时先在控制台创建网关，不要静默新建 |
| 访问 404 / 空白页 | 先查 `--outputPath` 是否为 `dist`、构建命令是否成功，再看 `vefaas app logs --id <app-id>` |
| 访问超时 | 核对 `vefaas domains` 的域名、地域与触发器状态；滚动发布中的短暂失败可重试 |
| 包体积异常大 | 检查 `.vefaasignore` 是否遗漏 `node_modules/` 等目录 |

## 回滚与观察

- 代码回滚：`git revert <commit>` 后 `vefaas deploy --yes`，重新发布即回到上一份构建产物。
- 版本回滚：`vefaas app revisions --id a6c95120088a` 查看历史 revision，函数维度可用 `vefaas fn rollback` 回到指定 revision 后重新发布。
- 观察建议：发布后 5 分钟内看 `vefaas app info` 状态、`vefaas fn logs --id igba3rjj` 与首页/资源探测结果；演示类应用无业务指标，以可用性为准。
