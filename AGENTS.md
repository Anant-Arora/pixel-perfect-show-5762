<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep Cashronicle pages in TanStack file routes and reuse the shared `src/components/cashronicle` shell and presentation pieces so navigation and styling stay consistent.
- Keep signed-in destinations under the shared pathless protected route so every app page applies the same session gate.
