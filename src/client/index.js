/**
 * 命令可见性插件（浏览器半边）。
 *
 * 其它客户端插件通过 `ctx.inject(['commandHider'], ...)` 调用：
 *
 *   ctx.commandHider.hideCommand('git-channel')
 *   ctx.commandHider.hideCommand('something', { match: /^\s*de-watch\b/ })
 *
 * 实现方式：按命令名注册 `conversation.chat.commandview` 的 keyed 渲染器。
 * 命中时返回 null，命令卡片与其文本一起从 UI 消失；插件被禁用后注册释放，
 * DSH 自动回退到通用命令卡片（命令事件本身仍在会话日志中）。
 */

window.__ModuleLoader__.load({
  id: 'dsh-plugin-command-hider',
  factory: (require) => {
    const React = require('react');
    const h = React.createElement;

    /** @type {Map<string, Set<{ matches: (node: any) => boolean }>>} */
    const entries = new Map();
    /** @type {Map<string, () => void>} */
    const slotDisposers = new Map();
    /** @type {Set<() => void>} */
    const listeners = new Set();

    function notify() {
      for (const listener of listeners) listener();
    }

    /** @param {unknown} match */
    function normalizeMatch(match) {
      if (match === undefined || match === null) {
        return () => true;
      }
      if (match instanceof RegExp) {
        return (node) => {
          const args = typeof node?.args === 'string' ? node.args : '';
          match.lastIndex = 0;
          return match.test(args);
        };
      }
      if (typeof match === 'function') {
        return (node) => {
          try {
            return match(node?.args ?? '', node) === true;
          } catch {
            // 匹配器异常时按“隐藏”处理，避免意外泄露；插件本身仍可被禁用。
            return true;
          }
        };
      }
      if (typeof match === 'string') {
        const expected = match.trim();
        return (node) => {
          const args = typeof node?.args === 'string' ? node.args.trim() : '';
          return args === expected || args.startsWith(`${expected} `);
        };
      }
      return () => false;
    }

    function useVersion() {
      const [, force] = React.useState(0);
      React.useEffect(() => {
        const listener = () => force((value) => value + 1);
        listeners.add(listener);
        return () => listeners.delete(listener);
      }, []);
    }

    /** @param {any} node */
    function matchesAny(command, node) {
      const set = entries.get(command);
      if (set === undefined) return false;
      for (const entry of set) {
        if (entry.matches(node)) return true;
      }
      return false;
    }

    /**
     * 未被隐藏时的回退卡片：保持基本可读。
     * 仅当同一个命令同时存在“部分隐藏”的注册时才用到。
     */
    function FallbackCommandRow({ node }) {
      const [open, setOpen] = React.useState(false);
      const text = node?.outcome?.text;
      const state = node?.outcome === null ? 'running' : node?.outcome?.kind;
      const summary = node?.outcome === null
        ? '执行中…'
        : text ?? (state === 'error' ? '失败' : '完成');
      return h(
        'div',
        {
          style: {
            margin: '4px 0',
            padding: '8px 12px',
            border: '1px solid var(--dsw-alias-border-l, #e4e7ec)',
            borderRadius: 10,
            background: 'var(--dsw-alias-bg-layer-1, #fff)',
            color: 'var(--dsw-alias-label-primary, #1f2329)',
            fontSize: 12.5,
          },
        },
        h(
          'button',
          {
            type: 'button',
            onClick: () => setOpen((value) => !value),
            style: {
              display: 'flex',
              width: '100%',
              alignItems: 'center',
              gap: 8,
              padding: 0,
              border: 0,
              background: 'transparent',
              color: 'inherit',
              cursor: text === undefined ? 'default' : 'pointer',
              textAlign: 'left',
              font: 'inherit',
            },
          },
          h('span', { style: { fontWeight: 500 } }, `/${node?.name ?? ''}`),
          h(
            'span',
            {
              style: {
                flex: '1 1 auto',
                color: state === 'error'
                  ? 'var(--dsw-alias-label-error, #c0392b)'
                  : 'var(--dsw-alias-label-tertiary, #a6adb8)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              },
            },
            summary,
          ),
          text === undefined ? null : h('span', { style: { color: 'var(--dsw-alias-label-tertiary, #a6adb8)' } }, open ? '▴' : '▾'),
        ),
        open && text !== undefined
          ? h(
              'pre',
              {
                style: {
                  margin: '8px 0 0',
                  padding: 8,
                  borderRadius: 8,
                  background: 'var(--dsw-alias-bg-base, #f7f8fa)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: 11.5,
                },
              },
              text,
            )
          : null,
      );
    }

    /** @param {string} command */
    function makeView(command) {
      return function CommandView(props) {
        useVersion();
        if (matchesAny(command, props.node)) return null;
        return h(FallbackCommandRow, { node: props.node });
      };
    }

    /** @param {any} ctx */
    function createService(ctx) {
      /** @param {string} command */
      function ensureSlot(command) {
        if (slotDisposers.has(command)) return;
        const dispose = ctx.slots.inject('conversation.chat.commandview', () =>
          ctx.slots.register(
            {
              name: 'conversation.chat.commandview',
              key: command,
            },
            makeView(command),
          ),
        );
        slotDisposers.set(command, dispose);
      }

      /**
       * @param {string} command
       * @param {{ match?: unknown }} [options]
       * @returns {() => void}
       */
      function hideCommand(command, options = {}) {
        if (typeof command !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/.test(command)) {
          throw new Error('hideCommand 需要小写命令名（不含斜杠）。');
        }
        const entry = { matches: normalizeMatch(options.match) };
        let set = entries.get(command);
        if (set === undefined) {
          set = new Set();
          entries.set(command, set);
        }
        set.add(entry);
        ensureSlot(command);
        notify();

        let disposed = false;
        return () => {
          if (disposed) return;
          disposed = true;
          entry.matches = () => false;
          set.delete(entry);
          if (set.size === 0) {
            entries.delete(command);
            const dispose = slotDisposers.get(command);
            slotDisposers.delete(command);
            dispose?.();
          }
          notify();
        };
      }

      return {
        hideCommand,
        /**
         * 对象形式：register({ command, match })
         * 字符串形式：register('git-channel', { match })
         */
        register(commandOrSpec, options) {
          if (typeof commandOrSpec === 'string') return hideCommand(commandOrSpec, options);
          if (commandOrSpec !== null && typeof commandOrSpec === 'object') {
            return hideCommand(commandOrSpec.command, commandOrSpec);
          }
          throw new Error('register 需要命令名或 { command, match }。');
        },
        list() {
          return [...entries.entries()].map(([command, set]) => ({ command, registrations: set.size }));
        },
      };
    }

    function apply(ctx) {
      const service = createService(ctx);
      ctx.provide('commandHider', service);
      ctx.effect(
        () => () => {
          for (const dispose of slotDisposers.values()) dispose();
          slotDisposers.clear();
          entries.clear();
          listeners.clear();
        },
        'dsh-plugin-command-hider: slots',
      );
    }

    return {
      apply,
      inject: ['slots'],
    };
  },
});
