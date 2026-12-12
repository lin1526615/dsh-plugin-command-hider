# Command Visibility for DeepSeek Harness

[English](README.md) | [中文](README.zh.md)

> **Status: early development.** A small client-side companion plugin for DSH
> `0.2.2-rc.5`.

## Overview

Lets other DSH plugins declare the commands they want hidden to this plugin, hides
those commands' cards and output from the conversation UI, and can serve as an optional
prerequisite for other plugins.

This is presentation-only: commands still execute, and their events remain in the
session log. Disabling or uninstalling the plugin restores the command cards.

### Credits

Made by [Zero_linofe](https://github.com/lin1526615) with DSH vibe coding.

---

## What it does

- Provides the client-side `commandHider` service.
- Replaces the renderer for a command through the keyed
  `conversation.chat.commandview` slot.
- When a registration matches a command node, the renderer returns `null`, so the
  command card and its printed output disappear from the conversation.
- Registrations are plugin effects. Disabling this plugin releases them and DSH falls
  back to the generic command card.
- Commands are still executed and logged normally; this is presentation only.

## Registering a command from another plugin

In another plugin's **client** `apply`:

```js
ctx.inject(['commandHider'], (scope) => {
  scope.effect(
    () => scope.commandHider.hideCommand('internal-command'),
    'hide internal command',
  );
});
```

Hide only a subcommand that records its input:

```js
scope.commandHider.hideCommand('something', {
  match: /^\s*de-watch\b/,
});
```

`hideCommand` returns a disposer. Multiple registrations per command are allowed; when
the last one is removed, the command's slot registration is released.

Object form:

```js
scope.commandHider.register({
  command: 'something',
  match: (args, node) => args.startsWith('de-watch'),
});
```

## How it works

The DSH Chat layer renders command nodes through:

```text
CommandNodeView
└── conversation.chat.commandview (keyed by command name)
```

The keyed slot supports replacement by command name. Returning `null` from the replaced
component hides the card. Because slot contributions are owned by plugin effects,
disabling the plugin restores the default renderer automatically.

## Limitations

- **It cannot hide commands from the `/` menu.** The DSH host command catalog has no
  visibility flag, and `ctx.commandUi` only offers client-side contributions and
  decorations; a host-name collision fails loudly.
- **The chat node wrapper remains.** `CommandNodeView` still renders its `callRow`
  container, so a few pixels of spacing may remain. To eliminate layout entirely, make
  the action avoid producing a command node — for example, use a client action plus an
  authenticated Host HTTP route.
- Session logs, exports, and raw events still contain the command. This is not a
  confidentiality mechanism.
- A command registration replaces that command's renderer for **all** invocations. When
  hiding only some arguments, the fallback card in this plugin is intentionally minimal,
  not the official command card.
- Only **client plugins** can register hidden commands. A Host-only plugin with no client
  half has no registration path yet.
- Command names must be known; there is no wildcard.

## Installation

This is a local DSH bundle, not an npm package.

1. Install DSH `0.2.2-rc.5` or a compatible version.
2. Open **Plugins → Add plugin** and select this repository directory.
3. Refresh or restart the Web UI if the client half does not reload automatically.
4. Install the plugin that will call `hideCommand`.

## Development

Plain ESM JavaScript, no build step, no runtime dependencies.

```sh
npm test
```

The test script currently performs syntax checks for the Host and client entries. The
service was also exercised with a client mock during development.

## Layout

```text
dsh-plugin-command-hider/
├── package.json
├── cordis.patch.yml
├── locale/{zh,en}.json
└── src/
    ├── index.js          # empty Host apply; bundle presence only
    └── client/index.js   # commandHider service and keyed renderer
```

## License

MIT
