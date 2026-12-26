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

- Anonymous study writes go through `survey-submission.functions.ts` and the service-only atomic `submit_limited_survey` RPC; never restore public INSERT access, because it bypasses submission limits.
- Derive study IP identity only from the server request's peer/edge IP, never user input or X-Forwarded-For; fail closed when unavailable and store only keyed digests in the private ledger, separate from research answers.
