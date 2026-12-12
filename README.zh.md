# 命令可见性（dsh-plugin-command-hider）

[English](README.md) | [中文](README.zh.md)

> 让其它 DSH 插件向本插件声明需要隐藏的命令，并从对话 UI 中隐藏其命令卡片与输出，可作为其它插件的可选前置。
> 禁用/卸载本插件后，命令卡片自动恢复（命令事件仍完整保存在会话日志中）。

### 制作

由 [Zero_linofe](https://github.com/lin1526615) 使用 DSH vibe coding 制作。

## 能力

- 提供客户端服务 `commandHider`；
- 通过 keyed 插槽 `conversation.chat.commandview` 替换指定命令的渲染器；
- 命中时返回 `null`，命令卡片与它打印的文本一起从 UI 消失；
- 可按参数匹配子命令；
- 不修改命令注册、不修改会话日志、不影响命令执行。

## 其它插件如何注册

在客户端插件的 `apply` 中：

```js
ctx.inject(['commandHider'], (scope) => {
  scope.effect(
    () => scope.commandHider.hideCommand('internal-command'),
    'hide internal command',
  );
});
```

按子命令隐藏（需要命令记录 input）：

```js
scope.commandHider.hideCommand('something', {
  match: /^\s*de-watch\b/,
});
```

`hideCommand` 返回 disposer；注册可以重复，全部移除后该命令的插槽注册会被释放。

## 限制

- **不能隐藏 `/` 菜单里的命令**：DSH 的 Host 命令目录没有可见性字段；
  `ctx.commandUi` 的 `available()` 只作用于客户端贡献，Host 命令同名贡献会直接冲突。
- 隐藏命令卡片后，Chat 仍会渲染命令节点的外层容器（`CommandNodeView` 的 `callRow`），
  因此对话流可能保留几像素的空行/间距。要完全无布局占用，应让命令本身不产生节点
  （例如改用客户端 action + Host HTTP 路由），而不是隐藏已产生的节点。

- 只是 UI 呈现隐藏：session log、导出、原始事件仍含命令；
- 一个命令一旦被注册，其渲染器会被替换；如果只隐藏部分参数，非隐藏参数由本插件的简易回退卡片显示（不是官方通用卡片）；
- 只能由**客户端插件**注册；纯 Host 插件没有客户端半边时无法注册；
- 命令必须已注册；命令名要明确给出，没有通配符。

## 安装/验证

本仓库是普通 DSH bundle：

```
dsh-plugin-command-hider/
├── package.json
├── cordis.patch.yml
├── locale/{zh,en}.json
└── src/{index.js, client/index.js}
```

安装到 profile 后，在其它插件的客户端代码里注入 `commandHider` 即可。
