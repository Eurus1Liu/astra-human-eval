// 部署与数据回收配置
window.ASTRA_CONFIG = {
  // 评测标题
  title: "Astra 文生图人类偏好盲测",
  // 云端自动回收接口（同时兼容 Cloudflare Pages 主站与 GitHub Pages 镜像跨域自动提交）
  submitEndpoint: "https://astra-human-eval.pages.dev/api/submit",
  // 选完当前组的 2 个问题后，是否默认自动跳转到下一组（评测者可在页面顶部随时开关）
  defaultAutoAdvance: true,
  // 自动跳转延迟毫秒数
  autoAdvanceDelayMs: 360
};
