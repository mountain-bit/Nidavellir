<script setup lang="ts">
import AssetManagerModal from '../assets/AssetManagerModal.vue'
import AssetPickerModal from '../assets/AssetPickerModal.vue'
import ImageEditorModal from '../assets/ImageEditorModal.vue'
import CustomStyleModal from './CustomStyleModal.vue'
import DescriptionEmbedModal from './DescriptionEmbedModal.vue'
import EntityLinkModal from './EntityLinkModal.vue'
import ExportProjectModal from './ExportProjectModal.vue'
import FontBrowserModal from './FontBrowserModal.vue'
import HelpShortcutsModal from './HelpShortcutsModal.vue'
import HeroFolioModal from './HeroFolioModal.vue'
import NpcFolioModal from './NpcFolioModal.vue'
import PlaytestSimulatorModal from './PlaytestSimulatorModal.vue'
import ProjectHistoryModal from './ProjectHistoryModal.vue'
import QuickSearchModal from './QuickSearchModal.vue'
import StyleEditorModal from './StyleEditorModal.vue'
import UnsavedChangesModal from './UnsavedChangesModal.vue'
import ValidationReportModal from './ValidationReportModal.vue'
</script>

<template>
    <NpcFolioModal />
    <HeroFolioModal />
    <AssetManagerModal />
    <AssetPickerModal />
    <ImageEditorModal />
    <CustomStyleModal />
    <FontBrowserModal />
    <EntityLinkModal />
    <DescriptionEmbedModal />
    <ValidationReportModal />
    <ExportProjectModal />
    <StyleEditorModal />
    <HelpShortcutsModal />
    <PlaytestSimulatorModal />
    <ProjectHistoryModal />
    <QuickSearchModal />
    <UnsavedChangesModal />
</template>
