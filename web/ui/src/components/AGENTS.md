## web/ui/src/components

nama-ui's shadcn components, which the web app imports as `nama-ui/components/<file>`. `web/AGENTS.md` has the rules every web package shares.

- **Owned components.** These shadcn components are our code. Restyle what shadcn generates to `DESIGN.md`, and add a component only when a screen uses it. Re-running `shadcn add` overwrites the restyle, so diff it.
- **shadcn's file shapes.** A file keeps a component's sub-parts and variants together, as shadcn writes it, so the web app's one-component-per-file rule doesn't apply here. Otherwise the strictest lint applies (`web/AGENTS.md`, "Strictest lint").
- **Keep every sub-part.** A component keeps all the sub-parts and variants `shadcn add` brings, used or not, so the next screen finds them there. Fallow doesn't check nama-ui for unused exports.
