---
name: UI Design System
description: Use when building or changing any screen, form, table, dialog, navigation or dashboard.
---

## Layout
Left sidebar grouped by exam-cycle stage with a progress dot per stage, Masters first, Reports last. Top bar: logo, session switcher, Ctrl+K search, save status, backup status, user menu. Home is the "Today" workspace, not a menu.

## Tokens
One primary (deep navy/indigo), neutral greys, status green/amber/red only for status. Fonts: Inter + Noto Sans Devanagari. Radius 8px, 4px spacing scale. Contrast AA minimum.

## Components (reuse, never duplicate)
DataTable: sticky header and first column (PRN), virtualised, inline edit, Tab/Enter navigation, paste from Excel, column chooser, saved filters, bulk select. Under 768px rows become cards.
Form: zod validation, inline errors, autosave draft. Dialog, Toast, EmptyState (with next action), Stepper, StatCard, Badge.

## Clerk ergonomics
Dense desktop (36px rows), touch mode 48px for Supervisor exam-day screen. Keyboard: / search, Ctrl+S save, Ctrl+P print, Esc close. Every destructive action needs a typed confirmation. Marathi toggle changes labels only, never PRN, subject codes or statutory print text.

## Check
Use the Playwright MCP to open the screen at 360px, 768px and 1440px and fix overflow before finishing.
