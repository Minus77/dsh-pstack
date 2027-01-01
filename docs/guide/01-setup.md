# Set up pstack

In this page you install the bundle, pick which models pstack uses, and run your first task. Setup is one install plus a short conversation.

## Install the bundle

Open **Settings** > **Plugins** > **Add plugin** in DeepSeek Harness and give it the pstack-dsh bundle: enter the npm package name, paste a GitHub tag spec, or point the dialog at a local checkout.

```text
@minus77/pstack-dsh
github:Minus77/dsh-pstack#v0.5.0
```

The npm release is `0.3.4`; the `v0.5.0` tag on GitHub carries the DSH 0.4.0-rc.2 compatibility, composer-overlay split and verification evidence in this guide until they are published to npm. There is no build step. The bundle needs DSH `0.2.2-rc.5`, `0.2.3-alpha.4`, `0.3.0-rc.4`, `0.3.0-rc.5` or `0.4.0-rc.2` and a Web or Desktop profile, because a headless profile has no agent-preset service to run its subagents.

The bundle adds three things to every session: pstack's 60 skills, 19 of which the model can also load on its own; `pstack_agent`, the delegation tool; and the `pstack-poteto-agent` and `pstack-comment-sicko` presets its children run. Start a new session and type `/` to confirm the skills are in the menu.

An agent can run the same install through `plugin_manager` with `action: install_bundle` and the bundle's absolute directory. Either way it is a profile-level change, so it applies to every session.

## Pick your models

Run:

```text
/setup-pstack
```

[`/setup-pstack`](../../skills/setup-pstack/SKILL.md) asks the harness which routes it can delegate to with `list_subagent_models`, asks for a reasoning budget, shows you each role (code delegates, judgment, the review panels), and asks what you want. Answer the questions. It writes `~/.agents/pstack-models.md`, a small file every pstack skill reads when it picks a route for a child. DeepSeek Harness does not load that file on its own, so a role with no line runs on `inherit-parent`.

`list_subagent_models` returns only the routes DeepSeek Harness authorizes for this session. The Subagent model-selection setting is off by default, so a session that has not authorized other routes sees only the parent's current route. To offer more, open **Plugins** in the sidebar, select **Subagent** in the Official group, and turn on the model-selection setting on that page for the routes you want. On DSH 0.2.2-rc.5 the list is recorded when a session starts, so start a new session and rerun `/setup-pstack` there. On DSH 0.2.3-alpha.4 and 0.3.x/0.4.x the setting applies to the next call in every session, so rerunning `/setup-pstack` in the current session is enough. DSH 0.2.3-alpha.4 and 0.3.x/0.4.x also have **Default Subagent model** on that page; set to a route other than **Same as parent agent**, it replaces parent inheritance for a `pstack_agent` call that omits the route fields.

The defaults are the same as the `large` budget: every role inherits the session's route, and the panel and swarm lists fan out children that inherit it too. A real value is `<provider>/<model>`, optionally with a reasoning effort the route advertises; `list_subagent_models` reports the pairs and the levels you can pass. `inherit-parent` is the literal value that means "omit `provider`, `model`, and `reasoning_effort`, so the child runs on the configured default, which is the session's route unless you set **Default Subagent model**". It is not a model name. On the `pstack_agent` call, `provider` and `model` are supplied together and `reasoning_effort` is valid only with both.

`medium` lowers each named route's effort one step and `small` lowers it two, on the ladder that route advertises; a role left at `inherit-parent` does not change. Both budgets spend fewer tokens.

You only override what you care about. A role with no line in the file keeps the default. To restore a default, delete that role's line. A rerun of `/setup-pstack` keeps any role whose route differs from the default. When a default changes, a file written before the change still pins the old default until you run `/setup-pstack` again. That run replaces the old defaults it recognizes, tells you which, and keeps your other choices. To drop a value it does not recognize, delete that role's line or the file first.

Three roles hold a list rather than one value: `arena runners`, `arena cross-judge pool`, and `interrogate reviewers`. One child runs per entry, so the list length sets the panel size. Setup also writes `swarm workers`, the default route for every `/swarm` worker unless a race names a route for each arm.

If `list_subagent_models` returns only one route (including while the Subagent model-selection setting is off), every role stays `inherit-parent`. Fan-out still buys independent context, but the children share one vendor's blind spots, so the arena skips its cross-vendor judge and says so with `Skipped in DSH: cross-vendor judge (only one provider route).` When a second authorized route from another vendor appears, rerun `/setup-pstack` to restore the full panel.

## Accept the verification offers, or don't

At the end of setup, `/setup-pstack` looks for a way to prove app behavior in your project, either a `verify-*` skill or an existing harness. If it finds neither, it offers once to generate one with [`/create-verification-skill`](../../skills/create-verification-skill/SKILL.md).

Say yes and it writes a project-local skill, `.dsh/skills/verify-<app>/`, that teaches agents to drive your app the way a user does. It proves the skill works once before handing it over. Say no and setup moves on. You can run `/create-verification-skill` yourself any time. [Verify and ship](./06-verify-and-ship.md#create-a-project-verification-skill) covers it in depth.

If you're new to pstack, say yes. An agent that can check its own work keeps going until the check passes. An agent that can't hands every result back to you to check by hand. Of everything in this guide, the verification skill pays off the most.

Then setup offers once to generate a formal verification skill with [`/create-formal-verification-skill`](../../skills/create-formal-verification-skill/SKILL.md), unless the project already has one. Tests check the cases someone thought to write. A formal verification skill checks one key property of your code, such as "a job never runs twice at once", in every case within a stated scope. Say yes when your code has concurrency, retries, a state machine, or a parser, where a bug is costly and tests rarely reach the case that breaks. Otherwise say no, and run it later if that changes. [Verify and ship](./06-verify-and-ship.md#prove-a-property-with-a-formal-verification-skill) covers it.

After setup, the file is in place for every run. Nothing else needs restarting.

## Keep the cost in check

pstack spends extra tokens on children and review panels. That's the price of the rigor. To spend fewer:

- Rerun `/setup-pstack` and pick a smaller reasoning budget or a cheaper route. A strong route in the main session with cheaper, faster routes in the code roles is a good split.
- Set a role to `inherit-parent` so it runs on the session's own route.
- Shorten a panel list. Each entry runs one child.
- Save `/poteto-mode` for work that needs rigor. A small, obvious edit doesn't.

## Run your first task

Pick something real but small, and describe it the way you'd describe it to a colleague:

```text
/poteto-mode add a --json flag to this command. text output stays byte-identical. verify both.
```

Watch the todo list. Its first items are the matched playbook's steps copied in, the Feature playbook for this prompt.

From here you can type normal follow-ups. A skill is injected into the message that names it, so start each new task with `/poteto-mode`; it does not re-attach itself on the next turn. To keep the habit without retyping it, write the standing instruction into the project's `AGENTS.md`, which every session reads. `Skipped in DSH: a persistent mode toggle. Start each task with /poteto-mode, or pin the habit in AGENTS.md.`

Next: [Route work through `/poteto-mode`](./02-poteto-mode.md).
