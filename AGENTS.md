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

- Keep Cashronicle pages in TanStack file routes; place signed-in pages under the shared pathless protected route and reuse `src/components/cashronicle` shell pieces so every page applies one session gate and consistent styling.
- Keep transaction upload presentation in its own Cashronicle feature folder and isolate file parsing/progress behind the transaction-upload service so the UI can later use the same result shape from a backend.
