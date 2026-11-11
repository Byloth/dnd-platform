<script lang="ts" setup>
    import type { EntryView } from "@byloth/dnd-platform-composer";
    import type { PackageSet } from "@byloth/dnd-platform-loader";

    import RichText from "@/components/sheet/RichText.vue";
    import TermInfo from "@/components/ui/TermInfo.vue";

    /**
     * An entry as the details panel and the (i) show it (docs/phase-1/14-wizard-steps-revision.md, second round):
     * its stats, each with an (i) when it names a game word, its text, its labelled lines with their (i), and its
     * traits. Compact: it sits inside a panel or a dialog, under their own heading.
     */
    withDefaults(defineProps<{ entry: EntryView, packages?: PackageSet, level?: 3 | 4 }>(), {
        packages: undefined,
        level: 3
    });
</script>

<template>
    <div class="entry-details">
        <ul v-if="entry.facts?.length" class="entry-details__stats">
            <li v-for="fact in entry.facts"
                :key="fact.text"
                class="entry-details__stat">
                {{ fact.text }}
                <TermInfo v-if="fact.term"
                          :term="fact.term"
                          :name="fact.text"
                          :packages="packages" />
            </li>
        </ul>
        <RichText v-if="entry.text"
                  class="entry-details__text"
                  :text="entry.text" />
        <dl v-if="entry.lines.length" class="entry-details__lines">
            <div v-for="line in entry.lines"
                 :key="line.label"
                 class="entry-details__line">
                <dt class="entry-details__label">
                    {{ line.label }}
                    <TermInfo v-if="line.term"
                              :term="line.term"
                              :name="line.label"
                              :packages="packages" />
                </dt>
                <dd class="entry-details__value">
                    {{ line.value }}
                </dd>
            </div>
        </dl>
        <section v-for="section in entry.sections"
                 :key="section.title"
                 class="entry-details__trait">
            <component :is="`h${level}`" class="entry-details__trait-title">
                {{ section.title }}
            </component>
            <RichText :text="section.text" />
        </section>
    </div>
</template>

<style lang="scss" scoped>
    .entry-details
    {
        display: grid;
        gap: var(--space-4);

        &__stats
        {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-2);
            list-style: none;
            margin: 0;
            padding: 0;
        }

        &__stat
        {
            align-items: center;
            background-color: var(--color-accent-soft);
            border-radius: var(--radius-sm);
            color: var(--color-accent);
            display: inline-flex;
            font-weight: 700;
            gap: var(--space-1);
            padding: 0.2em var(--space-3);
        }

        &__lines
        {
            border-top: 1px solid var(--color-border);
            display: grid;
            gap: var(--space-2);
            margin: 0;
            padding-top: var(--space-3);
        }

        &__line
        {
            display: grid;
            gap: 0 var(--space-3);
            grid-template-columns: minmax(8rem, auto) 1fr;
        }

        &__label
        {
            align-items: center;
            display: inline-flex;
            font-weight: 700;
            gap: var(--space-1);
        }

        &__value
        {
            align-self: center;
            margin: 0;
        }

        &__trait
        {
            border-top: 1px solid var(--color-border);
            padding-top: var(--space-3);
        }

        &__trait-title
        {
            font-family: var(--font-display);
            font-size: var(--text-md);
            margin: 0 0 var(--space-1);
        }
    }
</style>
