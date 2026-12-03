# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-12-03

### Added

- Task groups (Mermaid `subgraph`): labelled boxes on the graph, a Group field on each task,
  Board swimlanes and a List column.
- Optional hosted mode with email sign-in, backed by Supabase.
- Help for flowchart text that can't be read.

### Changed

- Simpler top bar and filters on phones.
- One accent color for actions and selection.

### Fixed

- Small dialogs no longer stretch to the height of the window.

## [0.1.0] - 2026-12-03

### Added

- Graph, Board and List views of a task dependency graph written as a Mermaid flowchart.
- Self-hosting with Docker.
