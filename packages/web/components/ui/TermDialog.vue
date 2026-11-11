<script lang="ts" setup>
    import { composeEntry, localize } from "@byloth/dnd-platform-composer";
    import type { EntryView } from "@byloth/dnd-platform-composer";
    import type { LocalizedString } from "@byloth/dnd-platform-schema";

    import CompendiumLink from "@/components/compendium/CompendiumLink.vue";
    import RichText from "@/components/sheet/RichText.vue";
    import SheetDialog from "@/components/ui/SheetDialog.vue";
    import EntryDetails from "@/components/wizard/EntryDetails.vue";
    import type { CompendiumKind } from "@/composables/compendium";
    import { preferredUnits } from "@/composables/sheet";
    import { useTermInfo } from "@/composables/term-info";

    /**
     * What a game word means (docs/phase-1/14-wizard-steps-revision.md, second round): the glossary's words for a
     * term, an ability or a skill; for an entity, its entry (a spell, an item, a condition, a species…) or its text
     * (a feature), with the compendium's link when it has one.
     */
    const { t, te, locale } = useI18n();
    const translate = useSheetTranslate();
    const { current, close } = useTermInfo();

    const COMPENDIUM: Readonly<Record<string, CompendiumKind>> = {
        spell: "spells",
        item: "items",
        condition: "conditions"
    };

    interface Shown
    {
        readonly title: string;
        readonly eyebrow?: string;
        readonly text?: string;
        readonly entry?: EntryView;
        readonly compendium?: CompendiumKind;
        readonly id?: string;
    }
    const shown = computed((): Shown | undefined =>
    {
        const open = current.value;
        if (!open) { return undefined; }
        const [kind, id] = open.term.split(":");
        if ((kind === "ability") && id)
        {
            return { title: t(`sheet.abilities.${id}`), text: t(`glossary.abilities.${id}.text`) };
        }
        if ((kind === "skill") && id)
        {
            return { title: t(`sheet.skills.${id}`), text: t(`glossary.skills.${id}.text`) };
        }

        const entity = open.packages?.entities.get(open.term);
        if (entity && open.packages)
        {
            const entry = composeEntry(open.term, {
                packages: open.packages,
                language: locale.value,
                translate: translate,
                units: preferredUnits(locale.value)
            });
            if (entry)
            {
                const compendium = COMPENDIUM[entity.type];

                return {
                    title: entry.name,
                    eyebrow: entry.subtitle,
                    entry: entry,
                    ...(compendium ? { compendium: compendium, id: open.term } : {})
                };
            }
            const data = entity.data as { name?: LocalizedString, text?: LocalizedString };

            return { title: localize(data.name, locale.value) || open.name, text: localize(data.text, locale.value) };
        }

        const key = `glossary.terms.${open.term}`;

        return te(`${key}.title`) ?
            { title: t(`${key}.title`), text: t(`${key}.text`) } :
            { title: open.name };
    });
</script>

<template>
    <SheetDialog :open="shown !== undefined"
                 :title="shown?.title ?? ''"
                 :eyebrow="shown?.eyebrow"
                 @close="close">
        <template v-if="shown">
            <RichText v-if="shown.text" :text="shown.text" />
            <EntryDetails v-if="shown.entry"
                          :entry="shown.entry"
                          :packages="current?.packages" />
            <p v-if="shown.compendium && shown.id" class="term-dialog__more">
                <CompendiumLink :id="shown.id" :kind="shown.compendium">
                    {{ t("glossary.dialog.readMore") }}
                </CompendiumLink>
            </p>
        </template>
    </SheetDialog>
</template>

<style lang="scss" scoped>
    .term-dialog__more
    {
        font-weight: 700;
        margin-top: var(--space-4);
    }
</style>
