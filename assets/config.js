// 部署与数据回收配置（纯静态部署默认无需修改；如需接入在线自动收集接口可填写 submitEndpoint）
window.ASTRA_CONFIG = {
  // 评测标题
  title: "Astra 文生图人类偏好盲测",
  // 可选：在线自动回收接口 URL（如 Cloudflare Worker / 自建 Webhook 代理 / Formspree 等）
  // 留空 "" 时使用纯前端「一键复制结果码 + 下载 JSON/CSV」零后端稳定模式
  submitEndpoint: "",
  // 选完当前组的 2 个问题后，是否默认自动跳转到下一组（评测者可在页面顶部随时开关）
  defaultAutoAdvance: true,
  // 自动跳转延迟毫秒数
  autoAdvanceDelayMs: 360
};
