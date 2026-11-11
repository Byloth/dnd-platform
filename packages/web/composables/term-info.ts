import type { PackageSet } from "@byloth/dnd-platform-loader";

/**
 * The (i) beside a game word (docs/phase-1/14-wizard-steps-revision.md, second round): one dialog for the whole page
 * (`components/ui/TermDialog.vue`, in the layout), opened by any `TermInfo` with the term it explains. A term is a
 * glossary key (`darkvision`), an ability or a skill (`ability:con`, `skill:stealth`), or an entity id read in the
 * package set given (a feature's text, a spell's entry).
 */
export interface OpenTerm
{
    readonly term: string;
    /** The word as shown, for the dialog's title when the term has none of its own. */
    readonly name: string;
    readonly packages?: PackageSet;
}

const _open = shallowRef<OpenTerm>();

export function useTermInfo()
{
    const open = (term: string, name: string, packages?: PackageSet): void =>
    {
        _open.value = { term: term, name: name, ...(packages ? { packages: packages } : {}) };
    };
    const close = (): void => { _open.value = undefined; };

    const current = computed(() => _open.value);

    return { current, open, close };
}
