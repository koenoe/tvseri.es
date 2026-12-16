import Foundation

/// Where the viewer is in Settings, one state for every pose, so a fold
/// keeps it: closed and held tall a section pushes over the list, open wide
/// the list stays and the picked section shows beside it. A section picked
/// open wide is the one pushed after folding.
public struct SettingsNavigation: Equatable, Sendable {
    /// What fills the stacked modal, or the pane open wide.
    public enum Page: Hashable, Sendable {
        case section(SettingsSection)
        /// An acknowledgement's licence, over Acknowledgements.
        case licence(String)
    }

    /// The header's leading circle.
    public enum Leading: Equatable, Sendable {
        /// Closes Settings, back to where it was opened.
        case close
        case back
    }

    public private(set) var pushed: SettingsSection?
    public private(set) var selected: SettingsSection?
    public private(set) var licence: String?
    /// Open wide, the list put away for the section's room: open on every
    /// opening of Settings, and only its button moves it
    public private(set) var sidebarHidden = false

    public init() {}

    public mutating func toggleSidebar() {
        sidebarHidden.toggle()
    }

    public mutating func open(_ section: SettingsSection) {
        pushed = section
        selected = section
        licence = nil
    }

    public mutating func openLicence(_ name: String) {
        open(.acknowledgements)
        licence = name
    }

    public mutating func back() {
        if licence != nil {
            licence = nil
        } else {
            pushed = nil
        }
    }

    /// Stacked, what covers the list; `nil` at the list.
    public func page(split: Bool) -> Page? {
        if let licence { return .licence(licence) }
        if split { return selected.map(Page.section) }
        return pushed.map(Page.section)
    }

    /// Open wide, the section beside the list: the picked one while the
    /// viewer can see it, else the first.
    public func shown(in sections: [SettingsSection]) -> SettingsSection? {
        if let selected, sections.contains(selected) { return selected }
        return sections.first
    }

    /// Open wide the list never leaves, so × stays unless a licence covers
    /// the pane.
    public func leading(split: Bool) -> Leading {
        if licence != nil { return .back }
        return !split && pushed != nil ? .back : .close
    }
}
