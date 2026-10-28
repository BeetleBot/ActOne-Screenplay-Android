# X-Ray analysis

X-Ray is available from the editor Action Dock command palette as **X-Ray analysis** for screenplay documents. It is excluded from Markdown prose. The editor remains mounted behind the analysis page so scene and finding links can return to their original Fountain lines.

The Android view is designed as four phone-friendly sections: Overview, Cast, World, and Method. The single 52px shared Action Dock switches sections; contextual search replaces the dock controls in place for Cast and World. X-Ray intentionally has no scene-list section. Overview uses compact stats, a responsive scene-rhythm strip, a dialogue/action balance bar, and a short set of tappable review prompts. Cast uses readable ranked rows and a simple shared-scene list. World uses separated, labeled count rows instead of desktop donut and ranked-bar charts. Nothing relies on sideways scrolling to read chart labels. Character profile forms use the shared dock field/action anatomy and persist with the active screenplay. Method includes adjustable dialogue/action reading rates and a concise description of the analysis.

The locally computed report includes text word and reading-time estimates, scene dialogue/action totals, character speech and presence, shared-scene connections, setting/time/location distributions, and review prompts. These are textual estimates and prompts, not production duration claims or automated quality judgments. User profiles retain unknown fields and other scripts' data in the desktop-compatible `.actone` settings bundle.

X-Ray has no export or PDF action on Android.

Implementation: `src/components/xray/`. `xrayAnalysis.ts` is the pure parser-based engine, `XrayPage.tsx` builds the mobile analysis and profile editor, and `xrayProfiles.ts` handles per-screenplay profile data.
