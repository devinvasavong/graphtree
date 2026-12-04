# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.1] - 2026-12-03

### Changed

- The product name is now written as graphtree in the app and README.
- The README shows the logo, status badges and a screenshot.

## [0.4.0] - 2026-12-03

### Added

- A free website version that needs no account: one project, saved in your browser. More
  projects, cloud saving and share links are marked as a coming paid plan. Self-hosting is
  unchanged.
- Search engine details and a link preview image for graphtree.app.

### Changed

- Fewer pop-up messages: they now appear only for errors, changes you can undo, and tasks your filters hide. Other changes are still announced to screen readers.
- Missing input in a task is flagged beside the field, and Copy confirms on the button.

### Fixed

- A pop-up message no longer restarts its countdown when you open or close a task.

## [0.3.0] - 2026-12-03

### Added

- Multiple projects: create, switch, rename and delete. An existing board becomes "My project".
- Export a project to a file, and import it as a new project.
- A tutorial board for new people: six tasks that teach the app by using it.
- Backlog tab and sprints: plan, start and complete sprints, with dates, a goal, story points
  and a count of work by status. On wide screens, sprints and the backlog sit side by side
  and scroll separately.
- A Sprint field on tasks, and a Board filter for the active sprint.
- Timeline tab: task dates as bars you can drag or move with the keyboard, in week or month
  scale, grouped by task group, with sprint dates and a today line.
- A warning when a task is scheduled to start before its blocker ends.
- Read-only share links for a project's graph and list, which can be turned off at any time.
  Comments, history and flowchart notes are not shared.
- Small animations for menus, banners and closing notifications, and a time-left line on
  notifications that close themselves.

### Changed

- Notifications close on their own, except errors that need you to act.
- The license is now PolyForm Shield 1.0.0 instead of MIT: free to use and self-host, but not
  to build a competing product. Versions up to 0.2.0 stay under MIT.

### Removed

- The optional hosted mode with email sign-in. Graph Tree runs on your own computer or server,
  with no accounts. Export anything kept in hosted mode before updating.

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
