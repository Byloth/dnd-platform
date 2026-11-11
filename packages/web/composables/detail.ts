import type { EntryView } from "@byloth/dnd-platform-composer";
import type { PackageSet } from "@byloth/dnd-platform-loader";

import type { CompendiumKind } from "@/composables/compendium";

/**
 * The wizard's details panel (docs/phase-1/14-wizard-steps-revision.md, second round): whatever was chosen last is
 * shown in full beside the list on a wide screen; on a phone or a tablet a tap opens it over the page with "Choose".
 * The cards give what they show through a `DetailSource`; the panel reads it again on every change, so it follows
 * the draft (a choice made, a language switched).
 */
export interface DetailContent
{
    readonly entry: EntryView;
    /** The archetype's reason, when the option is recommended. */
    readonly why?: string;
    /** What the subtitle names ("Cantrip", "Fighting Style"), for its (i). */
    readonly subtitleTerm?: string;
    readonly compendium?: { readonly kind: CompendiumKind, readonly id: string };
    /** Where the (i) of its words read entities (a feature, a spell). */
    readonly packages?: PackageSet;
}
export interface DetailSource
{
    readonly key: string;
    readonly build: () => DetailContent | undefined;
}
/** An option shown: what it holds, whether it is chosen, and how to choose it from the panel. */
export interface DetailItem extends DetailSource
{
    readonly checked: () => boolean;
    readonly recommended: boolean;
    readonly multiple: boolean;
    readonly disabled: () => boolean;
    readonly select: (checked: boolean) => void;
}

const _shown = shallowRef<DetailItem>();
const _inspected = shallowRef<DetailItem>();

export function useDetail()
{
    /** Shows an option in the panel. */
    const show = (item: DetailItem): void => { _shown.value = item; };
    /** Shows it unless something is shown already: a card chosen before the step opened. */
    const offer = (item: DetailItem): void => { _shown.value ??= item; };
    /** Opens it over the page, on a phone or a tablet. */
    const inspect = (item: DetailItem): void => { _inspected.value = item; };
    const closeInspected = (): void => { _inspected.value = undefined; };
    const clear = (): void =>
    {
        _shown.value = undefined;
        _inspected.value = undefined;
    };

    const shown = computed(() => _shown.value);
    const inspected = computed(() => _inspected.value);

    return { shown, inspected, show, offer, inspect, closeInspected, clear };
}
