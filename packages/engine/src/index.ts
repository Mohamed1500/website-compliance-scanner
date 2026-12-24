// Playwright scan-runner, axe-core en formuliercheck. Eigenaar: Ilyas. Zie Trello #6, #7 en #9.
export { type AccessibilityResult, checkAccessibility } from './axe.ts';
export { checkForms } from './forms.ts';
export { type LoadedPage, type ScanOptions, type ScanResult, scanPage } from './scan-page.ts';
