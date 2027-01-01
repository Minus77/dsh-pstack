/**
 * pstack-dsh browser half: one Conversation View tab named "pstack".
 *
 * The tab renders the pstack execution state of the current Session from the
 * projections the Host already publishes (`pstackActivity`, `todos`,
 * `subagentCatalog`, `sessionStats`, `tokenUsage`, `contextPressure`,
 * `contextBreakdown`) plus the session list for delegated children. It writes
 * no state and owns no Host service; every number comes from a durable Session
 * projection.
 *
 * Loaded through the DSH browser module table: `react` is supplied by the host,
 * so this file has no build step and no bundled dependency.
 */
window.__ModuleLoader__.load({
  id: '@minus77/pstack-dsh',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useMemo, useRef, useEffect } = React

    const NS = 'pstack'
    const LOCALES = {
      en: {
        'view.pstack': 'pstack',
        'title': 'pstack execution',
        'subtitle': 'Playbook flow, run trace, delegation, and session data for this conversation',
        'live': 'Running',
        'idle': 'Idle',
        'phase.trigger': 'Trigger',
        'phase.playbook': 'Playbook',
        'phase.execute': 'Execute',
        'phase.verify': 'Verify',
        'phase.ship': 'Ship',
        'phase.trigger.desc': '/poteto-mode',
        'phase.playbook.desc': '22 playbooks',
        'phase.execute.desc': 'steps + pstack_agent',
        'phase.verify.desc': 'tests · review · benchmark',
        'phase.ship.desc': 'PR · merge',
        'steps.title': 'Playbook steps',
        'steps.empty': 'No playbook steps yet. Steps appear here once /poteto-mode copies the playbook into the todo list.',
        'steps.done': 'done',
        'steps.current': 'current step',
        'agents.title': 'Agent formation',
        'agents.parent': 'this conversation',
        'agents.parentRole': 'parent session',
        'agents.empty': 'No delegated children yet. pstack_agent spawns them for fan-out, review, and verification.',
        'agents.running': 'running',
        'agents.done': 'finished',
        'agents.tokens': 'tokens',
        'data.title': 'Session data',
        'data.context': 'Context',
        'data.output': 'Output tokens',
        'data.input': 'Input tokens',
        'data.turns': 'Turns / steps',
        'data.llm': 'Model time',
        'data.tools': 'Tool time',
        'data.turnsUnit': 'turns',
        'data.stepsUnit': 'steps',
        'verify.title': 'Verification gates',
        'verify.empty': 'No verification step in the current playbook yet.',
        'mode.active': 'pstack started',
        'steps.waiting': 'pstack started in this session. Steps appear here once /poteto-mode writes the playbook into the todo list.',
        'direct.title': 'Direct skill run',
        'direct.body': 'This session started with a pstack slash command, skill, or agent, not a playbook. Playbook phases, steps, and verification gates appear when /poteto-mode writes the playbook into the todo list.',
        'trace.title': 'Run trace',
        'trace.unit': 'events',
        'trace.trigger': 'Trigger',
        'trace.skill': 'Skill',
        'trace.agent': 'Agent',
        'trace.empty': 'No pstack activity recorded yet.',
        'trace.agent.default': 'pstack_agent',
        'trace.preset.poteto': 'poteto-agent',
        'trace.preset.commentSicko': 'comment-sicko',
        'agents.children': 'subagents',
        'hint': 'Data reads this Session’s durable projections; nothing here is written back.'
      },
      zh: {
        'view.pstack': 'pstack',
        'title': 'pstack 执行视图',
        'subtitle': '本会话的 playbook 流程、执行轨迹、委派编队与数据',
        'live': '运行中',
        'idle': '空闲',
        'phase.trigger': '触发',
        'phase.playbook': '选 Playbook',
        'phase.execute': '执行',
        'phase.verify': '验证',
        'phase.ship': '交付',
        'phase.trigger.desc': '/poteto-mode',
        'phase.playbook.desc': '22 个玩法',
        'phase.execute.desc': '步骤 + 子代理',
        'phase.verify.desc': '测试 · 评审 · 基准',
        'phase.ship.desc': 'PR · 合并',
        'steps.title': 'Playbook 步骤',
        'steps.empty': '还没有 playbook 步骤。用 /poteto-mode 启动后，步骤会写进 todo 列表并出现在这里。',
        'steps.done': '已完成',
        'steps.current': '当前步骤',
        'agents.title': 'Agent 编队',
        'agents.parent': '本会话',
        'agents.parentRole': '父会话',
        'agents.empty': '还没有委派子代理。pstack_agent 会在扇出、评审与验证时创建它们。',
        'agents.running': '运行中',
        'agents.done': '已结束',
        'agents.tokens': 'tokens',
        'data.title': '会话数据',
        'data.context': '上下文',
        'data.output': '输出 token',
        'data.input': '输入 token',
        'data.turns': '轮次 / 步骤',
        'data.llm': '模型耗时',
        'data.tools': '工具耗时',
        'data.turnsUnit': '轮',
        'data.stepsUnit': '步',
        'verify.title': '验证门禁',
        'verify.empty': '当前 playbook 还没有验证步骤。',
        'mode.active': 'pstack 已启动',
        'steps.waiting': 'pstack 已启动，正在等待 playbook 步骤写入 todo 列表。',
        'direct.title': '单独技能调用',
        'direct.body': '本会话通过 pstack 斜杠命令、技能或子代理启动，没有走 playbook。用 /poteto-mode 把 playbook 写进 todo 列表后，这里才显示阶段、步骤和验证门禁。',
        'trace.title': '执行轨迹',
        'trace.unit': '条',
        'trace.trigger': '触发',
        'trace.skill': '技能',
        'trace.agent': '委派',
        'trace.empty': '还没有记录到 pstack 活动。',
        'trace.agent.default': 'pstack_agent',
        'trace.preset.poteto': 'poteto-agent',
        'trace.preset.commentSicko': 'comment-sicko',
        'agents.children': '个子代理',
        'hint': '数据来自本会话的持久 projection，这里不写回任何状态。'
      }
    }

    const PHASES = ['trigger', 'playbook', 'execute', 'verify', 'ship']
    const VERIFY_WORDS = /\b(?:verif(?:y|ies|ied|ication)|prove[ns]?|tests?|tested|review(?:s|ed|ing)?|benchmarks?|checks?|validate[sd]?)\b|验证|评审|测试|核验/i
    const SHIP_WORDS = /\b(?:ship(?:ping)?|land(?:ing)?|merge(?:d|s|ing)?|pull request|pr)\b|交付|合并|上线/i
    const ROLE_KEYS = {
      'pstack-poteto-agent': 'trace.preset.poteto',
      'pstack-comment-sicko': 'trace.preset.commentSicko'
    }

    // DSH 0.4.0 removed the `data-conversation-composer-overlay` opt-in: a
    // Conversation View is now an ordinary flex item that reaches under the
    // floating composer with a negative end margin and stacks above the width
    // handles. Releases 0.2.2 through 0.3.x still need the attribute and a
    // full-height root. Every supported release publishes its version in
    // `window.__DSH_BOOT__.release`; default to the 0.4 layout when absent.
    function usesLegacyComposerOverlay() {
      const version = window.__DSH_BOOT__?.release?.version
      if (typeof version !== 'string') return false
      const match = /^(\d+)\.(\d+)/.exec(version)
      if (match === null) return false
      const major = Number(match[1])
      const minor = Number(match[2])
      return major === 0 && minor < 4
    }

    function asItems(value) {
      return Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []
    }

    function traceOf(activity) {
      return activity && Array.isArray(activity.trace)
        ? activity.trace.filter(entry => entry && typeof entry === 'object' && typeof entry.kind === 'string')
        : []
    }

    function isPlaybookRun(activity) {
      if (!activity || !activity.active) return false
      const trace = traceOf(activity)
      return trace.some(entry => entry.kind === 'trigger' && entry.name === 'poteto-mode') || activity.reason === 'slash:poteto-mode'
    }

    function directCommand(activity) {
      const trace = traceOf(activity)
      for (let index = trace.length - 1; index >= 0; index -= 1) {
        if (trace[index].kind === 'trigger') return `/${trace[index].name}`
      }
      const skill = trace.find(entry => entry.kind === 'skill')
      if (skill) return skill.name
      if (activity?.reason === 'pstack_agent') return 'pstack_agent'
      if (typeof activity?.reason === 'string' && activity.reason.startsWith('slash:')) return `/${activity.reason.slice(6)}`
      return 'pstack'
    }

    function roleLabel(preset, t) {
      if (!preset) return t('trace.agent.default')
      return ROLE_KEYS[preset] ? t(ROLE_KEYS[preset]) : preset
    }

    function clockOf(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return '—'
      return date.toLocaleTimeString(undefined, { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }

    const css = {
      root: {
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'var(--dsw-font-family)',
        fontSize: 13,
        lineHeight: 1.5,
        boxSizing: 'border-box'
      },
      scroll: {
        flex: 1,
        minHeight: 0,
        overflow: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        padding: '18px 20px',
        paddingBottom: 'calc(var(--dsh-composer-height, 152px) + 28px)'
      },
      header: {
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 16,
        flexWrap: 'wrap'
      },
      titleRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      title: { fontSize: 20, fontWeight: 650, letterSpacing: '-0.012em' },
      subtitle: { color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5, marginTop: 2 },
      status: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: 999,
        fontSize: 12,
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-secondary)'
      },
      dot: (color) => ({ width: 7, height: 7, borderRadius: 999, background: color, display: 'inline-block' }),
      rail: {
        display: 'grid',
        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
        gap: 8
      },
      phase: (active, done) => ({
        border: `1px solid ${active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'}`,
        background: active ? 'color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1))' : 'var(--dsw-alias-bg-layer-1)',
        borderRadius: 'var(--dsw-radius-md)',
        padding: '9px 11px',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        minWidth: 0,
        opacity: active || done ? 1 : 0.62
      }),
      phaseLabelRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
      phaseLabel: { fontSize: 12, fontWeight: 600 },
      phaseDesc: { fontSize: 11, color: 'var(--dsw-alias-label-caption)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
      grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
        gap: 12,
        alignItems: 'start'
      },
      card: {
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
        borderRadius: 'var(--dsw-radius-lg)',
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        minWidth: 0
      },
      cardTitleRow: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
      cardTitle: { fontSize: 13.5, fontWeight: 650 },
      cardMeta: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary)' },
      progressTrack: {
        height: 6,
        borderRadius: 999,
        background: 'color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent)',
        overflow: 'hidden'
      },
      progressFill: (pct) => ({
        height: '100%',
        width: `${pct}%`,
        borderRadius: 999,
        background: 'var(--dsw-alias-brand-primary)',
        transition: 'width 240ms ease'
      }),
      stepList: { display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 },
      step: (status) => ({
        display: 'grid',
        gridTemplateColumns: '18px minmax(0, 1fr)',
        gap: 8,
        alignItems: 'start',
        padding: '7px 8px',
        borderRadius: 'var(--dsw-radius-sm)',
        background: status === 'in_progress' ? 'color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent)' : 'transparent'
      }),
      stepText: (status) => ({
        fontSize: 12.5,
        color: status === 'completed' ? 'var(--dsw-alias-label-tertiary)' : 'var(--dsw-alias-label-primary)',
        textDecoration: status === 'completed' ? 'line-through' : 'none',
        textDecorationColor: 'color-mix(in srgb, var(--dsw-alias-label-primary) 35%, transparent)',
        overflowWrap: 'anywhere'
      }),
      agentRow: {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        gap: 8,
        alignItems: 'center',
        padding: '9px 10px',
        borderRadius: 'var(--dsw-radius-sm)',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-2)'
      },
      agentName: { fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      agentMeta: { fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary)', marginTop: 1 },
      metrics: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        gap: '7px 18px',
        padding: '9px 13px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 'var(--dsw-radius-md)',
        background: 'var(--dsw-alias-bg-layer-1)'
      },
      metric: { display: 'inline-flex', alignItems: 'baseline', gap: 6, minWidth: 0 },
      metricLabel: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' },
      metricValue: { fontSize: 12.5, fontWeight: 650, fontVariantNumeric: 'tabular-nums' },
      metricSub: { fontSize: 11, color: 'var(--dsw-alias-label-caption)', fontVariantNumeric: 'tabular-nums' },
      hint: { fontSize: 11.5, color: 'var(--dsw-alias-label-caption)', marginTop: 2 },
      directBanner: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        flexWrap: 'wrap',
        padding: '12px 14px',
        border: '1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1))',
        borderRadius: 'var(--dsw-radius-lg)',
        background: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1))'
      },
      directTitle: { fontSize: 13.5, fontWeight: 650 },
      directBody: { fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)', marginTop: 2, maxWidth: 760 },
      directCode: {
        fontFamily: 'var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
        fontSize: 12.5,
        fontWeight: 600,
        color: 'var(--dsw-alias-brand-primary)',
        padding: '4px 9px',
        borderRadius: 8,
        background: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)',
        whiteSpace: 'nowrap'
      },
      traceList: { display: 'flex', flexDirection: 'column', gap: 1, marginTop: 1 },
      traceRow: {
        display: 'grid',
        gridTemplateColumns: '76px minmax(0, 1fr) auto',
        gap: 10,
        alignItems: 'baseline',
        padding: '6px 4px',
        borderBottom: '1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 60%, transparent)'
      },
      traceKind: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 650, color: 'var(--dsw-alias-label-secondary)' },
      traceText: { fontSize: 12.5, minWidth: 0, overflowWrap: 'anywhere' },
      traceMeta: { fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary)' },
      traceTime: { fontSize: 11, color: 'var(--dsw-alias-label-caption)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
      code: {
        fontFamily: 'var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
        fontSize: 12,
        padding: '2px 6px',
        borderRadius: 6,
        background: 'color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)'
      }
    }

    // DSH 0.4+: full-bleed flex item that extends under the floating composer
    // by the composer's published height and sits above the width handles.
    css.rootModern = {
      ...css.root,
      flex: '1 1 0',
      zIndex: 1,
      isolation: 'isolate',
      marginBlock: '1px calc(-1 * var(--dsh-composer-height, 152px))'
    }
    // DSH 0.2.2-0.3.x: full-height root inside the View area, paired with the
    // `data-conversation-composer-overlay` attribute on the root element.
    css.rootLegacy = {
      ...css.root,
      height: '100%'
    }

    function fmtTokens(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
      if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`
      return String(Math.round(value))
    }

    function fmtMs(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '—'
      if (value >= 60_000) return `${(value / 60_000).toFixed(1)}m`
      if (value >= 1_000) return `${(value / 1_000).toFixed(1)}s`
      return `${Math.round(value)}ms`
    }

    function statusDot(status) {
      const background = status === 'in_progress'
        ? 'var(--dsw-alias-brand-primary)'
        : status === 'completed'
          ? 'var(--dsw-alias-state-success-primary)'
          : 'var(--dsw-alias-state-idle-primary)'
      return h('span', {
        style: { width: 7, height: 7, borderRadius: 999, background, display: 'inline-block', marginTop: 5 }
      })
    }

    function derivePhase(todos, activity) {
      if (!Array.isArray(todos) || todos.length === 0) return activity && activity.active ? 1 : -1
      const done = todos.filter(item => item && item.status === 'completed').length
      if (done === todos.length) return 4
      const current = todos.find(item => item && item.status === 'in_progress') ?? todos.find(item => item && item.status === 'pending')
      const text = current && typeof current.content === 'string' ? current.content : ''
      if (current && SHIP_WORDS.test(text)) return 4
      if (current && VERIFY_WORDS.test(text)) return 3
      return 2
    }

    function PhaseRail({ todos, activity, t }) {
      const active = derivePhase(todos, activity)
      return h('div', { style: css.rail }, PHASES.map((phase, index) => {
        const isDone = index < active || (index === 4 && active === 4)
        const isActive = index === active && active < 4
        return h('div', { key: phase, style: css.phase(isActive, isDone) }, [
          h('div', { key: 'r', style: css.phaseLabelRow }, [
            h('span', { key: 'l', style: css.phaseLabel }, t(`phase.${phase}`)),
            h('span', { key: 'v', style: { fontSize: 11, color: isDone ? 'var(--dsw-alias-state-success-primary)' : isActive ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-tertiary)' } },
              isDone ? '✓' : isActive ? '●' : '○')
          ]),
          h('div', { key: 'd', style: css.phaseDesc }, t(`phase.${phase}.desc`))
        ])
      }))
    }

    function StepsCard({ todos, activity, t }) {
      const done = todos.filter(item => item.status === 'completed').length
      const pct = todos.length === 0 ? 0 : Math.round((done / todos.length) * 100)
      return h('section', { style: css.card }, [
        h('div', { key: 'h', style: css.cardTitleRow }, [
          h('span', { key: 't', style: css.cardTitle }, t('steps.title')),
          h('span', { key: 'm', style: css.cardMeta }, `${done} / ${todos.length} · ${pct}%`)
        ]),
        h('div', { key: 'p', style: css.progressTrack }, h('div', { style: css.progressFill(pct) })),
        todos.length === 0
          ? h('p', { key: 'e', style: { margin: '4px 0 0', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5 } },
              activity && activity.active ? t('steps.waiting') : t('steps.empty'))
          : h('div', { key: 'l', style: css.stepList }, todos.map((item, index) =>
              h('div', { key: `${index}-${item.content ?? ''}`.slice(0, 120), style: css.step(item.status) }, [
                statusDot(item.status),
                h('span', { key: 'c', style: css.stepText(item.status) }, String(item.content ?? ''))
              ])))
      ])
    }

    function DirectBanner({ activity, t }) {
      return h('section', { style: css.directBanner }, [
        h('div', { key: 'l', style: { minWidth: 0 } }, [
          h('div', { key: 't', style: css.directTitle }, t('direct.title')),
          h('div', { key: 'b', style: css.directBody }, t('direct.body'))
        ]),
        h('code', { key: 'c', style: css.directCode }, directCommand(activity))
      ])
    }

    function TraceCard({ trace, t }) {
      return h('section', { style: css.card }, [
        h('div', { key: 'h', style: css.cardTitleRow }, [
          h('span', { key: 't', style: css.cardTitle }, t('trace.title')),
          h('span', { key: 'm', style: css.cardMeta }, `${trace.length} ${t('trace.unit')}`)
        ]),
        trace.length === 0
          ? h('p', { key: 'e', style: { margin: '2px 0 0', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5 } }, t('trace.empty'))
          : h('div', { key: 'l', style: css.traceList }, trace.map((entry, index) => {
              const dotColor = entry.kind === 'trigger'
                ? 'var(--dsw-alias-brand-primary)'
                : entry.kind === 'skill'
                  ? 'var(--dsw-alias-state-success-primary)'
                  : 'var(--dsw-alias-label-secondary)'
              let content
              if (entry.kind === 'trigger') {
                content = h('span', { key: 'c', style: css.traceText }, h('code', { style: css.code }, `/${entry.name}`))
              } else if (entry.kind === 'skill') {
                content = h('span', { key: 'c', style: css.traceText }, h('code', { style: css.code }, entry.name))
              } else if (entry.kind === 'agent') {
                content = h('span', { key: 'c', style: css.traceText }, [
                  entry.label
                    ? h('span', { key: 'l' }, entry.label)
                    : h('code', { key: 'l', style: css.code }, t('trace.agent.default')),
                  h('span', { key: 'm', style: css.traceMeta }, ` · ${roleLabel(entry.preset, t)}`)
                ])
              } else {
                content = h('span', { key: 'c', style: css.traceText }, entry.name || '')
              }
              return h('div', { key: `${index}-${entry.kind}-${entry.at ?? ''}`, style: css.traceRow }, [
                h('span', { key: 'k', style: css.traceKind }, [
                  h('span', { key: 'd', style: css.dot(dotColor) }),
                  t(`trace.${entry.kind}`)
                ]),
                content,
                h('span', {
                  key: 't',
                  style: css.traceTime,
                  title: typeof entry.at === 'number' && !Number.isNaN(new Date(entry.at).getTime())
                    ? new Date(entry.at).toISOString()
                    : undefined
                }, clockOf(entry.at))
              ])
            }))
      ])
    }

    function AgentCard({ name, sub, running, tokens, t }) {
      return h('div', { style: css.agentRow }, [
        h('div', { key: 'l', style: { minWidth: 0 } }, [
          h('div', { key: 'n', style: css.agentName }, name),
          h('div', { key: 'm', style: css.agentMeta }, sub)
        ]),
        h('div', { key: 'r', style: { display: 'flex', alignItems: 'center', gap: 8, flex: 'none' } }, [
          tokens && tokens !== '0' ? h('span', { key: 'tk', style: css.cardMeta }, `${tokens} ${t('agents.tokens')}`) : null,
          h('span', { key: 's', style: css.status }, [
            h('span', { key: 'd', style: css.dot(running ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-idle-primary)') }),
            running ? t('agents.running') : t('agents.done')
          ])
        ])
      ])
    }

    function buildTiles(stats, usage, pressure, breakdown, t) {
      const contextTokens = pressure?.projectedTokens ?? pressure?.pressureTokens
      const capacity = pressure?.contextWindow
      const contextLabel = typeof contextTokens === 'number'
        ? (typeof capacity === 'number' && capacity > 0
            ? `${fmtTokens(contextTokens)} / ${fmtTokens(capacity)} (${Math.round((contextTokens / capacity) * 100)}%)`
            : fmtTokens(contextTokens))
        : '—'
      const composition = breakdown
        ? `${fmtTokens(breakdown.systemTokens)} sys · ${fmtTokens(breakdown.toolsTokens)} tools · ${fmtTokens(breakdown.messageTokens)} msgs`
        : ''
      return [
        { key: 'ctx', label: t('data.context'), value: contextLabel, sub: composition },
        { key: 'out', label: t('data.output'), value: fmtTokens(usage?.outputTokens), sub: usage ? 'output' : '' },
        { key: 'in', label: t('data.input'), value: fmtTokens(
            (usage?.uncachedInputTokens ?? 0) + (usage?.cacheReadTokens ?? 0) + (usage?.cacheWriteTokens ?? 0)),
          sub: usage ? `${fmtTokens(usage.cacheReadTokens)} cache read` : '' },
        { key: 'turns', label: t('data.turns'), value: stats ? `${stats.turns ?? 0} / ${stats.steps ?? 0}` : '—', sub: '' },
        { key: 'llm', label: t('data.llm'), value: fmtMs(stats?.llmMs), sub: stats?.ttftSteps ? `ttft ${fmtMs(stats.ttftMs / Math.max(1, stats.ttftSteps))}` : '' },
        { key: 'tools', label: t('data.tools'), value: fmtMs(stats?.toolMs), sub: stats?.decodeTokens ? `${fmtTokens(stats.decodeTokens)} decoded` : '' }
      ]
    }

    function MetricsBar({ stats, usage, pressure, breakdown, t }) {
      return h('div', { style: css.metrics, role: 'group', 'aria-label': t('data.title') },
        buildTiles(stats, usage, pressure, breakdown, t).map(tile =>
          h('div', { key: tile.key, style: css.metric, title: tile.sub || undefined }, [
            h('span', { key: 'l', style: css.metricLabel }, tile.label),
            h('span', { key: 'v', style: css.metricValue }, tile.value)
          ])))
    }

    function VerifyCard({ todos, t }) {
      const gates = todos.filter(item => item && typeof item.content === 'string' && VERIFY_WORDS.test(item.content))
      return h('section', { style: css.card }, [
        h('div', { key: 'h', style: css.cardTitleRow }, [
          h('span', { key: 't', style: css.cardTitle }, t('verify.title')),
          h('span', { key: 'm', style: css.cardMeta }, `${gates.filter(g => g.status === 'completed').length} / ${gates.length}`)
        ]),
        gates.length === 0
          ? h('p', { key: 'e', style: { margin: '2px 0 0', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5 } }, t('verify.empty'))
          : h('div', { key: 'l', style: css.stepList }, gates.map((item, index) =>
              h('div', { key: `${index}-${item.content}`.slice(0, 120), style: css.step(item.status) }, [
                statusDot(item.status),
                h('span', { key: 'c', style: css.stepText(item.status) }, item.content)
              ])))
      ])
    }

    function PstackView(props) {
      const { useProjection, useSession, useSessions, refresh, t, sessionId } = props
      const activityValue = useProjection('pstackActivity')
      const activity = activityValue && typeof activityValue === 'object' ? activityValue : null
      const todosValue = useProjection('todos')
      const todos = asItems(todosValue)
      const catalog = asItems(useProjection('subagentCatalog'))
      const stats = useProjection('sessionStats')
      const usage = useProjection('tokenUsage')
      const pressure = useProjection('contextPressure')
      const breakdown = useProjection('contextBreakdown')
      const session = useSession(snapshot => snapshot)
      const running = Boolean(session && session.running)
      const trace = traceOf(activity)
      const playbook = isPlaybookRun(activity)

      const listSnapshot = useSessions(snapshot => snapshot)

      const entries = listSnapshot?.byId ? Object.values(listSnapshot.byId) : []
      const byId = useMemo(() => {
        const map = new Map()
        for (const entry of entries) map.set(String(entry.id), entry)
        return map
      }, [entries])
      const children = catalog.map(entry => {
        const id = String(entry.id)
        const listEntry = byId.get(id)
        const projections = listSnapshot?.projectionsBySession?.[id]?.values
        return {
          id,
          label: entry.label || entry.name,
          title: listEntry?.displayTitle || listEntry?.title,
          running: Boolean(listEntry?.running),
          outputTokens: projections?.tokenUsage?.outputTokens
        }
      })
      const childSignature = children.map(child => `${child.id}:${child.running ? '1' : '0'}`).join(',')
      const refreshState = useRef(new Map())
      useEffect(() => {
        if (typeof refresh !== 'function') return
        for (const child of children) {
          const previous = refreshState.current.get(child.id)
          const shouldRefresh = previous === undefined || (previous.running && !child.running)
          if (!shouldRefresh) {
            if (previous.running !== child.running) refreshState.current.set(child.id, { running: child.running })
            continue
          }
          refreshState.current.set(child.id, { running: child.running })
          Promise.resolve().then(() => refresh(child.id)).catch(() => {})
        }
      }, [childSignature, refresh])

      const presetByLabel = new Map()
      for (const entry of trace) {
        if (entry.kind === 'agent' && entry.label) presetByLabel.set(entry.label, entry.preset)
      }
      const parentEntry = byId.get(String(sessionId))
      const parentTitle = parentEntry?.displayTitle || parentEntry?.title || t('agents.parent')
      const runningChildren = children.filter(child => child.running).length
      const legacyOverlay = usesLegacyComposerOverlay()
      const rootProps = legacyOverlay
        ? { style: css.rootLegacy, 'data-conversation-composer-overlay': '', 'data-pstack-root': '' }
        : { style: css.rootModern, 'data-pstack-root': '' }

      return h('div', rootProps, [
        h('div', { key: 'scroll', style: css.scroll }, [
        h('header', { key: 'h', style: css.header }, [
          h('div', { key: 'l' }, [
            h('div', { key: 't', style: css.titleRow }, [
              h('span', { key: 'x', style: css.title }, t('title')),
              h('span', { key: 'b', style: css.status }, [
                h('span', { key: 'd', style: css.dot(running ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-idle-primary)') }),
                running ? t('live') : t('idle')
              ]),
              activity && activity.active ? h('span', { key: 'm', style: css.status }, t('mode.active')) : null
            ]),
            h('div', { key: 's', style: css.subtitle }, t('subtitle'))
          ]),
          h('div', { key: 'r', style: { display: 'flex', gap: 8, flexWrap: 'wrap' } }, [
            h('span', { key: 'agents', style: css.status }, `${children.length} ${t('agents.children')}`),
            runningChildren > 0
              ? h('span', { key: 'run', style: css.status }, `${runningChildren} ${t('agents.running')}`)
              : null
          ])
        ]),
        playbook
          ? h(PhaseRail, { key: 'rail', todos, activity, t })
          : h(DirectBanner, { key: 'direct', activity, t }),
        h(MetricsBar, { key: 'data', stats, usage, pressure, breakdown, t }),
        h('div', { key: 'grid', style: css.grid }, [
          playbook ? h(StepsCard, { key: 'steps', todos, activity, t }) : null,
          h(TraceCard, { key: 'trace', trace, t }),
          h('section', { key: 'agents', style: css.card }, [
            h('div', { key: 'h', style: css.cardTitleRow }, [
              h('span', { key: 't', style: css.cardTitle }, t('agents.title')),
              h('span', { key: 'm', style: css.cardMeta }, `${children.length} ${t('agents.children')}`)
            ]),
            h(AgentCard, { key: 'parent', name: parentTitle, sub: t('agents.parentRole'), running, tokens: fmtTokens(usage?.outputTokens), t }),
            children.length === 0
              ? h('p', { key: 'e', style: { margin: '2px 0 0', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5 } }, t('agents.empty'))
              : children.map((child, index) => {
                  const preset = presetByLabel.get(child.label)
                  return h(AgentCard, {
                    key: `${child.id}-${index}`,
                    name: child.label || child.title || `agent ${child.id.slice(0, 8)}`,
                    sub: preset ? `pstack_agent · ${roleLabel(preset, t)}` : 'pstack_agent',
                    running: child.running,
                    tokens: fmtTokens(child.outputTokens),
                    t
                  })
                })
          ]),
          playbook ? h('div', { key: 'verify', style: { gridColumn: '1 / -1' } }, h(VerifyCard, { todos, t })) : null
        ]),
        h('div', { key: 'hint', style: css.hint }, t('hint'))
        ])
      ])
    }

    // The tab exists only while the Session currently shown in the main view has
    // used pstack. `pstackActivity` is a Host projection folded from the durable
    // log; registering the slot entry lazily keeps the tab out of every other
    // conversation.
    return {
      inject: ['slots', 'locale', 'sessions', 'uiSession'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, LOCALES), 'pstack-dsh: dictionaries')
        const t = ctx.locale.bind(NS)
        const viewOptions = {
          name: 'conversation.view',
          id: 'pstack',
          order: 20,
          locale: NS,
          label: () => t('view.pstack'),
          inject: () => ({
            refresh: (sessionId) => ctx.sessions.refreshProjections(sessionId)
          })
        }
        const current = ctx.uiSession.adapter.current
        let disposeView = null
        let disposeActivity = null
        let watchedSessionId
        let timer = null
        let disposed = false

        const activityOf = (sessionId) => {
          try {
            const value = ctx.sessions.binding(sessionId)?.session?.projections
              .faceOf('pstackActivity').getSnapshot()
            return Boolean(value && value.active)
          } catch {
            return false
          }
        }

        const sync = () => {
          let sessionId
          try {
            const snapshot = current.getSnapshot()
            sessionId = snapshot && (snapshot.key ?? snapshot.props?.sessionId)
          } catch {
            sessionId = undefined
          }
          if (sessionId !== watchedSessionId) {
            disposeActivity?.()
            disposeActivity = null
            watchedSessionId = sessionId
            if (sessionId !== undefined) {
              try {
                const face = ctx.sessions.binding(sessionId)?.session?.projections
                  .faceOf('pstackActivity')
                if (face) disposeActivity = face.subscribe(() => scheduleSync())
              } catch {
                /* projection face unavailable for this binding */
              }
            }
          }
          const active = sessionId !== undefined && activityOf(sessionId)
          if (active && disposeView === null) {
            disposeView = ctx.slots.inject('conversation.view', () => ctx.slots.register(viewOptions, PstackView))
          } else if (!active && disposeView !== null) {
            disposeView()
            disposeView = null
          }
        }

        // DSH 0.2.2 refreshes View selection synchronously when the slot list
        // changes and can still iterate the outgoing Session binding, so a
        // slot mutation inside the switch listener throws "unknown session".
        // Let the commit settle, then reconcile the tab with the latest state.
        const scheduleSync = () => {
          if (disposed || timer !== null) return
          timer = setTimeout(() => {
            timer = null
            if (!disposed) sync()
          }, 0)
        }

        ctx.effect(() => {
          const disposeCurrent = current.subscribe(() => scheduleSync())
          scheduleSync()
          return () => {
            disposed = true
            if (timer !== null) {
              clearTimeout(timer)
              timer = null
            }
            disposeCurrent()
            disposeActivity?.()
            disposeActivity = null
            disposeView?.()
            disposeView = null
          }
        }, 'pstack-dsh: view visibility')
      }
    }
  }
})
