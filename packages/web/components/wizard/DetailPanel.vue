<script lang="ts" setup>
    import CompendiumLink from "@/components/compendium/CompendiumLink.vue";
    import FontAwesome from "@/components/ui/FontAwesome.vue";
    import TermInfo from "@/components/ui/TermInfo.vue";
    import EntryDetails from "@/components/wizard/EntryDetails.vue";
    import type { DetailContent } from "@/composables/detail";

    /**
     * What the details panel and the phone's sheet show of an option (docs/phase-1/14-wizard-steps-revision.md,
     * second round): its kind with an (i), its name, the recommendation and its reason, its entry, the compendium's
     * link. Precise game words, each explained by its (i).
     */
    withDefaults(defineProps<{ content: DetailContent, recommended?: boolean, heading?: boolean }>(), {
        recommended: false,
        heading: true
    });

    const { t } = useI18n();
</script>

<template>
    <div class="detail-panel">
        <header v-if="heading" class="detail-panel__header">
            <p v-if="content.entry.subtitle" class="detail-panel__eyebrow">
                {{ content.entry.subtitle }}
                <TermInfo v-if="content.subtitleTerm"
                          :term="content.subtitleTerm"
                          :name="content.entry.subtitle"
                          :packages="content.packages" />
            </p>
            <h2 class="detail-panel__name">
                {{ content.entry.name }}
            </h2>
        </header>
        <div v-if="recommended" class="detail-panel__why">
            <p class="detail-panel__badge">
                <FontAwesome icon="star" aria-hidden="true" />
                {{ t("wizard.recommended") }}
            </p>
            <p v-if="content.why" class="detail-panel__reason">
                {{ content.why }}
            </p>
        </div>
        <EntryDetails :entry="content.entry" :packages="content.packages" />
        <p v-if="content.compendium" class="detail-panel__more">
            <CompendiumLink :id="content.compendium.id" :kind="content.compendium.kind">
                {{ t("compendium.readMore") }}
            </CompendiumLink>
        </p>
    </div>
</template>

<style lang="scss" scoped>
    .detail-panel
    {
        display: grid;
        gap: var(--space-4);

        &__header
        {
            display: grid;
            gap: var(--space-1);
        }

        &__eyebrow
        {
            align-items: center;
            color: var(--color-ink-muted);
            display: inline-flex;
            font-size: var(--text-xs);
            font-weight: 700;
            gap: var(--space-1);
            letter-spacing: 0.08em;
            margin: 0;
            text-transform: uppercase;
        }

        &__name
        {
            font-size: var(--text-2xl, var(--text-xl));
            margin: 0;
        }

        &__why
        {
            background-color: var(--color-brass-soft);
            border-radius: var(--radius-md);
            display: grid;
            gap: var(--space-1);
            padding: var(--space-3) var(--space-4);
        }

        &__badge
        {
            align-items: center;
            color: var(--color-brass);
            display: inline-flex;
            font-size: var(--text-xs);
            font-weight: 700;
            gap: var(--space-1);
            letter-spacing: 0.04em;
            margin: 0;
            text-transform: uppercase;
        }

        &__reason
        {
            margin: 0;
        }

        &__more
        {
            font-weight: 700;
            margin: 0;
        }
    }
</style>
