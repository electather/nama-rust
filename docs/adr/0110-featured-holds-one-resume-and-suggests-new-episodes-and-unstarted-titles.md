# Featured holds one resume, and suggests New Episodes and unstarted titles

Supersedes ADR 0072's Kernel weights; its merge rule and Plugins' `user_featured` stand.

ADR 0072 had the Kernel suggest every Continue Watching entry at 0.8, halving every 14 days but never reaching zero, and each title added in the last 14 days at 0.5, fading to zero. So for a User watching anything, and with no Plugin suggesting titles, Featured showed their 5 latest Continue Watching entries, the same titles in the same order as the Continue Watching row below it.

Featured now holds at most one Continue Watching entry, and fills its other slots from what the Home rows don't repeat. The Kernel suggests, heaviest first:

1. **One resume slot.** The User's most recently changed Continue Watching entry, only while its Watch State changed in the last 2 days. Every other entry stays in the Continue Watching row only.
2. **New Episodes.** A Show the User has started that got an Episode added after they last changed their Watch State of any of its Episodes, fading to the floor over the 14 days after that Episode was added.
3. **Newly added.** A title the User hasn't started, added in the last 14 days, fading to nothing over them.
4. **A floor.** Any title the User hasn't started, at a small weight that never fades, so Featured isn't empty on a quiet Server once the 14 days pass.

A title the User has started, or played, is suggested only as the resume slot or New Episodes: suggesting it as newly added would bring the duplication back for anything added this fortnight. A Plugin's suggestions merge as ADR 0072 says, so one at 1.0 outranks every Kernel suggestion. The weights' values are the Kernel's to tune within that order.

## Considered Options

- **Leave Continue Watching out of Featured only when its Home row is in the User's Home layout:** rejected. Featured would depend on the layout, and a User who hides the row gets five resumes back.
- **Lower the Continue Watching weight to 0.4:** rejected. Fresh additions win for 14 days, then the duplication comes back.
- **Remove Featured's titles from the Continue Watching row instead:** rejected. The row is the one reliable place to resume.

## Consequences

- A Continue Watching entry the User hid is never a Kernel suggestion, New Episodes included: hiding it says they don't want it put in front of them.
- A User who stops watching for 2 days sees no resume in Featured; the Continue Watching row still has it.
- On a Server with no Plugins, Featured shows the most recently added titles the User hasn't started once nothing is new.
