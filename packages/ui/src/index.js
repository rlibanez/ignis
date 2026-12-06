import { asClassComponent } from 'svelte/legacy';

// Keep the public constructor/event API used by the Obsidian bridge and upstream
// integrations. Internally these are Svelte 5 components; compatibility is scoped
// to this boundary instead of enabling the old API for every compiled component.
export { showVaultManager } from "./bootstrap.js";

import VaultManagerComponent from "./views/VaultManager.svelte";
export const VaultManager = asClassComponent(VaultManagerComponent);
import MessageDialogComponent from "./components/layout/MessageDialog.svelte";
export const MessageDialog = asClassComponent(MessageDialogComponent);
import ConfirmDialogComponent from "./components/layout/ConfirmDialog.svelte";
export const ConfirmDialog = asClassComponent(ConfirmDialogComponent);
import PromptDialogComponent from "./components/layout/PromptDialog.svelte";
export const PromptDialog = asClassComponent(PromptDialogComponent);
import SyncSetupModalComponent from "./views/SyncSetupModal.svelte";
export const SyncSetupModal = asClassComponent(SyncSetupModalComponent);
import ExcludedFoldersEditorComponent from "./components/settings/ExcludedFoldersEditor.svelte";
export const ExcludedFoldersEditor = asClassComponent(ExcludedFoldersEditorComponent);
import IgnoreRulesEditorComponent from "./components/settings/IgnoreRulesEditor.svelte";
export const IgnoreRulesEditor = asClassComponent(IgnoreRulesEditorComponent);
import RecordEditorComponent from "./components/settings/RecordEditor.svelte";
export const RecordEditor = asClassComponent(RecordEditorComponent);

export {BrowserModal,openAccount,openRequestedManagement,showManagementMessage} from "./management.js";

import FieldComponent from "./components/input/Field.svelte";
export const Field = asClassComponent(FieldComponent);

import NativeModalComponent from './components/management/NativeModal.svelte';
export const NativeModal = asClassComponent(NativeModalComponent);
