# 结构贡献分析前端

Vue 3 + TypeScript + Vite 前端独立工程。当前仅包含应用入口、路由、健康检查和基础页面骨架，不包含业务计算。

## 启动

```powershell
npm install
npm run dev
```

## 检查

```powershell
npm run typecheck
npm run build
```

接口地址通过 `.env.example` 中的 `VITE_API_BASE_URL` 配置。

内网部署时请复制 `.env.production.example` 为 `.env.production`，确保它与后端 Nginx 的 `/api/structure/` 反代前缀一致，再执行 `npm run build`。
