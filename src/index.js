/**
 * 命令可见性插件（Host 半边）。
 *
 * 纯客户端能力：Host 侧只保留一个空 apply，让插件出现在 profile / Loader 中。
 * 浏览器端通过 `exports["./client"]` 发现。
 */

export function apply() {
  // 没有 Host 行为。
}
